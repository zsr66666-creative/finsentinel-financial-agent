import json
import hashlib

from fastapi.testclient import TestClient

from app.main import create_app
from app.corpus import load_corpus
from app.research_companies import ANALYSIS_COMPANIES
from scripts.build_all_verified_financials import SOURCE_VALIDATION


def _add_verified_period(store, code, period, net, cash, page):
    store.put('filings', {'id':f'{code}-{period}', 'company_id':code, 'version':'b' * 64,
                          'source_url':f'https://reports.example.test/{code}-{period}.pdf',
                          'data_mode':'real_corpus'})
    for metric, value, offset in [('net_profit', net, 0), ('operating_cash_flow', cash, 1)]:
        eid = f'{code}-{period}-{metric}-ev'
        store.put('evidence_spans', {'id': eid, 'company_id': code, 'period': period,
                    'page': page + offset, 'text': f'核验摘录 {metric} {value}',
                    'filing_id': f'{code}-{period}', 'data_mode': 'real_corpus'})
        store.put('financial_metrics', {'id': f'{code}-{period}-{metric}', 'company_id': code,
                    'filing_id':f'{code}-{period}',
                    'metric': metric, 'value': str(value), 'unit': 'CNY', 'period': period,
                    'source_ids': [eid], 'statement_scope': 'consolidated',
                    'document_sha256': 'b' * 64, 'page': page + offset,
                    'excerpt': f'核验摘录 {metric} {value}', 'extraction_status': 'human_verified',
                    'evidence_id': eid, 'data_mode': 'real_corpus'})


def _add_source_verified_period(store, code, period, net, cash, page):
    digest = hashlib.sha256(f'{period}{code}'.encode()).hexdigest()
    filing_id = f'{code}-{period}-source'
    source_url = f'https://static.cninfo.com.cn/finalpage/2026-04-01/{code}000001.PDF'
    store.put('filings', {'id': filing_id, 'company_id': code, 'version': digest,
                          'source_url': source_url, 'data_mode': 'real_corpus'})
    for metric, value, offset in [('net_profit', net, 0), ('operating_cash_flow', cash, 1)]:
        evidence_id = f'{code}-{period}-{metric}-source'
        excerpt = f'{metric} {value}'
        store.put('evidence_spans', {'id': evidence_id, 'company_id': code, 'period': period,
                    'page': page + offset, 'text': excerpt, 'filing_id': filing_id,
                    'data_mode': 'real_corpus'})
        store.put('financial_metrics', {'id': f'{code}-{period}-{metric}-source',
                    'company_id': code, 'filing_id': filing_id, 'metric': metric,
                    'value': str(value), 'unit': 'CNY', 'period': period, 'source_ids': [evidence_id],
                    'statement_scope': 'consolidated', 'document_sha256': digest,
                    'page': page + offset, 'excerpt': excerpt,
                    'extraction_status': 'source_verified', 'source_validation': SOURCE_VALIDATION,
                    'source_value': str(value), 'source_unit': '元',
                    'source_column_year': int(period[:-2]), 'evidence_id': evidence_id,
                    'data_mode': 'real_corpus'})


def test_analysis_endpoint_returns_auditable_formula_and_chart_values():
    app = create_app(database_url='sqlite://', data_mode='empty')
    store = app.state.store
    store.put('companies', {'id': '000100', 'code': '000100', 'name': 'TCL科技', 'data_mode': 'real_corpus'})
    _add_verified_period(store, '000100', '2023FY', 100, 110, 20)
    _add_verified_period(store, '000100', '2024FY', 125, 88, 30)
    response = TestClient(app).get('/api/v1/companies/000100/financial-analysis?from_period=2023FY&to_period=2024FY')
    assert response.status_code == 200
    result = response.json()
    assert result['status'] == 'completed'
    assert result['classification'] == '利润增长但现金流恶化'
    assert result['metrics']['net_profit_yoy']['value'] == '25.00'
    assert result['charts'][0]['series'][1]['value'] == '-20.0'
    assert {item['page'] for item in result['evidence']} == {20, 21, 30, 31}
    assert all(item['source_url'].startswith('https://reports.example.test/') for item in result['evidence'])


def test_analysis_endpoint_returns_review_state_for_every_registered_company_without_inputs():
    app = create_app(database_url='sqlite://', data_mode='empty')
    client = TestClient(app)

    responses = {
        code: client.get(
            f'/api/v1/companies/{code}/financial-analysis',
            params={'from_period': '2024FY', 'to_period': '2025FY'},
        )
        for code in ANALYSIS_COMPANIES
    }

    assert len(responses) == 31
    for code, response in responses.items():
        assert response.status_code == 200, code
        result = response.json()
        assert result['company_id'] == code
        assert result['status'] == 'needs_review'
        assert result['missing_inputs']


def test_source_verified_reports_calculate_for_a_company_seeded_as_demo():
    app = create_app(database_url='sqlite://', data_mode='empty')
    store = app.state.store
    store.put('companies', {'id': '002055', 'code': '002055', 'name': '得润电子', 'data_mode': 'synthetic_demo'})
    _add_source_verified_period(store, '002055', '2024FY', 100, 110, 20)
    _add_source_verified_period(store, '002055', '2025FY', 125, 88, 30)

    response = TestClient(app).get('/api/v1/companies/002055/financial-analysis?from_period=2024FY&to_period=2025FY')

    assert response.status_code == 200
    result = response.json()
    assert result['status'] == 'completed'
    assert result['metrics']['net_profit_yoy']['value'] == '25.00'
    assert all(item['verification_label'] == '来源校验（自动）' for item in result['evidence'])


def test_comparative_year_inputs_keep_their_own_period_scoped_evidence(tmp_path):
    app = create_app(database_url='sqlite://', data_mode='empty')
    store = app.state.store
    code = '002055'
    document_id = 'source-verified-2025-filing'
    digest = hashlib.sha256(b'official annual report').hexdigest()
    source_url = 'https://static.cninfo.com.cn/finalpage/2026-04-29/1225244264.PDF'
    page_text = '主要会计数据和财务指标\n归属于上市公司股东的净利润\n经营活动产生的现金流量净额'
    spans = [
        {'period': '2025FY', 'text': page_text},
        {'period': '2024FY', 'text': page_text},
    ]
    metrics = []
    values = {
        ('net_profit', '2024FY'): '100.00',
        ('net_profit', '2025FY'): '125.00',
        ('operating_cash_flow', '2024FY'): '80.00',
        ('operating_cash_flow', '2025FY'): '88.00',
    }
    for (metric, period), value in values.items():
        span_index = 0 if period == '2025FY' else 1
        metrics.append({
            'id': f'{document_id}-metric-{metric}-{period}',
            'metric': metric,
            'value': value,
            'source_value': value,
            'source_unit': '元',
            'source_column_year': int(period[:-2]),
            'period': period,
            'unit': 'CNY',
            'statement_scope': 'consolidated',
            'page': 167,
            'excerpt': page_text,
            'extraction_status': 'source_verified',
            'source_validation': SOURCE_VALIDATION,
            'source_ids': [f'{document_id}-p167-s{span_index}'],
        })
    corpus = tmp_path / 'annual-report.jsonl'
    corpus.write_text(json.dumps({
        'id': document_id,
        'company_code': code,
        'company_name': '得润电子',
        'report_period': '2025FY',
        'report_type': 'annual',
        'source_url': source_url,
        'sha256': digest,
        'published_at': '2026-04-29',
        'pages': [{'page': 167, 'spans': spans}],
        'metrics': metrics,
    }, ensure_ascii=False) + '\n', encoding='utf-8')

    load_corpus(store, corpus)
    response = TestClient(app).get(
        f'/api/v1/companies/{code}/financial-analysis?from_period=2024FY&to_period=2025FY')

    assert response.status_code == 200
    result = response.json()
    assert result['status'] == 'completed'
    assert result['metrics']['net_profit_yoy']['value'] == '25.00'
    assert all(item['period'] in ('2024FY', '2025FY') for item in result['evidence'])
    assert {item['verification_label'] for item in result['evidence']} == {'来源校验（自动）'}


def test_missing_inputs_are_reported_by_period_and_metric():
    app = create_app(database_url='sqlite://', data_mode='empty')
    app.state.store.put('companies', {
        'id': '002055', 'code': '002055', 'name': '得润电子', 'data_mode': 'real_corpus'})

    response = TestClient(app).get(
        '/api/v1/companies/002055/financial-analysis?from_period=2024FY&to_period=2025FY')

    assert response.status_code == 200
    result = response.json()
    assert result['status'] == 'needs_review'
    assert result['missing_inputs'] == [
        {'period': '2024FY', 'metric': 'net_profit', 'reason': 'missing'},
        {'period': '2024FY', 'metric': 'operating_cash_flow', 'reason': 'missing'},
        {'period': '2025FY', 'metric': 'net_profit', 'reason': 'missing'},
        {'period': '2025FY', 'metric': 'operating_cash_flow', 'reason': 'missing'},
    ]


def test_agent_run_uses_financial_analysis_tool_for_cash_profit_question():
    app = create_app(database_url='sqlite://', data_mode='empty')
    store = app.state.store
    store.put('companies', {'id': '000100', 'code': '000100', 'name': 'TCL科技', 'data_mode': 'real_corpus'})
    _add_verified_period(store, '000100', '2023FY', 100, 110, 20)
    _add_verified_period(store, '000100', '2024FY', 125, 88, 30)
    response = TestClient(app).post('/api/v1/analysis/runs', json={
        'company_id': '000100', 'question': '2024FY经营现金流与净利润是否背离？', 'period': '2024FY'})
    assert response.status_code == 201
    run = response.json()
    assert run['status'] == 'completed'
    assert run['classification'] == '利润增长但现金流恶化'
    assert run['metrics']['net_profit_yoy']['value'] == '25.00'


def test_analysis_endpoint_refuses_synthetic_or_unverified_metrics():
    app = create_app(database_url='sqlite://', data_mode='empty')
    store = app.state.store
    store.put('companies', {'id': '000100', 'code': '000100', 'name': 'TCL科技', 'data_mode': 'real_corpus'})
    _add_verified_period(store, '000100', '2023FY', 100, 110, 20)
    _add_verified_period(store, '000100', '2024FY', 125, 88, 30)
    record = store.get('financial_metrics', '000100-2024FY-net_profit')
    store.put('financial_metrics', {**record, 'extraction_status': 'machine_extracted'})
    response = TestClient(app).get('/api/v1/companies/000100/financial-analysis?from_period=2023FY&to_period=2024FY')
    assert response.status_code == 200
    result = response.json()
    assert result['status'] == 'needs_review'
    assert result['classification'] == '无法判断'


def test_analysis_endpoint_rejects_metric_page_that_differs_from_evidence_page():
    app = create_app(database_url='sqlite://', data_mode='empty')
    store = app.state.store
    store.put('companies', {'id': '000100', 'code': '000100', 'name': 'TCL科技', 'data_mode': 'real_corpus'})
    _add_verified_period(store, '000100', '2023FY', 100, 110, 20)
    _add_verified_period(store, '000100', '2024FY', 125, 88, 30)
    record = store.get('financial_metrics', '000100-2024FY-net_profit')
    store.put('financial_metrics', {**record, 'page': 999})
    result = TestClient(app).get('/api/v1/companies/000100/financial-analysis?from_period=2023FY&to_period=2024FY').json()
    assert result['status'] == 'needs_review'
    assert 'evidence_id' in result['reason'] or 'missing' in result['reason']


def test_multi_year_charts_keep_verified_annual_points_and_missing_period_gaps():
    app = create_app(database_url='sqlite://', data_mode='empty')
    store = app.state.store
    store.put('companies', {'id': '000100', 'code': '000100', 'name': 'TCL科技', 'data_mode': 'real_corpus'})
    _add_verified_period(store, '000100', '2022FY', 80, 70, 10)
    _add_verified_period(store, '000100', '2023FY', 100, 110, 20)
    _add_verified_period(store, '000100', '2024FY', 125, 88, 30)
    response = TestClient(app).get('/api/v1/companies/000100/financial-analysis?from_period=2022FY&to_period=2024FY')
    result = response.json()
    assert result['status'] == 'completed'
    assert [point['period'] for point in result['charts'][1]['series'][0]['points']] == ['2022FY', '2023FY', '2024FY']
    assert result['charts'][1]['series'][0]['points'][1]['value'] == '1.1'
    assert len(result['charts'][0]['series'][0]['points']) == 2


def test_corpus_loader_preserves_financial_verification_metadata(tmp_path):
    app = create_app(database_url='sqlite://', data_mode='empty')
    corpus = tmp_path / 'corpus.jsonl'
    corpus.write_text('{"id":"f1","company_code":"000100","company_name":"TCL","sha256":"' + 'c' * 64 + '","report_period":"2024FY","report_type":"annual","pages":[{"page":8,"text":"经营现金流 100"}],"metrics":[{"metric":"operating_cash_flow","value":"100","period":"2024FY","unit":"CNY","statement_scope":"consolidated","page":8,"excerpt":"经营现金流 100","extraction_status":"human_verified","source_ids":["f1-p8-s0"]}]}', encoding='utf-8')
    load_corpus(app.state.store, corpus)
    metric = app.state.store.all('financial_metrics')[0]
    assert metric['statement_scope'] == 'consolidated'
    assert metric['document_sha256'] == 'c' * 64
    assert metric['page'] == 8
    assert metric['extraction_status'] == 'human_verified'


def test_five_pilot_companies_without_verified_financial_values_never_get_numeric_conclusions():
    pilots = [('000100', 'TCL科技'), ('000157', '中联重科'), ('000425', '徐工机械'),
              ('000528', '柳工'), ('000725', '京东方A')]
    app = create_app(database_url='sqlite://', data_mode='empty')
    for code, name in pilots:
        app.state.store.put('companies', {'id':code,'code':code,'name':name,'data_mode':'real_corpus'})
    with TestClient(app) as client:
        for code, _ in pilots:
            result = client.get(f'/api/v1/companies/{code}/financial-analysis?from_period=2023FY&to_period=2024FY').json()
            assert result['status'] == 'needs_review'
            assert result['classification'] == '无法判断'
            assert result['metrics'] == {}


def test_indexed_candidate_without_verified_company_row_returns_needs_review():
    app = create_app(database_url='sqlite://', data_mode='empty')
    with app.state.store.engine.begin() as conn:
        conn.exec_driver_sql('CREATE TABLE document_chunk_embeddings (model TEXT, dimensions INTEGER, provenance TEXT)')
        import json
        from app.online_query import MODEL_ID
        conn.exec_driver_sql(
            'INSERT INTO document_chunk_embeddings VALUES (?, 512, ?)',
            (MODEL_ID, json.dumps({'company_code':'002230','period':'2024FY','document_id':'doc',
                                   'document_sha256':'a'*64,'page':2,'text':'候选年报文本',
                                   'source_status':'official_pdf_hash_verified_unreviewed'})))
    response = TestClient(app).get('/api/v1/companies/002230/financial-analysis?from_period=2023FY&to_period=2024FY')
    assert response.status_code == 200
    result = response.json()
    assert result['status'] == 'needs_review'
    assert result['classification'] == '无法判断'
    assert result['metrics'] == {}
    assert result['charts'] == []
    assert result['evidence'] == []


def test_indexed_candidate_still_calculates_when_verified_financial_rows_are_present():
    app = create_app(database_url='sqlite://', data_mode='empty')
    store = app.state.store
    store.put('companies', {'id':'000157','code':'000157','name':'中联重科',
                            'data_mode':'real_pdf_candidates'})
    _add_source_verified_period(store, '000157', '2023FY', 100, 90, 20)
    _add_source_verified_period(store, '000157', '2024FY', 120, 80, 30)

    response = TestClient(app).get(
        '/api/v1/companies/000157/financial-analysis?from_period=2023FY&to_period=2024FY')

    assert response.status_code == 200
    result = response.json()
    assert result['status'] == 'completed'
    assert result['metrics']['net_profit_yoy']['value'] == '20.0'
    assert len(result['evidence']) == 4

def test_source_verified_evidence_accepts_pdf_line_wrapping_after_import_normalization():
    app = create_app(database_url='sqlite://', data_mode='empty')
    store = app.state.store
    code = '000157'
    period = '2025FY'
    digest = hashlib.sha256(b'official annual report with wrapped table text').hexdigest()
    filing_id = f'{code}-{period}-source'
    store.put('companies', {'id': code, 'code': code, 'name': '中联重科', 'data_mode': 'real_corpus'})
    store.put('filings', {'id': filing_id, 'company_id': code, 'version': digest,
                          'source_url': 'https://static.cninfo.com.cn/finalpage/2026-03-31/1225055609.PDF',
                          'data_mode': 'real_corpus'})
    evidence_text = (
        '项目\n2025 年\n2024 年\n营业收入（元）\n52,107,129,173.91\n'
        '45,478,184,506.84 归属于上市公司股东 的净利润（元）\n'
        '4,858,487,017.80\n3,520,377,530.14\n经营活动产生的现金\n'
        '流量净额（元） 4,873,901,652.93 2,142,055,023.05'
    )
    excerpts = {
        'net_profit': '归属于上市公司股东\n的净利润（元）\n4,858,487,017.80\n3,520,377,530.14',
        'operating_cash_flow': '经营活动产生的现金\n流量净额（元）\n4,873,901,652.93\n2,142,055,023.05',
    }
    for index, (metric, value) in enumerate((('net_profit', '4858487017.80'),
                                               ('operating_cash_flow', '4873901652.93'))):
        evidence_id = f'{filing_id}-p7-s{index}'
        store.put('evidence_spans', {'id': evidence_id, 'company_id': code,
                    'filing_id': filing_id, 'period': period, 'page': 7,
                    'text': evidence_text, 'data_mode': 'real_corpus'})
        store.put('financial_metrics', {'id': f'{filing_id}-{metric}', 'company_id': code,
                    'filing_id': filing_id, 'metric': metric, 'value': value, 'unit': 'CNY',
                    'period': period, 'source_ids': [evidence_id], 'statement_scope': 'consolidated',
                    'document_sha256': digest, 'page': 7, 'excerpt': excerpts[metric],
                    'extraction_status': 'source_verified', 'source_validation': SOURCE_VALIDATION,
                    'source_value': value, 'source_unit': '元', 'source_column_year': 2025,
                    'evidence_id': evidence_id, 'data_mode': 'real_corpus'})
    _add_source_verified_period(store, code, '2024FY', 3520377530.14, 2142055023.05, 8)

    result = TestClient(app).get(
        f'/api/v1/companies/{code}/financial-analysis?from_period=2024FY&to_period=2025FY').json()

    assert result['status'] == 'completed'
    assert result['metrics']['net_profit_yoy']['value'] != ''
