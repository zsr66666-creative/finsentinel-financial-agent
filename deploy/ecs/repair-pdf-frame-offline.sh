#!/usr/bin/env bash
# Targeted PDF embedding repair. No frontend rebuild, migrations or document changes.
set -Eeuo pipefail
export SYSTEMD_PAGER=cat
[[ $EUID -eq 0 ]] || { echo '请使用 ECS root 终端运行。'; exit 1; }
record=/root/finsentinel-pdf-frame-v24.unit
if [[ "${1:-}" == status ]]; then
  [[ -s "$record" ]] || { echo '尚未启动修复。'; exit 1; }
  unit="$(cat "$record")"
  systemctl show "$unit" -p ActiveState -p SubState -p Result -p ExecMainStatus --no-pager
  journalctl -u "$unit" --no-pager -o cat -n 90
  systemctl is-active nginx finsentinel-backend finsentinel-frontend
  exit 0
fi
if [[ "${1:-}" != --apply ]]; then
  [[ -z "${1:-}" ]] || { echo "Usage: bash $0 [status]"; exit 1; }
  unit="finsentinel-pdf-frame-v24-$(date -u +%Y%m%dT%H%M%S)"
  systemd-run --unit="$unit" --property=RemainAfterExit=yes --no-block /bin/bash "$(readlink -f "$0")" --apply
  printf '%s.service\n' "$unit" > "$record"
  echo "修复已启动：$unit.service"
  echo '查看结果：bash /root/deploy-pdf-frame-v24.sh status'
  exit 0
fi
install -d -o root -g root -m 700 /run/lock/finsentinel-deploy
exec 9>/run/lock/finsentinel-deploy/research-desk.lock
flock -n 9 || { echo '另一个部署仍在运行，请完成后重新运行此修复。'; exit 1; }
nginx -t
python3 - <<'PY'
import ast, hashlib, json, os, pathlib, shutil, stat, subprocess, tempfile, time, urllib.request
from datetime import datetime, timezone
service='finsentinel-backend'
def run(*args,**kwargs):return subprocess.run(args,check=True,**kwargs)
pid=int(subprocess.check_output(['systemctl','show',service,'-p','MainPID','--value'],text=True))
if pid<=0:raise SystemExit('Backend is not running; source was not modified.')
argv=pathlib.Path(f'/proc/{pid}/cmdline').read_bytes().decode().split('\0')
env=dict(x.split('=',1) for x in pathlib.Path(f'/proc/{pid}/environ').read_bytes().decode().split('\0') if '=' in x)
candidates=[]
for i,arg in enumerate(argv):
 if arg=='--app-dir' and i+1<len(argv):candidates.append(pathlib.Path(argv[i+1]))
 elif arg.startswith('--app-dir='):candidates.append(pathlib.Path(arg.split('=',1)[1]))
candidates.extend(pathlib.Path(x) for x in env.get('PYTHONPATH','').split(':') if x)
cwd=pathlib.Path(f'/proc/{pid}/cwd').resolve()
candidates.extend([cwd,cwd/'backend',pathlib.Path('/opt/finsentinel/backend')])
matches=[p/'app/main.py' for p in candidates if (p/'app/main.py').is_file()]
if not matches:raise SystemExit('Cannot identify active backend source; no changes made.')
source=matches[0].resolve()
if not source.is_relative_to('/opt') or not source.is_file():raise SystemExit('Unexpected source path; no changes made.')
before=source.read_bytes();text=before.decode('utf-8')
old="        response.headers['X-Frame-Options'] = 'DENY'"
new='''        # Only authenticated, verified PDF responses may be embedded by this site.
        reader_pdf = (
            request.method in ('GET', 'HEAD')
            and re.fullmatch(r'/api/v1/evidence/documents/[0-9a-f]{64}/pdf', request.url.path)
            and response.status_code in (200, 206)
            and response.headers.get('content-type', '').split(';')[0] == 'application/pdf'
        )
        response.headers['X-Frame-Options'] = 'SAMEORIGIN' if reader_pdf else 'DENY'
        if reader_pdf:
            response.headers['Content-Security-Policy'] = "frame-ancestors 'self'"'''
if new in text:
 print('PASS already repaired; no changes needed.');raise SystemExit(0)
if text.count(old)!=1:raise SystemExit('Backend differs from expected middleware; no changes made.')
if 'import re\n' not in text:raise SystemExit('Expected regex import missing; no changes made.')
after=text.replace(old,new).encode('utf-8');ast.parse(after)
# Execute the exact new policy against request/response objects without touching production DB.
policy='\n'.join(line[8:] for line in new.splitlines())
from types import SimpleNamespace
class Response:
 def __init__(self,status,mime):self.status_code=status;self.headers={'content-type':mime}
import re
url='/api/v1/evidence/documents/'+'a'*64+'/pdf'
for method,path,status,mime,expected in [
 ('GET',url,200,'application/pdf','SAMEORIGIN'),
 ('GET',url,206,'application/pdf','SAMEORIGIN'),
 ('HEAD',url,200,'application/pdf','SAMEORIGIN'),
 ('GET',url,401,'application/json','DENY'),
 ('GET',url,404,'application/json','DENY'),
 ('GET',url,416,'application/pdf','DENY'),
 ('POST',url,200,'application/pdf','DENY'),
 ('GET','/api/v1/companies',200,'application/json','DENY'),
 ('GET',url+'/extra',200,'application/pdf','DENY')]:
 response=Response(status,mime);request=SimpleNamespace(method=method,url=SimpleNamespace(path=path))
 exec(policy,{'re':re,'request':request,'response':response})
 assert response.headers['X-Frame-Options']==expected
 if expected=='SAMEORIGIN':assert response.headers['Content-Security-Policy']=="frame-ancestors 'self'"
print('PASS 9 PDF embedding policy checks, including ranges, HEAD and denial boundaries.')
root=pathlib.Path(tempfile.mkdtemp(prefix='pdf-frame-v24-',dir='/opt/finsentinel-releases'))
os.chmod(root,0o700)
backup=root/'main.py.before';backup.write_bytes(before)
info=source.stat()
def atomic(content):
 fd,name=tempfile.mkstemp(prefix='.pdf-frame-v24-',dir=source.parent)
 try:
  with os.fdopen(fd,'wb') as stream:stream.write(content);stream.flush();os.fsync(stream.fileno())
  os.chmod(name,stat.S_IMODE(info.st_mode));os.chown(name,info.st_uid,info.st_gid)
  os.replace(name,source)
 finally:
  if os.path.exists(name):os.unlink(name)
def healthy():
 opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
 for _ in range(25):
  try:
   with opener.open('http://127.0.0.1:8000/health',timeout=3) as r:
    body=json.load(r)
    if r.status==200 and body.get('status')=='ok':return
  except Exception:pass
  time.sleep(1)
 raise RuntimeError('Backend health check failed')
healthy()
if source.read_bytes()!=before:raise SystemExit('Backend changed during checks; stopped without modifying source.')
try:
 atomic(after)
 run('systemctl','restart',service)
 healthy()
 run('systemctl','is-active','--quiet',service)
except BaseException:
 atomic(before)
 run('systemctl','restart',service)
 healthy()
 print('ROLLBACK complete; original backend restored.')
 raise
receipt={'source':str(source),'backup':str(backup),'sha256_before':hashlib.sha256(before).hexdigest(),
 'sha256_after':hashlib.sha256(after).hexdigest(),'timestamp':datetime.now(timezone.utc).isoformat(),
 'checks':'9 policy cases and live backend health PASS',
 'manual_acceptance':'Reload the authenticated report reader and confirm PDF pages render.'}
(root/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
print('PASS PDF same-origin embedding repair; backend healthy.')
print('Backup:',backup)
print('请刷新报告原文页检查 PDF。前端版本、数据库和报告文件未变。')
PY
