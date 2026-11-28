import hashlib
import json
from pathlib import Path

import pytest
from sqlalchemy import create_engine, text

from scripts import import_verified_financials as importer
from scripts.build_all_verified_financials import SOURCE_VALIDATION, extract_page


def annual_page(year, profit_now, profit_prior, cash_now, cash_prior):
    return f'''示例股份有限公司{year} 年年度报告全文
六、主要会计数据和财务指标
项目
{year} 年
{year - 1} 年
单位：元
归属于上市公司股东的净利润（元）
{profit_now}
{profit_prior}
经营活动产生的现金流量净额（元）
{cash_now}
{cash_prior}
'''


def source_record(tmp_path, code, values):
    root = tmp_path / 'ingestion'
    (root / 'blobs').mkdir(parents=True, exist_ok=True)
    page = annual_page(2025, *values)
    source_pdf = f'%PDF-test-{code}'.encode()
    digest = hashlib.sha256(source_pdf).hexdigest()
    (root / 'blobs' / f'{digest}.pdf').write_bytes(source_pdf)
    period = '2025FY'
    identity = hashlib.sha256(json.dumps([code, period, 'annual', digest]).encode()).hexdigest()
    parsed = extract_page(page, 2025)
    source_id = f'{identity}-p1-s0'
    metrics = []
    for metric, by_period in parsed['metrics'].items():
        for report_period, item in by_period.items():
            metrics.append({
                'id': f'{identity}-metric-{metric}-{report_period}',
                'metric': metric,
                'value': item['value'],
                'source_value': item['source_value'],
                'source_unit': item['source_unit'],
                'source_column_year': int(report_period[:-2]),
                'period': report_period,
                'unit': 'CNY',
                'statement_scope': 'consolidated',
                'page': 1,
                'excerpt': item['excerpt'],
                'extraction_status': 'source_verified',
                'source_validation': SOURCE_VALIDATION,
                'source_ids': [source_id],
            })
    record = {
        'id': identity,
        'company_code': code,
        'company_name': code,
        'title': f'{code} {period} annual report',
        'published_at': '2026-04-01',
        'report_period': period,
        'report_type': 'annual',
        'source_url': f'https://static.cninfo.com.cn/finalpage/2026-04-01/{code}000001.PDF',
        'sha256': digest,
        'total_pages': 1,
        'pages': [{'page': 1, 'spans': [{'start': 0, 'end': len(page), 'text': page}]}],
        'metrics': metrics,
    }
    return record, root, page


def artifact_database(tmp_path, records):
    engine = create_engine(f'sqlite:///{tmp_path / "bulk-artifacts.db"}')
    with engine.begin() as connection:
        connection.execute(text('''CREATE TABLE ingestion_artifacts (
            id TEXT PRIMARY KEY, sha256 TEXT, company_code TEXT,
            report_period TEXT, report_type TEXT)'''))
        for record in records:
            connection.execute(text('INSERT INTO ingestion_artifacts VALUES (:id,:sha,:code,:period,:kind)'), {
                'id': record['id'], 'sha': record['sha256'], 'code': record['company_code'],
                'period': record['report_period'], 'kind': record['report_type']})
    return engine


def test_source_verified_import_is_multi_company_idempotent_and_keeps_signed_values(tmp_path, monkeypatch):
    inputs = [
        source_record(tmp_path, '002055', ('-123.45', '0.00', '0.00', '-0.05')),
        source_record(tmp_path, '002241', ('500.25', '400.10', '-20.75', '30.50')),
    ]
    records = [item[0] for item in inputs]
    root = inputs[0][1]
    pages = {record['sha256']: page for record, _, page in inputs}
    corpus = tmp_path / 'bulk.jsonl'
    corpus.write_text(''.join(json.dumps(record, ensure_ascii=False) + '\n' for record in records), encoding='utf-8')
    engine = artifact_database(tmp_path, records)

    class Page:
        def __init__(self, value):
            self.value = value

        def get_text(self):
            return self.value

    class Document:
        def __init__(self, value):
            self.pages = [Page(value)]

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def __len__(self):
            return len(self.pages)

        def __getitem__(self, index):
            return self.pages[index]

    monkeypatch.setattr(importer.fitz, 'open', lambda path: Document(pages[Path(path).stem]))
    try:
        result = importer.import_verified_financials(engine, corpus, root)
        again = importer.import_verified_financials(engine, corpus, root)

        assert result == {'documents': 2, 'metrics': 8, 'inserted': 8, 'existing': 0}
        assert again == {'documents': 2, 'metrics': 8, 'inserted': 0, 'existing': 8}
        stored = [row for row in importer.Store(str(engine.url)).all('financial_metrics')
                  if row.get('extraction_status') == 'source_verified']
        assert len(stored) == 8
        assert all(row.get('source_validation') == SOURCE_VALIDATION for row in stored)
        assert {row['value'] for row in stored} >= {'-123.45', '0.00', '-0.05'}
    finally:
        engine.dispose()


def test_source_verified_import_rejects_metric_period_not_in_cited_report(tmp_path):
    record, root, _ = source_record(tmp_path, '002055', ('10.00', '9.00', '8.00', '7.00'))
    record['metrics'][0]['period'] = '2022FY'
    corpus = tmp_path / 'bad-period.jsonl'
    corpus.write_text(json.dumps(record, ensure_ascii=False) + '\n', encoding='utf-8')
    engine = artifact_database(tmp_path, [record])
    try:
        with pytest.raises(ValueError, match='financial metric contract'):
            importer.import_verified_financials(engine, corpus, root)
    finally:
        engine.dispose()
