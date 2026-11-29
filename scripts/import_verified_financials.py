"""Import source-verified metrics after binding them to acquired official PDFs."""
import argparse
import hashlib
import json
import re
from decimal import Decimal, InvalidOperation
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import urlsplit

import fitz
from sqlalchemy import create_engine, text

from app.corpus import load_corpus
from app.store import Store
from scripts.build_all_verified_financials import SOURCE_VALIDATION, extract_metric_page, extract_page


def _normalize(value):
    return re.sub(r'\s+', '', value)


def _read_records(path):
    records = [json.loads(line) for line in Path(path).read_text(encoding='utf-8').splitlines() if line.strip()]
    if not records:
        raise ValueError('financial source corpus is empty')
    document_ids, metric_keys = set(), set()
    for row in records:
        if not re.fullmatch(r'\d{6}', str(row.get('company_code', ''))):
            raise ValueError('invalid company code')
        if not re.fullmatch(r'20\d{2}FY', str(row.get('report_period', ''))):
            raise ValueError('invalid annual report period')
        identity = hashlib.sha256(json.dumps([row['company_code'], row['report_period'], row['report_type'], row['sha256']]).encode()).hexdigest()
        if (row.get('id') != identity or row.get('report_type') != 'annual'
                or row['id'] in document_ids):
            raise ValueError('filing identity mismatch')
        document_ids.add(row['id'])
        if not re.fullmatch(r'[0-9a-f]{64}', row.get('sha256', '')):
            raise ValueError('invalid filing SHA256')
        source = urlsplit(row.get('source_url', ''))
        if (source.scheme != 'https' or source.hostname != 'static.cninfo.com.cn'
                or not source.path.startswith('/finalpage/')):
            raise ValueError('unapproved filing source')
        if not isinstance(row.get('metrics'), list) or not row['metrics']:
            raise ValueError('filing must contain at least one financial metric')
        evidence_ids = {f"{row['id']}-p{page.get('page')}-s{index}"
                        for page in row.get('pages', [])
                        for index, _span in enumerate(page.get('spans', []))}
        if not evidence_ids:
            raise ValueError('filing has no physical-page evidence')
        for metric in row['metrics']:
            key = (row['company_code'], metric.get('metric'), metric.get('period'))
            if key in metric_keys:
                raise ValueError('duplicate financial metric period')
            metric_keys.add(key)
            status = metric.get('extraction_status')
            if (status not in ('human_verified', 'source_verified')
                    or metric.get('statement_scope') != 'consolidated'
                    or metric.get('unit') != 'CNY'
                    or metric.get('period') not in (row['report_period'], f'{int(row["report_period"][:-2])-1}FY')
                    or metric.get('page', 0) < 1
                    or len(metric.get('source_ids', [])) != 1
                    or metric['source_ids'][0] not in evidence_ids):
                raise ValueError('financial metric contract mismatch')
            try:
                value = Decimal(metric['value'])
            except (InvalidOperation, TypeError):
                raise ValueError('invalid financial metric value') from None
            if not value.is_finite() or abs(value) > Decimal('100000000000000000000'):
                raise ValueError('financial metric value outside supported range')
            if (not metric.get('excerpt') or _normalize(metric['excerpt']) not in _normalize('\n'.join(
                    span.get('text', '') for page in row['pages'] for span in page.get('spans', [])))):
                raise ValueError('metric excerpt does not match its page evidence')
            if status == 'source_verified':
                if (metric.get('source_validation') != SOURCE_VALIDATION
                        or metric.get('metric') not in ('net_profit', 'operating_cash_flow')
                        or metric.get('source_column_year') != int(metric['period'][:-2])
                        or not metric.get('source_value')
                        or metric.get('source_unit') not in (
                            '元', '人民币元', '千元', '万元', '人民币万元', '亿元')):
                    raise ValueError('source metric contract mismatch')
                try:
                    source_value = Decimal(str(metric['source_value']).replace(',', ''))
                except (InvalidOperation, TypeError):
                    raise ValueError('source metric contract mismatch') from None
                if not source_value.is_finite():
                    raise ValueError('source metric contract mismatch')
    return records


def _verify_artifacts(engine, records, artifact_root):
    root = Path(artifact_root).resolve(strict=True)
    blob_root = (root / 'blobs').resolve(strict=True)
    with engine.connect() as connection:
        for record in records:
            artifact = connection.execute(text('''SELECT id, sha256, company_code, report_period, report_type
                FROM ingestion_artifacts WHERE id=:id'''), {'id': record['id']}).mappings().one_or_none()
            if not artifact or any(artifact[key] != record[key] for key in ('id', 'sha256', 'company_code', 'report_period', 'report_type')):
                raise ValueError(f"ingestion artifact identity mismatch: {record['report_period']}")
            pdf = (blob_root / f"{record['sha256']}.pdf").resolve()
            if not pdf.is_relative_to(blob_root):
                raise ValueError('PDF blob escapes ingestion root')
            if not pdf.is_file():
                raise ValueError(f"PDF blob missing: {record['report_period']}")
            if hashlib.sha256(pdf.read_bytes()).hexdigest() != record['sha256']:
                raise ValueError('PDF checksum mismatch')
            with fitz.open(pdf) as document:
                if record.get('total_pages') is not None and record['total_pages'] != len(document):
                    raise ValueError('PDF page count mismatch')
                for metric in record['metrics']:
                    page_number = metric['page']
                    if page_number > len(document):
                        raise ValueError('physical page is outside PDF')
                    source_text = document[page_number - 1].get_text()
                    if page_number < len(document):
                        source_text += '\n' + document[page_number].get_text()
                    if _normalize(metric['excerpt']) not in _normalize(source_text):
                        raise ValueError('cited PDF page does not contain verified metric excerpt')
                    if metric['extraction_status'] == 'source_verified':
                        parsed = extract_page(source_text, int(record['report_period'][:-2]))
                        if parsed is None:
                            parsed = extract_metric_page(source_text, int(record['report_period'][:-2]), metric['metric'])
                        period_values = ((parsed or {}).get('metrics', {}).get(metric['metric'], {})
                                         .get(metric['period']))
                        if (not period_values
                                or period_values['value'] != str(metric['value'])
                                or period_values['source_value'] != metric['source_value']
                                or period_values['source_unit'] != metric['source_unit']
                                or _normalize(period_values['excerpt']) != _normalize(metric['excerpt'])
                                or metric['source_column_year'] != int(metric['period'][:-2])):
                            raise ValueError('source metric contract does not match cited annual table')
                    else:
                        number = f"{Decimal(metric['value']):,.2f}"
                        if number not in source_text:
                            raise ValueError('cited PDF page does not contain verified metric value')
    return root


def import_verified_financials(engine, corpus_path, artifact_root, check_only=False):
    records = _read_records(corpus_path)
    _verify_artifacts(engine, records, artifact_root)
    store = Store(str(engine.url))
    try:
        existing = store.all('financial_metrics')
        for record in records:
            for page in record['pages']:
                evidence_ids = {
                    f"{record['id']}-p{page['page']}-s{index}"
                    for index, _span in enumerate(page['spans'])
                }
                referenced = {
                    source for metric in record['metrics'] for source in metric['source_ids']
                }
                if not referenced <= evidence_ids | {
                    f"{record['id']}-p{other['page']}-s{index}"
                    for other in record['pages']
                    for index, _span in enumerate(other['spans'])
                }:
                    raise ValueError('metric evidence id is not present in the cited page spans')

        source_metrics = [metric for metric in existing
                          if metric.get('extraction_status') in ('human_verified', 'source_verified')
                          and str(metric.get('period', '')).endswith('FY')]
        by_key = {}
        for metric in source_metrics:
            key = (metric.get('company_id'), metric.get('period'), metric.get('metric'))
            by_key.setdefault(key, []).append(metric)

        import_records = []
        conflicts = []
        existing_natural_keys = set()
        for record in records:
            importable = []
            for metric in record['metrics']:
                key = (record['company_code'], metric['period'], metric['metric'])
                matches = by_key.get(key, [])
                if not matches:
                    importable.append(metric)
                    continue
                values_match = all(Decimal(str(old['value'])) == Decimal(str(metric['value']))
                                   for old in matches)
                if values_match:
                    existing_natural_keys.add(key)
                else:
                    conflicts.append({'company_code': key[0], 'period': key[1],
                                      'metric': key[2], 'reason': 'existing_source_value_conflict'})
            import_records.append({**record, 'metrics': importable})

        planned_ids = {metric.get('id') or f"{record['id']}-metric-{metric['metric']}-{index}"
                       for record in import_records for index, metric in enumerate(record['metrics'])}
        before = {metric['id'] for metric in existing}
        if check_only:
            result = {'documents': len(records), 'metrics': sum(len(row['metrics']) for row in records),
                      'inserted': 0, 'existing': len(existing_natural_keys) + len(before & planned_ids),
                      'check_only': True}
            if conflicts:
                result['conflicts'] = conflicts
            return result

        with NamedTemporaryFile('w', encoding='utf-8', suffix='.jsonl', delete=False,
                                dir=Path(artifact_root)) as temporary:
            import_path = Path(temporary.name)
            temporary.writelines(json.dumps(row, ensure_ascii=False) + '\n' for row in import_records)
        try:
            result = load_corpus(store, import_path)
        finally:
            import_path.unlink(missing_ok=True)
        after = {metric['id'] for metric in store.all('financial_metrics')}
        imported = {'documents': result['documents'],
                    'metrics': sum(len(row['metrics']) for row in records),
                    'inserted': len((after - before) & planned_ids),
                    'existing': len(existing_natural_keys) + len(before & planned_ids)}
        if conflicts:
            imported['conflicts'] = conflicts
        return imported
    finally:
        store.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--database-url', required=True)
    parser.add_argument('--corpus', required=True)
    parser.add_argument('--artifact-root', required=True)
    parser.add_argument('--check-only', action='store_true')
    args = parser.parse_args()
    engine = create_engine(args.database_url)
    try:
        print(json.dumps(import_verified_financials(engine, args.corpus, args.artifact_root, args.check_only), ensure_ascii=False))
    finally:
        engine.dispose()


if __name__ == '__main__':
    main()
