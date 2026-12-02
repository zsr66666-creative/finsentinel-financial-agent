#!/usr/bin/env bash
# Acquire and deploy source-verified financial inputs for every production company.
set -euo pipefail
umask 022

readonly package_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
readonly revision="$(cat "$package_root/SOURCE_REVISION")"
readonly live='/opt/finsentinel/frontend/.next'
readonly service='finsentinel-frontend'
readonly database_url='postgresql+psycopg:///finsentinel?host=/var/run/postgresql'
readonly artifact_root='/var/lib/finsentinel/ingestion'

[[ $EUID -eq 0 ]] || { echo 'Run as root.' >&2; exit 1; }
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || { echo 'Invalid source revision.' >&2; exit 1; }
for command in flock systemctl python3 sudo npm tar pg_dump nginx curl; do command -v "$command" >/dev/null; done
install -d -o root -g root -m 700 /run/lock/finsentinel-deploy
exec 9>/run/lock/finsentinel-deploy/financial-analysis.lock
flock -n 9 || { echo 'Another deployment is running.' >&2; exit 1; }
exec 8>/run/lock/finsentinel-deploy/research-desk.lock
flock -n 8 || { echo 'Another corpus/index deployment is running.' >&2; exit 1; }

# Match the known ECS layout and reserve enough space for a source build and database backup.
systemctl show "$service" -p ExecStart --value | grep -Fq "$live/standalone/server.js"
systemctl show finsentinel-backend -p ExecStart --value | grep -Fq '/opt/finsentinel/.venv/bin/python'
nginx -t
for name in nginx finsentinel-backend finsentinel-frontend finsentinel-ingestion-worker finsentinel-query-encoder; do
  systemctl is-active --quiet "$name" || { echo "Required service inactive: $name" >&2; exit 1; }
done
[[ -x /opt/finsentinel/.venv/bin/python && -d "$live" && ! -L "$live" ]]
id finsentinel >/dev/null
available_kib="$(df -Pk / | awk 'NR==2 {print $4}')"
database_mib="$(sudo -u postgres psql -d finsentinel -Atc "SELECT ceil(pg_database_size('finsentinel') / 1048576.0)::bigint")"
required_kib="$((3145728 + database_mib * 1024))"
[[ "$available_kib" -ge "$required_kib" ]] || {
  echo "Insufficient disk: need 3 GiB build/switch margin plus up to ${database_mib} MiB database backup." >&2
  df -h /
  exit 1
}
available_mem="$(awk '/MemAvailable:/ {print $2}' /proc/meminfo)"
[[ "$available_mem" -ge 716800 ]] || { echo 'Less than 700 MiB available memory.' >&2; exit 1; }
encoder_release="$(systemctl show finsentinel-query-encoder -p WorkingDirectory --value)"
encoder_python="$encoder_release/encoder-venv/bin/python"
model_dir="$encoder_release/model"
[[ "$encoder_release" == /opt/finsentinel-releases/* && -x "$encoder_python" && -f "$model_dir/manifest.json" ]]

release="$(mktemp -d /opt/finsentinel-releases/financial-analysis-XXXXXXXX)"
chmod 755 "$release"
readonly source_manifest_2024="$release/data/manifests/financial-analysis-2024-source-manifest.json"
readonly source_manifest_2025="$release/data/manifests/financial-analysis-2025-source-manifest.json"
printf '%s\n' "$revision" >"$release/SOURCE_REVISION"
python3 - "$package_root" "$release" <<'PY'
import hashlib, json, shutil, sys
from pathlib import Path, PurePosixPath
source, destination = map(Path, sys.argv[1:])
manifest = json.loads((source / 'PACKAGE_FILES.json').read_text())
if not isinstance(manifest, dict) or not manifest:
    raise SystemExit('Missing package manifest')
for name, expected in manifest.items():
    rel = PurePosixPath(name)
    if rel.is_absolute() or '..' in rel.parts or not rel.parts or rel.parts[0] not in ('frontend','backend','scripts','deploy','data','docs','README.md'):
        raise SystemExit('Unsafe package path')
    path = source.joinpath(*rel.parts)
    if path.is_symlink() or not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise SystemExit(f'Package integrity failure: {name}')
    target = destination.joinpath(*rel.parts)
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(path, target)
print(f'PASS package manifest: {len(manifest)} files')
PY

[[ -f "$source_manifest_2024" && -f "$source_manifest_2025" ]]
mkdir -p "$release/data/verified-financials"
chown -R finsentinel:finsentinel "$release"

# Keep the production company catalog aligned with the audited-source manifest.
# This is additive and idempotent: it does not overwrite an existing profile.
sudo -u finsentinel env PYTHONPATH="$release/backend:$release" \
  DATABASE_URL="$database_url" \
  /opt/finsentinel/.venv/bin/python - <<'PY'
import os
from app.store import Store
from app.research_companies import ANALYSIS_COMPANIES

store = Store(os.environ['DATABASE_URL'])
added = 0
for code, profile in ANALYSIS_COMPANIES.items():
    existing = store.get('companies', code)
    if existing:
        continue
    store.put('companies', {
        'id': code, 'code': code, 'ticker': code,
        'name': profile['company_name'], 'industry': profile['industry'],
        'exchange': 'SH' if profile['market'] == 'SSE' else 'SZ',
        'data_mode': 'real_corpus'})
    added += 1
if added:
    print(f'PASS analysis company catalog: added={added}')
else:
    print('PASS analysis company catalog: already complete')
store.close()
PY
install -d -o finsentinel -g finsentinel -m 750 /var/lib/finsentinel/npm-cache

# Take the rollback database backup before acquiring or importing any new source rows.
install -d -o root -g root -m 700 "$release/backup"
sudo -u postgres pg_dump -Fc -d finsentinel >"$release/backup/database.dump"
chmod 600 "$release/backup/database.dump"
[[ -s "$release/backup/database.dump" ]]

# Pin and acquire both official annual-report years for every company.
for year in 2024 2025; do
  manifest_var="source_manifest_$year"
  manifest="${!manifest_var}"
  sudo -u finsentinel env PYTHONPATH="$release/backend:$release" \
    DATABASE_URL="$database_url" \
    /opt/finsentinel/.venv/bin/python -m scripts.acquire_all_company_annual_reports \
    --database-url "$database_url" --manifest "$manifest" \
    --artifact-root "$artifact_root" --check-only | tee "$release/acquire-${year}-plan.json"
  sudo -u finsentinel env PYTHONPATH="$release/backend:$release" \
    DATABASE_URL="$database_url" \
    /opt/finsentinel/.venv/bin/python -m scripts.acquire_all_company_annual_reports \
    --database-url "$database_url" --manifest "$manifest" \
    --artifact-root "$artifact_root" | tee "$release/acquire-${year}-result.json"
done

# Verify existing retrieval publications and schedule missing annual report indexes.
sudo -u finsentinel env PYTHONPATH="$release/backend:$release" \
  DATABASE_URL="$database_url" \
  /opt/finsentinel/.venv/bin/python - "$artifact_root" >"$release/unindexed-artifacts.txt" <<'PY'
import json, os, sys
from sqlalchemy import create_engine, text
from app.online_query import MODEL_ID
from scripts.task9_index import load_chunks

root = sys.argv[1]
engine = create_engine(os.environ['DATABASE_URL'])
try:
    with engine.connect() as conn:
        artifacts = conn.execute(text('''SELECT id FROM ingestion_artifacts
            WHERE report_type='annual' AND report_period IN ('2024FY','2025FY') ORDER BY company_code,report_period,id''')).scalars().all()
        rows = conn.execute(text('''SELECT provenance->>'document_id' AS document_id, chunk_id, provenance
            FROM document_chunk_embeddings WHERE model=:model AND dimensions=512'''), {'model': MODEL_ID}).mappings().all()
    indexed = {}
    for row in rows:
        indexed.setdefault(row['document_id'], {})[row['chunk_id']] = row['provenance']
    missing = []
    for identity in artifacts:
        chunks = load_chunks(engine, identity, root)
        existing = indexed.get(identity, {})
        expected = {item['chunk_id']: item for item in chunks}
        if existing:
            normalized = {key: value if isinstance(value, dict) else json.loads(value)
                          for key, value in existing.items()}
            if normalized != expected:
                raise SystemExit(f'Existing index is partial or conflicts with source PDF: {identity}')
        else:
            missing.append(identity)
    if missing:
        print('\n'.join(missing))
    print(f'PASS annual index inventory: reports={len(artifacts)} indexed={len(artifacts)-len(missing)} missing={len(missing)}', file=sys.stderr)
finally:
    engine.dispose()
PY

mapfile -t unindexed_artifacts <"$release/unindexed-artifacts.txt"
encoder_stopped=0
restore_encoder() {
  if [[ "$encoder_stopped" -eq 1 ]]; then
    set +e
    systemctl start finsentinel-query-encoder
    curl --noproxy '*' --fail --silent --show-error --max-time 10 \
      --retry 10 --retry-connrefused --retry-delay 1 http://127.0.0.1:8081/health
    encoder_stopped=0
  fi
  return 0
}
trap restore_encoder EXIT
if [[ "${#unindexed_artifacts[@]}" -gt 0 ]]; then
  encoder_stopped=1
  systemctl stop finsentinel-query-encoder
  for artifact in "${unindexed_artifacts[@]}"; do
    report="$release/index-$artifact.json"
    sudo -u finsentinel env PYTHONPATH="$release/backend:$release" \
      DATABASE_URL="$database_url" \
      /opt/finsentinel/.venv/bin/python -m scripts.task9_index \
      --artifact-id "$artifact" --artifact-root "$artifact_root" \
      --encoder-python "$encoder_python" --model-dir "$model_dir" --output "$report"
    python3 - "$report" <<'PY'
import json,sys
result=json.load(open(sys.argv[1],encoding='utf-8'))
if result.get('total',0)<=0 or result.get('inserted')!=result['total']:
    raise SystemExit(f'Unexpected index publication result: {result}')
print(f"PASS indexed report: chunks={result['total']}")
PY
  done
  systemctl start finsentinel-query-encoder
  curl --noproxy '*' --fail --silent --show-error --max-time 10 \
    --retry 10 --retry-connrefused --retry-delay 1 http://127.0.0.1:8081/health
  encoder_stopped=0
else
  echo 'PASS annual indexes already match every source PDF'
fi
trap - EXIT INT TERM

sudo -u finsentinel env PYTHONPATH="$release/backend:$release" \
  DATABASE_URL="$database_url" \
  /opt/finsentinel/.venv/bin/python -m scripts.build_all_verified_financials \
  --database-url "$database_url" --artifact-root "$artifact_root" \
  --output "$release/data/verified-financials/all-companies-2024-2025.jsonl" \
  --require-complete | tee "$release/build-result.json"
chown -R finsentinel:finsentinel "$release"

sudo -u finsentinel env NEXT_PUBLIC_API_URL='' NEXT_TELEMETRY_DISABLED=1 \
  bash -c 'cd "$1" && npm ci --cache /var/lib/finsentinel/npm-cache && npm test && npx tsc --noEmit && npm run build' _ "$release/frontend"
sudo -u finsentinel env PYTHONPATH="$release/backend:$release" \
  bash -c 'cd "$1" && /opt/finsentinel/.venv/bin/python -m pytest backend/tests/test_verified_financial_import.py backend/tests/test_bulk_financial_extraction.py backend/tests/test_bulk_financial_import.py backend/tests/test_financial_analysis_api.py backend/tests/test_financial_analysis_contract.py backend/tests/test_financial_comparison.py -q -p no:cacheprovider' _ "$release"
available_kib="$(df -Pk / | awk 'NR==2 {print $4}')"
[[ "$available_kib" -ge "$((database_mib * 1024 + 524288))" ]] || {
  echo 'Insufficient space remains for database backup and frontend switch; aborting before backup.' >&2
  df -h /
  exit 1
}
sudo -u finsentinel env PYTHONPATH="$release/backend:$release" \
  DATABASE_URL="$database_url" \
  /opt/finsentinel/.venv/bin/python -m scripts.import_verified_financials \
  --database-url "$database_url" \
  --corpus "$release/data/verified-financials/all-companies-2024-2025.jsonl" \
  --artifact-root /var/lib/finsentinel/ingestion --check-only

standalone="$release/frontend/.next/standalone"
[[ -f "$standalone/server.js" && -d "$release/frontend/.next/static" ]]
if [[ -d "$live/static" ]]; then
  python3 - "$live/static" "$release/frontend/.next/static" <<'PY'
import os, shutil, sys
from pathlib import Path
old, new = map(Path, sys.argv[1:])
copied = 0
for directory, _, files in os.walk(old, followlinks=False):
    for name in files:
        source = Path(directory) / name
        if source.is_symlink() or not source.is_file():
            continue
        target = new / source.relative_to(old)
        if not target.exists():
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)
            copied += 1
print(f'Preserved {copied} existing static assets')
PY
fi
mkdir -p "$standalone/.next"
cp -a "$release/frontend/.next/static" "$standalone/.next/"
[[ ! -d "$release/frontend/public" ]] || cp -a "$release/frontend/public" "$standalone/"
cp "$release/SOURCE_REVISION" "$release/frontend/.next/SOURCE_REVISION"
chown -R finsentinel:finsentinel "$release"

backend_drop='/etc/systemd/system/finsentinel-backend.service.d/zzzzzz-financial-analysis.conf'
mkdir -p "$(dirname "$backend_drop")"
backend_previous=0
if [[ -f "$backend_drop" ]]; then cp -p "$backend_drop" "$release/backup/backend.conf"; backend_previous=1; fi
backend_was_running=0
frontend_was_stopped=0
frontend_moved=0
switched=0
restore() {
  status=$?
  trap - EXIT INT TERM
  if [[ "$switched" -eq 1 ]]; then
    set +e
    echo "Deployment failed; restoring previous code: $release" >&2
    if [[ "$frontend_was_stopped" -eq 1 ]]; then
      systemctl stop "$service"
      if [[ "$frontend_moved" -eq 1 ]]; then
        [[ ! -e "$live" ]] || mv "$live" "$release/failed-next"
        mv "$release/previous-next" "$live"
      fi
      systemctl start "$service"
    fi
    if [[ "$backend_previous" -eq 1 ]]; then cp -p "$release/backup/backend.conf" "$backend_drop"; else rm -f "$backend_drop"; fi
    systemctl daemon-reload
    [[ "$backend_was_running" -eq 0 ]] || systemctl restart finsentinel-backend
    echo 'Verified additive financial rows, if written, are retained; database dump remains in backup.' >&2
  fi
  exit "$status"
}
trap restore EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

switched=1
cat >"$backend_drop" <<EOF
[Service]
Environment=DATA_MODE=real_corpus
ExecStart=
ExecStart=/opt/finsentinel/.venv/bin/python -m uvicorn app.main:app --app-dir $release/backend --host 127.0.0.1 --port 8000 --proxy-headers --forwarded-allow-ips 127.0.0.1
EOF
systemctl daemon-reload
backend_was_running=1
systemctl restart finsentinel-backend
curl --noproxy '*' --fail --silent --show-error --max-time 10 --retry 15 --retry-connrefused --retry-delay 1 http://127.0.0.1:8000/health

sudo -u finsentinel env PYTHONPATH="$release/backend:$release" \
  DATABASE_URL="$database_url" \
  /opt/finsentinel/.venv/bin/python -m scripts.import_verified_financials \
  --database-url "$database_url" \
  --corpus "$release/data/verified-financials/all-companies-2024-2025.jsonl" \
  --artifact-root /var/lib/finsentinel/ingestion | tee "$release/import-result.json"
python3 - "$release/import-result.json" <<'PY'
import json, sys
result = json.load(open(sys.argv[1], encoding='utf-8'))
if result.get('documents', 0) < 25 or result.get('metrics', 0) < 100:
    raise SystemExit(f'Unexpected import coverage: {result}')
print('PASS import coverage: documents=' + str(result['documents']) + '; metrics=' + str(result['metrics']))
PY
curl --noproxy '*' --fail --silent --show-error --max-time 10 \
  --retry 10 --retry-connrefused --retry-delay 1 \
  http://127.0.0.1:8081/health >/dev/null
sudo -u finsentinel env PYTHONPATH="$release/backend:$release" \
  DATABASE_URL="$database_url" \
  FINANCIAL_SOURCE_MANIFEST="$source_manifest_2025" \
  DATA_MODE=real_corpus \
  QUERY_ENCODER_ENABLED=1 \
  /opt/finsentinel/.venv/bin/python - <<'PY'
import os
import json
from fastapi.testclient import TestClient
from app.main import create_app
app = create_app(database_url=os.environ['DATABASE_URL'])
manifest = json.loads(open(os.environ['FINANCIAL_SOURCE_MANIFEST'], encoding='utf-8').read())
codes = [item['company_code'] for item in manifest['items']]
with TestClient(app) as client:
    comparison = client.get('/api/v1/financial-comparison').json()
    if len(comparison.get('items', [])) != 29 or {x['company_id'] for x in comparison.get('excluded', [])} != {'000425', '002600'}:
        raise SystemExit(f'Comparison source acceptance failed: {comparison}')
    print('PASS comparison: 29 source-linked companies; 2 quarantined')
    catalog_response = client.get('/api/v1/evidence/scopes')
    if catalog_response.status_code != 200:
        raise SystemExit(f'Annual report retrieval catalog unavailable: {catalog_response.text}')
    catalog = catalog_response.json()
    scopes = {(item['company_code'], item['period']): item for item in catalog.get('items', [])}
    for code in codes:
        for period in ('2024FY', '2025FY'):
            scope = scopes.get((code, period))
            if not scope or not scope.get('documents') or scope.get('chunk_count', 0) <= 0:
                raise SystemExit(f'Annual report retrieval scope missing: {code} {period}')
            response = client.post('/api/v1/evidence/search/text', json={
                'query': '经营活动产生的现金流量净额', 'company_code': code,
                'period': period, 'top_k': 5})
            if (response.status_code != 200 or response.json().get('answer_status') != 'candidates_only'
                    or not response.json().get('items')):
                raise SystemExit(f'Annual report retrieval query failed: {code} {period}: {response.text}')
    for code in codes:
        response = client.get(f'/api/v1/companies/{code}/financial-analysis?from_period=2024FY&to_period=2025FY')
        body = response.json()
        required_inputs = {(period, metric) for period in ('2024FY', '2025FY')
                           for metric in ('net_profit', 'operating_cash_flow')}
        input_evidence_ids = [evidence_id
                              for name in ('net_profit_yoy', 'operating_cash_flow_yoy')
                              for evidence_id in body.get('metrics', {}).get(name, {}).get('evidence_ids', [])]
        if (response.status_code != 200 or body.get('status') != 'completed'
                or body.get('missing_inputs')
                or len(input_evidence_ids) < 4
                or any(metric.get('value') in (None, '') for metric in body.get('metrics', {}).values())):
            raise SystemExit(f'Post-import financial analysis acceptance failed: {code}: {body}')
print('PASS annual report retrieval: companies=' + str(len(codes)) + '; 2024FY/2025FY scopes and searches passed')
print('PASS post-import API: companies=' + str(len(codes)) + '; each 2024FY/2025FY completed with values and evidence')
PY

frontend_was_stopped=1
systemctl stop "$service"
mv "$live" "$release/previous-next"
frontend_moved=1
cp -a "$release/frontend/.next" "$live"
systemctl start "$service"
curl --noproxy '*' --fail --silent --show-error --max-time 10 --retry 15 --retry-connrefused --retry-delay 1 http://127.0.0.1:3000/companies/000157 >/dev/null
python3 - <<'PY'
from html.parser import HTMLParser
import subprocess

def fetch(path):
    response = subprocess.run(
        ['curl', '--noproxy', '*', '--resolve', '120.24.108.60:443:127.0.0.1',
         '--fail', '--silent', '--show-error', '--max-time', '15',
         'https://120.24.108.60' + path], capture_output=True)
    if response.returncode:
        raise SystemExit(f'Nginx HTTPS request failed for {path}: {response.stderr.decode(errors="replace")}')
    return response.stdout

html = fetch('/companies/000157').decode('utf-8')
class Parser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        value = attrs.get('href') if tag == 'link' else attrs.get('src') if tag == 'script' else None
        if value and value.startswith('/_next/'):
            self.paths.append(value)
parser = Parser()
parser.feed(html)
if not parser.paths:
    raise SystemExit('Nginx page has no Next.js asset references')
for path in parser.paths:
    if not fetch(path):
        raise SystemExit(f'Nginx HTTPS asset was empty: {path}')
print('PASS nginx company 000157 page response via HTTPS and ' + str(len(parser.paths)) + ' assets')
PY
nginx -t
for name in nginx finsentinel-backend finsentinel-frontend finsentinel-ingestion-worker finsentinel-query-encoder; do
  systemctl is-active --quiet "$name" || { echo "Service inactive: $name" >&2; exit 1; }
done
switched=0
trap - EXIT INT TERM
printf 'PASS deployment SOURCE_REVISION=%s\nRelease and database backup: %s\n' "$revision" "$release"
df -h /
