"""Source-bound overview comparison. Never substitutes missing amounts with zero."""
from collections import defaultdict
from decimal import Decimal, localcontext
from sqlalchemy import select
from app.store import MODELS
from app.financial_analysis import _validate_input

PERIODS = ('2023FY', '2024FY', '2025FY')
METRICS = ('net_profit', 'operating_cash_flow')
QUARANTINE = {
    '000425': '年度表格数值跨行且含调整前后列，等待重新核验。',
    '002600': '年度表格含调整前后列，可比口径等待重新核验。',
}


def build_comparison(store):
    grouped = defaultdict(list)
    for item in store.all('financial_metrics'):
        if (item.get('metric') in METRICS and item.get('period') in PERIODS
                and item.get('data_mode') not in ('demo', 'synthetic', 'synthetic_demo')):
            grouped[item.get('company_id'), item['period'], item['metric']].append(item)
    companies = {x['id']: x for x in store.all('companies')}
    # Fetch only referenced sources; the evidence corpus can contain many large spans.
    records = [row for rows in grouped.values() for row in rows]
    def referenced(table, ids):
        with store.sessions() as session:
            model = MODELS[table]
            return {r.id: r.payload for r in session.scalars(select(model).where(model.id.in_(ids))).all()}
    evidence = referenced('evidence_spans', {r.get('evidence_id') for r in records if r.get('evidence_id')})
    filings = referenced('filings', {r.get('filing_id') for r in records if r.get('filing_id')})
    included, excluded = [], []
    codes = sorted({key[0] for key in grouped if key[0]})
    normalize = lambda text: ''.join(str(text).split())
    for code in codes:
        company = companies.get(code, {})
        base = {'company_id': code, 'name': company.get('name', code)}
        reason = QUARANTINE.get(code)
        series = {}
        try:
            if reason:
                raise ValueError(reason)
            for period in PERIODS:
                series[period] = {}
                for metric in METRICS:
                    rows = grouped[code, period, metric]
                    if len(rows) != 1:
                        raise ValueError('年度指标缺失或重复，等待核验。')
                    row = rows[0]
                    _validate_input(row, metric)
                    ev = evidence.get(row['evidence_id'], {})
                    filing = filings.get(row.get('filing_id'), {})
                    if (ev.get('company_id') != code or ev.get('period') != period
                            or ev.get('filing_id') != row.get('filing_id')
                            or filing.get('company_id') != code
                            or filing.get('version') != row['document_sha256']
                            or ev.get('page') != row['page']
                            or not normalize(row['excerpt'])
                            or normalize(row['excerpt']) not in normalize(ev.get('text', ''))
                            or not str(filing.get('source_url', '')).startswith('https://')):
                        raise ValueError('来源、页码或摘要与指标不一致，等待核验。')
                    series[period][metric] = {key: row[key] for key in (
                        'value', 'unit', 'page', 'excerpt', 'document_sha256', 'evidence_id', 'extraction_status')}
                    series[period][metric]['value'] = format(Decimal(str(row['value'])), 'f')
                    series[period][metric]['source_url'] = filing['source_url']
            changes = {}
            with localcontext() as ctx:
                ctx.prec = 60
                for metric in METRICS:
                    prev, curr = (Decimal(series[p][metric]['value']) for p in PERIODS[-2:])
                    delta = curr - prev
                    changes[metric] = {'difference': format(delta, 'f'),
                        'yoy': format(delta / prev * 100, 'f') if prev > 0 else None,
                        'formula': '(2025 - 2024) / 2024 * 100; only positive base'}
            included.append({**base, 'series': series, 'changes': changes})
        except (ValueError, KeyError) as exc:
            excluded.append({**base, 'status': 'needs_review', 'reason': str(exc)})
    return {'items': included, 'excluded': excluded, 'periods': PERIODS,
            'unit': 'CNY', 'display_unit': '亿元', 'from_period': '2024FY', 'to_period': '2025FY',
            'verification': '来源关联校验；自动提取不等同于人工逐项审计。',
            'scope_note': '归母净利润与合并经营现金流口径不同，不据此直接计算盈利质量或风险等级。'}
