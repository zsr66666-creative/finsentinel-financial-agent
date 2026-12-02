from fastapi.testclient import TestClient
from app.main import create_app
from test_financial_analysis_api import _add_verified_period


def setup():
    app = create_app(database_url='sqlite://', data_mode='empty')
    store = app.state.store
    for code in ('000100', '000425', '002600'):
        store.put('companies', {'id': code, 'name': code, 'code': code})
        for year, value in ((2023, '9007199254740993.01'), (2024, '9007199254740993.02'), (2025, '9007199254740993.03')):
            _add_verified_period(store, code, f'{year}FY', value, '-100.01', 20)
    return app, store


def test_exact_decimal_difference_and_quarantine_without_numeric_leak():
    app, _ = setup()
    r = TestClient(app).get('/api/v1/financial-comparison')
    assert r.status_code == 200
    body = r.json()
    assert len(body['items']) == 1
    row = body['items'][0]
    assert row['changes']['net_profit']['difference'] == '0.01'
    assert 'E' not in row['changes']['net_profit']['yoy']
    assert row['changes']['operating_cash_flow']['yoy'] is None
    assert row['series']['2025FY']['net_profit']['value'] == '9007199254740993.03'
    assert row['series']['2025FY']['net_profit']['source_url'].startswith('https://')
    assert {x['company_id'] for x in body['excluded']} == {'000425', '002600'}
    assert all('series' not in x for x in body['excluded'])


def test_reject_duplicate_mismatched_source_and_missing_year():
    for mode in ('duplicate', 'mismatch', 'missing', 'invalid'):
        app, store = setup()
        row = store.get('financial_metrics', '000100-2024FY-net_profit')
        if mode == 'duplicate':
            store.put('financial_metrics', {**row, 'id': 'duplicate'})
        elif mode == 'mismatch':
            ev = store.get('evidence_spans', row['evidence_id'])
            store.put('evidence_spans', {**ev, 'company_id': 'other'})
        elif mode == 'missing':
            store.put('financial_metrics', {**row, 'period': '2022FY'})
        else:
            store.put('financial_metrics', {**row, 'value': 'NaN'})
        body = TestClient(app).get('/api/v1/financial-comparison').json()
        assert body['items'] == [], mode
        assert any(x['company_id'] == '000100' for x in body['excluded']), mode
