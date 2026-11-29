import hashlib
import json
from pathlib import Path

from scripts import build_all_verified_financials as builder
from scripts import import_verified_financials as importer
from scripts.build_all_verified_financials import extract_page


def test_production_corpus_query_excludes_historical_annual_artifacts():
    source = Path(__file__).resolve().parents[2] / 'scripts' / 'build_all_verified_financials.py'
    content = source.read_text(encoding='utf-8')
    assert "a.report_period IN ('2024FY','2025FY')" in content


def test_extracts_current_and_comparative_year_values_from_split_rows():
    page = '''
TCL 科技集团股份有限公司2023 年年度报告全文
六、主要会计数据和财务指标
项目
2023 年
2022 年
本年比上年增减
2021 年
单位：元
归属于上市公司股东
的净利润（元）
2,214,935,302
261,319,451
747.60%
10,057,443,528
经营活动产生的现金
流量净额（元）
25,314,756,105
18,426,376,609
37.38%
32,878,450,437
'''

    result = extract_page(page, 2023)

    assert result['periods'] == ['2023FY', '2022FY']
    assert result['unit'] == 'CNY'
    assert result['metrics']['net_profit']['2023FY']['value'] == '2214935302.00'
    assert result['metrics']['net_profit']['2022FY']['value'] == '261319451.00'
    assert result['metrics']['operating_cash_flow']['2023FY']['value'] == '25314756105.00'
    assert result['metrics']['operating_cash_flow']['2022FY']['value'] == '18426376609.00'
    assert '归属于上市公司股东' in result['metrics']['net_profit']['2023FY']['excerpt']
    assert '25,314,756,105' in result['metrics']['operating_cash_flow']['2022FY']['excerpt']


def test_extracts_negative_values_and_converts_ten_thousand_yuan():
    page = '''
主要会计数据和财务指标
2025 年
2024 年
单位：万元
归属于母公司股东的净利润
-123.45
0.00
经营活动产生的现金流量净额
0.00
-0.05
'''

    result = extract_page(page, 2025)

    assert result['metrics']['net_profit']['2025FY']['value'] == '-1234500.00'
    assert result['metrics']['net_profit']['2024FY']['value'] == '0.00'
    assert result['metrics']['operating_cash_flow']['2025FY']['value'] == '0.00'
    assert result['metrics']['operating_cash_flow']['2024FY']['value'] == '-500.00'


def test_extracts_and_converts_renminbi_unit_labels():
    page = '''主要会计数据和财务指标
2025 年
2024 年
单位：人民币万元
归属于上市公司股东的净利润
12.5
10
经营活动产生的现金流量净额
8
7
'''

    result = extract_page(page, 2025)

    assert result['metrics']['net_profit']['2025FY']['value'] == '125000.00'
    assert result['metrics']['net_profit']['2025FY']['source_unit'] == '人民币万元'


def test_extracts_split_summary_tables_and_thousand_yuan_units():
    page = '''六、主要会计数据和财务指标
单位：千元
主要会计数据
2025年
2024年
归属于上市公司股东的净利润
35,285,561
23,216,469
'''
    cash_page = '''主要会计数据和财务指标
单位：千元
主要会计数据
2025年
2024年
经营活动产生的现金流量净额
5,237,909
23,819,867
'''

    from scripts.build_all_verified_financials import extract_metric_page

    profit = extract_metric_page(page, 2025, 'net_profit')
    cash = extract_metric_page(cash_page, 2025, 'operating_cash_flow')

    assert profit['metrics']['net_profit']['2025FY']['value'] == '35285561000.00'
    assert cash['metrics']['operating_cash_flow']['2024FY']['value'] == '23819867000.00'


def test_rejects_missing_table_title_unit_or_adjacent_year_columns():
    base = '''
主要会计数据和财务指标
2025 年
2023 年
单位：元
归属于上市公司股东的净利润（元）
10
9
经营活动产生的现金流量净额（元）
8
7
'''
    assert extract_page(base, 2025) is None
    assert extract_page(base.replace('单位：元', '').replace('（元）', ''), 2025) is None
    assert extract_page(base.replace('主要会计数据和财务指标', '公司简介'), 2025) is None


def test_unrecognized_split_metric_label_returns_none_instead_of_raising():
    page = '''主要会计数据和财务指标
2025 年
2024 年
单位：元
归属于其他股东的净利润
125
100
经营活动产生
的现金流量净额
88
80
'''

    assert extract_page(page, 2025) is None


def test_annual_report_comparative_columns_get_period_scoped_evidence(tmp_path, monkeypatch):
    page_text = '''主要会计数据和财务指标
项目
2025 年
2024 年
单位：元
归属于上市公司股东的净利润
125.00
100.00
经营活动产生的现金流量净额
88.00
80.00
'''
    blob_root = tmp_path / 'blobs'
    blob_root.mkdir()
    source_bytes = b'%PDF-period-scoped-evidence'
    digest = hashlib.sha256(source_bytes).hexdigest()
    (blob_root / f'{digest}.pdf').write_bytes(source_bytes)

    class Page:
        def get_text(self):
            return page_text

    class Document:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def __iter__(self):
            return iter([Page()])

        def __len__(self):
            return 1

    monkeypatch.setattr(builder.pymupdf, 'open', lambda _path: Document())
    record = builder.extract_report({
        'id': 'filing-2025', 'sha256': digest, 'company_code': '002055',
        'report_period': '2025FY', 'report_type': 'annual',
        'source_url': 'https://static.cninfo.com.cn/finalpage/2026-04-29/1225244264.PDF',
    }, tmp_path, '得润电子')

    spans = record['pages'][0]['spans']
    span_by_period = {span['period']: index for index, span in enumerate(spans)}
    assert set(span_by_period) == {'2024FY', '2025FY'}
    for metric in record['metrics']:
        expected_index = span_by_period[metric['period']]
        assert metric['source_ids'] == [f"{record['id']}-p1-s{expected_index}"]
        assert spans[expected_index]['period'] == metric['period']


def test_summary_table_with_wrapped_metric_labels_is_extracted():
    page_text = '''主要会计数据和财务指标
2024 年
2023 年
归属于上
市公司股
东的净利
润（元）
449,234,887.92
419,602,350.31
经营活动
产生的现
金流量净
额（元）
437,125,801.86
510,093,919.07
'''

    result = builder.extract_page(page_text, 2024)

    assert result['metrics']['net_profit']['2024FY']['value'] == '449234887.92'
    assert result['metrics']['operating_cash_flow']['2024FY']['value'] == '437125801.86'


def test_split_metric_pages_are_all_preserved_as_evidence(tmp_path, monkeypatch):
    pages_text = [''] * 9
    pages_text[4] = 'Net profit evidence 125'
    pages_text[8] = 'Operating cash evidence 88'
    parsed_by_marker = {
        'Net profit evidence 125': ('net_profit', '125', '100'),
        'Operating cash evidence 88': ('operating_cash_flow', '88', '80'),
    }

    class Page:
        def __init__(self, text):
            self.text = text

        def get_text(self):
            return self.text

    class Document:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def __iter__(self):
            return iter(Page(text) for text in pages_text)

        def __len__(self):
            return len(pages_text)

    def parse_metric(text, _year, metric):
        parsed = parsed_by_marker.get(text)
        if not parsed or parsed[0] != metric:
            return None
        _, current, prior = parsed
        return {'periods': ['2025FY', '2024FY'], 'unit': 'CNY', 'metrics': {
            metric: {
                '2025FY': {'value': current, 'source_value': current, 'source_unit': '元', 'excerpt': text},
                '2024FY': {'value': prior, 'source_value': prior, 'source_unit': '元', 'excerpt': text},
            }
        }}

    monkeypatch.setattr(builder.pymupdf, 'open', lambda _path: Document())
    monkeypatch.setattr(builder, 'extract_page', lambda _text, _year: None)
    monkeypatch.setattr(builder, 'extract_metric_page', parse_metric)
    blob_root = tmp_path / 'blobs'
    blob_root.mkdir()
    source_bytes = b'%PDF-split-metric-pages'
    digest = hashlib.sha256(source_bytes).hexdigest()
    (blob_root / f'{digest}.pdf').write_bytes(source_bytes)
    identity = hashlib.sha256(json.dumps(['002055', '2025FY', 'annual', digest]).encode()).hexdigest()

    record = builder.extract_report({
        'id': identity, 'sha256': digest, 'company_code': '002055',
        'report_period': '2025FY', 'report_type': 'annual',
        'source_url': 'https://static.cninfo.com.cn/finalpage/2026-04-29/1225244264.PDF',
    }, tmp_path, '得润电子')
    corpus = tmp_path / 'split-pages.jsonl'
    corpus.write_text(json.dumps(record, ensure_ascii=False) + '\n', encoding='utf-8')

    assert {page['page'] for page in record['pages']} == {5, 9}
    assert len(importer._read_records(corpus)) == 1
