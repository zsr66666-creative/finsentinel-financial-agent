"""Acquire pinned full annual reports for every production company."""

import argparse
from datetime import date
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
from urllib.parse import urlsplit

from sqlalchemy import Column, MetaData, String, Table, create_engine, select, text
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.ingestion.pipeline import ingest_pdf
from app.ingestion.source_policy import download_pdf


def validate_manifest(manifest, company_codes):
    year = manifest.get('report_year')
    if not isinstance(year, int) or not 2000 <= year <= 2100 or manifest.get('report_type') != 'annual':
        raise ValueError('manifest must contain one annual-report year')
    expected = {str(code) for code in company_codes}
    if not expected or any(not re.fullmatch(r'\d{6}', code) for code in expected):
        raise ValueError('company list must contain six-digit stock codes')

    reports = []
    seen = set()
    for item in manifest.get('items', []):
        code = str(item.get('company_code', ''))
        if code not in expected or code in seen:
            raise ValueError(f'invalid or duplicate company code in source manifest: {code}')
        seen.add(code)
        title = re.sub(r'\s+', '', str(item.get('title', '')))
        if f'{year}年年度报告' not in title or '摘要' in title or '英文版' in title:
            raise ValueError(f'{code} must use the full annual report')
        announcement_id = str(item.get('announcement_id', ''))
        url = str(item.get('source_url', ''))
        parsed = urlsplit(url)
        filename = Path(parsed.path).name
        if (parsed.scheme != 'https' or parsed.hostname != 'static.cninfo.com.cn'
                or not re.fullmatch(r'\d{10}', announcement_id)
                or filename.lower() != f'{announcement_id}.pdf'
                or not parsed.path.startswith('/finalpage/')):
            raise ValueError(f'{code} source URL is not a pinned CNINFO PDF')
        try:
            published_at = date.fromisoformat(item['published_at'])
        except (KeyError, TypeError, ValueError):
            raise ValueError(f'{code} has an invalid publication date') from None
        if published_at.year < year + 1:
            raise ValueError(f'{code} publication date does not match the {year} annual filing')
        reports.append({
            'id': '',
            'company_code': code,
            'report_period': f'{year}FY',
            'report_type': 'annual',
            'title': title,
            'published_at': published_at.isoformat(),
            'announcement_id': announcement_id,
            'source_url': url,
        })

    missing = sorted(expected - seen)
    if missing:
        raise ValueError(f'source manifest must cover every company; missing {", ".join(missing)}')
    return reports


def _identity(company_code, report_period, report_type, sha256):
    source = json.dumps([company_code, report_period, report_type, sha256]).encode()
    return hashlib.sha256(source).hexdigest()


def _source_url(artifact_path):
    try:
        return json.loads(Path(artifact_path).read_text(encoding='utf-8')).get('source_url')
    except (OSError, ValueError, AttributeError):
        return None


def _artifact_table():
    metadata = MetaData()
    return Table('ingestion_artifacts', metadata,
                 Column('id', String(64), primary_key=True),
                 Column('sha256', String(64), nullable=False),
                 Column('company_code', String(200), nullable=False),
                 Column('report_period', String(200), nullable=False),
                 Column('report_type', String(200), nullable=False),
                 Column('artifact_path', String(2048), nullable=False))


def acquire_reports(engine, manifest_path, artifact_root, check_only=False):
    manifest = json.loads(Path(manifest_path).read_text(encoding='utf-8'))
    with engine.connect() as connection:
        company_codes = {str(row[0]) for row in connection.execute(text('SELECT id FROM companies'))}
        reports = validate_manifest(manifest, company_codes)
        existing = connection.execute(text('''SELECT id,sha256,company_code,report_period,report_type,artifact_path
            FROM ingestion_artifacts WHERE report_type='annual' AND report_period=:period'''),
                                      {'period': f"{manifest['report_year']}FY"}).mappings().all()
    if check_only:
        return {'planned': len(reports), 'downloaded': 0, 'existing': 0, 'check_only': True}

    root = Path(artifact_root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    blob_root = root / 'blobs'
    blob_root.mkdir(parents=True, exist_ok=True)
    documents = []
    reused = 0
    for report in reports:
        cached = next((row for row in existing
                       if row['company_code'] == report['company_code']
                       and row['report_period'] == report['report_period']
                       and _source_url(row['artifact_path']) == report['source_url']), None)
        if cached:
            blob = blob_root / f"{cached['sha256']}.pdf"
            if (blob.is_file() and hashlib.sha256(blob.read_bytes()).hexdigest() == cached['sha256']
                    and cached['report_type'] == 'annual'):
                reused += 1
                continue

        with tempfile.TemporaryDirectory(prefix=f"annual-{report['company_code']}-", dir=root) as temp_dir:
            source = Path(temp_dir) / f"{report['announcement_id']}.pdf"
            download = download_pdf(report['source_url'], source)
            sha256 = download['sha256']
            blob = blob_root / f'{sha256}.pdf'
            if blob.exists():
                if hashlib.sha256(blob.read_bytes()).hexdigest() != sha256:
                    raise ValueError(f'corrupt existing PDF blob for {report["company_code"]}')
            else:
                os.link(source, blob)

            identity = _identity(report['company_code'], report['report_period'], report['report_type'], sha256)
            metadata = {**report, 'id': identity, 'sha256': sha256,
                        'requested_url': download['requested_url'], 'final_url': download['final_url'],
                        'acquired_at': download['acquired_at'], 'data_mode': 'real_corpus'}
            parsed = ingest_pdf(source, metadata, root)
            if parsed.get('sha256') != sha256 or parsed.get('source_url') != report['source_url']:
                raise ValueError(f'parsed document provenance mismatch for {report["company_code"]}')
            parsed_path = root / 'documents' / f'{identity}.{sha256[:16]}.json'
            if not parsed_path.is_file():
                raise ValueError(f'parsed source document is missing for {report["company_code"]}')
            documents.append({
                'id': identity,
                'sha256': sha256,
                'company_code': report['company_code'],
                'report_period': report['report_period'],
                'report_type': report['report_type'],
                'artifact_path': str(parsed_path),
            })

    if documents:
        table = _artifact_table()
        with engine.begin() as connection:
            for artifact in documents:
                old = connection.execute(select(table).where(table.c.id == artifact['id'])).mappings().one_or_none()
                if old:
                    if any(old[key] != artifact[key] for key in artifact):
                        raise ValueError(f"existing ingestion artifact conflicts: {artifact['company_code']}")
                    continue
                connection.execute(pg_insert(table).values(**artifact).on_conflict_do_nothing())
    return {'planned': len(reports), 'downloaded': len(documents), 'existing': reused,
            'check_only': False}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--database-url', required=True)
    parser.add_argument('--manifest', required=True)
    parser.add_argument('--artifact-root', required=True)
    parser.add_argument('--check-only', action='store_true')
    args = parser.parse_args()
    engine = create_engine(args.database_url)
    try:
        print(json.dumps(acquire_reports(engine, args.manifest, args.artifact_root, args.check_only),
                         ensure_ascii=False))
    finally:
        engine.dispose()


if __name__ == '__main__':
    main()
