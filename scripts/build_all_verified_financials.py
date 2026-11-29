"""Build deterministic cash-flow/profit inputs bound to official annual PDFs."""

import argparse
import hashlib
import json
import re
from decimal import Decimal, InvalidOperation
from pathlib import Path

import pymupdf
from sqlalchemy import create_engine, text

from app.financial_analysis import SOURCE_VALIDATION
from app.research_companies import ANALYSIS_COMPANIES

TABLE_TITLE = re.compile(r'主要(?:会计)?数据和财务指标')
YEAR_TOKEN = re.compile(r'(20\d{2})\s*年')
AMOUNT_TOKEN = re.compile(r'(?<![\d,])[-−]?\d[\d,]*(?:\.\d+)?(?![\d.%])')
NET_PROFIT_LABELS = (
    '归属于上市公司股东的净利润',
    '归属于母公司股东的净利润',
)
CASH_FLOW_LABEL = '经营活动产生的现金流量净额'
UNIT_FACTORS = {
    '元': Decimal(1), '人民币元': Decimal(1),
    '千元': Decimal(1_000), '万元': Decimal(10_000), '人民币万元': Decimal(10_000),
    '亿元': Decimal(100_000_000),
}


def compact(value):
    return re.sub(r'\s+', '', value).replace('−', '-')


def _unit(text_value):
    normalized = compact(text_value).replace('（', '(').replace('）', ')')
    for unit in ('人民币万元', '人民币元', '亿元', '万元', '千元', '元'):
        if re.search(rf'(?:单位[:：]?|\(){unit}(?=\)|[^\d]|$)', normalized):
            return unit
    return None


def _amount_tokens(value):
    without_percentages = re.sub(r'[-−]?\d[\d,]*(?:\.\d+)?\s*[%％]', '', value)
    return [match.group().replace('−', '-') for match in AMOUNT_TOKEN.finditer(without_percentages)]


def _find_row(lines, label, start_index):
    for start in range(start_index, len(lines)):
        joined = ''
        end = start
        target_end = None
        for end in range(start, min(len(lines), start + 10)):
            joined += compact(lines[end])
            if label in joined:
                target_end = end
                break
            if len(joined) > len(label) + 40:
                break
        if target_end is None:
            continue

        label_start = joined.find(label)
        suffix = joined[label_start + len(label):]
        values = _amount_tokens(suffix)
        row_lines = list(lines[start:target_end + 1])
        value_end = target_end
        stop_labels = (*NET_PROFIT_LABELS, CASH_FLOW_LABEL)
        if len(values) < 2:
            for index in range(target_end + 1, min(len(lines), target_end + 18)):
                line = lines[index]
                normalized = compact(line)
                if any(other in normalized for other in stop_labels if other != label):
                    break
                row_lines.append(line)
                found = _amount_tokens(line)
                if found:
                    values.extend(found)
                    value_end = index
                    if len(values) >= 2:
                        break
        if len(values) >= 2:
            excerpt = '\n'.join(part.rstrip() for part in row_lines[:value_end - start + 1]).strip()
            return values[:2], excerpt
    return None


def _money(source_value, factor):
    try:
        value = Decimal(source_value.replace(',', '')) * factor
    except (InvalidOperation, AttributeError):
        raise ValueError('invalid monetary value') from None
    if not value.is_finite():
        raise ValueError('monetary value must be finite')
    return format(value.quantize(Decimal('.01')), '.2f')


def extract_page(page_text, expected_year):
    """Parse the consolidated annual summary with explicit current/prior columns."""
    lines = page_text.splitlines()
    title_index = next((i for i, line in enumerate(lines) if TABLE_TITLE.search(line)), None)
    if title_index is None:
        return None

    rows = {}
    for metric, labels in (
        ('net_profit', NET_PROFIT_LABELS),
        ('operating_cash_flow', (CASH_FLOW_LABEL,)),
    ):
        found = next((_find_row(lines, label, title_index + 1) for label in labels
                      if _find_row(lines, label, title_index + 1)), None)
        if not found:
            return None
        rows[metric] = found

    metric_labels = (*NET_PROFIT_LABELS, CASH_FLOW_LABEL)
    first_row = next((i for i in range(title_index + 1, len(lines))
                      if any(compact(''.join(lines[i:i + 8])).startswith(label)
                             for label in metric_labels)), None)
    if first_row is None:
        return None
    header = '\n'.join(lines[title_index + 1:first_row])
    years = list(dict.fromkeys(int(value) for value in YEAR_TOKEN.findall(header)))
    if years[:2] != [expected_year, expected_year - 1]:
        return None

    parsed = {}
    units = []
    header_unit = _unit(header)
    for metric, (_, excerpt) in rows.items():
        row_unit = _unit(excerpt)
        if header_unit and row_unit and header_unit != row_unit:
            return None
        source_unit = header_unit or row_unit
        if source_unit not in UNIT_FACTORS:
            return None
        units.append(source_unit)
        source_values = rows[metric][0]
        by_period = {}
        for year, source_value in zip(years[:2], source_values):
            by_period[f'{year}FY'] = {
                'value': _money(source_value, UNIT_FACTORS[source_unit]),
                'source_value': source_value,
                'source_unit': source_unit,
                'excerpt': excerpt,
            }
        parsed[metric] = by_period

    if len(set(units)) != 1:
        return None
    return {'periods': [f'{years[0]}FY', f'{years[1]}FY'], 'unit': 'CNY', 'metrics': parsed}


def extract_metric_page(page_text, expected_year, metric):
    """Parse one metric from a page when a report splits its summary table."""
    labels = {'net_profit': NET_PROFIT_LABELS, 'operating_cash_flow': (CASH_FLOW_LABEL,)}
    if metric not in labels:
        return None
    lines = page_text.splitlines()
    title_index = next((i for i, line in enumerate(lines) if TABLE_TITLE.search(line)), None)
    if title_index is None and any(label in compact(page_text) for label in labels[metric]):
        title_index = 0
    if title_index is None:
        return None
    found = next((_find_row(lines, label, title_index + 1) for label in labels[metric]
                  if _find_row(lines, label, title_index + 1)), None)
    if not found:
        return None
    row_start = next((i for i, line in enumerate(lines[title_index + 1:], title_index + 1)
                      if compact(line).startswith(tuple(label[:8] for label in labels[metric]))), None)
    if row_start is None:
        return None
    header = '\n'.join(lines[title_index + 1:row_start])
    years = list(dict.fromkeys(int(value) for value in YEAR_TOKEN.findall(header)))
    if years[:2] != [expected_year, expected_year - 1]:
        return None
    source_unit = _unit(header) or _unit(found[1])
    if source_unit not in UNIT_FACTORS:
        return None
    values = {}
    for year, source_value in zip(years[:2], found[0]):
        values[f'{year}FY'] = {
            'value': _money(source_value, UNIT_FACTORS[source_unit]),
            'source_value': source_value,
            'source_unit': source_unit,
            'excerpt': found[1],
        }
    return {'periods': [f'{years[0]}FY', f'{years[1]}FY'], 'unit': 'CNY',
            'metrics': {metric: values}}


def extract_report(row, artifact_root, company_name):
    root = Path(artifact_root).resolve()
    blob_root = (root / 'blobs').resolve()
    path = (blob_root / f"{row['sha256']}.pdf").resolve()
    if not path.is_relative_to(blob_root) or not path.is_file():
        raise ValueError(f"source PDF missing: {row['id']}")
    if hashlib.sha256(path.read_bytes()).hexdigest() != row['sha256']:
        raise ValueError(f"source PDF hash mismatch: {row['id']}")

    year = int(row['report_period'][:-2])
    with pymupdf.open(path) as document:
        selected = None
        pages_text = [page.get_text() for page in document]
        for index, page_text in enumerate(pages_text):
            combined_text = page_text
            if index + 1 < len(pages_text):
                combined_text += "\n" + pages_text[index + 1]
            extracted = extract_page(combined_text, year)
            if extracted:
                selected = (index + 1, combined_text, extracted, pages_text)
                break
        if not selected:
            by_metric = {}
            metric_pages = {}
            for index, page_text in enumerate(pages_text):
                for metric_name in ('net_profit', 'operating_cash_flow'):
                    parsed = extract_metric_page(page_text, year, metric_name)
                    if parsed and metric_name not in by_metric:
                        by_metric[metric_name] = parsed['metrics'][metric_name]
                        metric_pages[metric_name] = index + 1
            if len(by_metric) == 2:
                periods = [f'{year}FY', f'{year - 1}FY']
                extracted = {'periods': periods, 'unit': 'CNY', 'metrics': by_metric}
                selected = (min(metric_pages.values()), pages_text[min(metric_pages.values()) - 1], extracted, pages_text)
        if not selected:
            return None
        page_number, page_text, extracted, all_pages = selected
        span_index_by_period = {period: index for index, period in enumerate(extracted['periods'])}
        metric_page_by_key = {
            (metric_name, period): next((offset + 1 for offset, text in enumerate(all_pages)
                                         if compact(item['excerpt']) in compact(text)),
                                        next((offset + 1 for offset, text in enumerate(all_pages)
                                              if compact(item['excerpt']) in compact(text + ("\n" + all_pages[offset + 1]
                                                                                           if offset + 1 < len(all_pages) else ""))),
                                             page_number))
            for metric_name, by_period in extracted['metrics'].items()
            for period, item in by_period.items()
        }
        cited_pages = set(metric_page_by_key.values())
        report_pages = []
        for offset, text in enumerate(all_pages):
            if offset + 1 not in cited_pages:
                continue
            report_pages.append({'page': offset + 1,
                                 'spans': [{'start': 0, 'end': len(text), 'text': text,
                                            'period': period} for period in extracted['periods']]})
        metrics = []
        for metric_name, by_period in extracted['metrics'].items():
            for period, item in by_period.items():
                metric_page = metric_page_by_key[(metric_name, period)]
                metrics.append({
                    'id': f"{row['id']}-metric-{metric_name}-{period}",
                    'metric': metric_name,
                    'value': item['value'],
                    'source_value': item['source_value'],
                    'source_unit': item['source_unit'],
                    'period': period,
                    'source_column_year': int(period[:-2]),
                    'unit': 'CNY',
                    'statement_scope': 'consolidated',
                    'page': metric_page,
                    'excerpt': item['excerpt'],
                    'extraction_status': 'source_verified',
                    'source_validation': SOURCE_VALIDATION,
                    'source_ids': [f"{row['id']}-p{metric_page}-s{span_index_by_period[period]}"],
                })
        return {
            'id': row['id'],
            'company_code': row['company_code'],
            'company_name': company_name,
            'title': f"{company_name}{year}年年度报告",
            'published_at': row.get('published_at'),
            'report_period': row['report_period'],
            'report_type': row['report_type'],
            'source_url': row['source_url'],
            'sha256': row['sha256'],
            'total_pages': len(document),
            'pages': report_pages,
            'metrics': metrics,
        }


def _report_source(row):
    path = Path(row['artifact_path']) if row.get('artifact_path') else None
    if path and path.is_file():
        try:
            document = json.loads(path.read_text(encoding='utf-8'))
            return document.get('source_url') or '', document.get('published_at')
        except (OSError, ValueError):
            pass
    return row.get('source_url') or '', None


def _company_names(companies, candidate_codes):
    names = {
        row['id']: row['payload'].get('name')
        or ANALYSIS_COMPANIES.get(row['id'], {}).get('company_name', row['id'])
        for row in companies
    }
    for code in candidate_codes:
        if code in ANALYSIS_COMPANIES:
            names.setdefault(code, ANALYSIS_COMPANIES[code]['company_name'])
    return names


def build(database_url, artifact_root, output, require_complete=False):
    engine = create_engine(database_url)
    try:
        with engine.connect() as conn:
            companies = conn.execute(text('SELECT id,payload FROM companies ORDER BY id')).mappings().all()
            candidate_codes = conn.execute(text('''SELECT DISTINCT company_code FROM ingestion_artifacts
                WHERE report_type='annual' AND report_period IN ('2024FY','2025FY')''')).scalars().all()
            company_names = _company_names(companies, candidate_codes)
            rows = conn.execute(text('''SELECT a.id,a.sha256,a.company_code,a.report_period,a.report_type,a.artifact_path,
                COALESCE((SELECT provenance->>'source_url' FROM document_chunk_embeddings d
                          WHERE provenance->>'document_id'=a.id ORDER BY created_at LIMIT 1), '') AS source_url
                FROM ingestion_artifacts a
                WHERE a.report_type='annual' AND a.report_period IN ('2024FY','2025FY')
                ORDER BY a.company_code,a.report_period''')).mappings().all()
    finally:
        engine.dispose()

    records, skipped = [], []
    for row in rows:
        if row['company_code'] not in company_names or not str(row['report_period']).endswith('FY'):
            continue
        source_url, published_at = _report_source(row)
        if not source_url:
            skipped.append({'company_code': row['company_code'], 'report_period': row['report_period'],
                            'reason': 'official_source_url_missing'})
            continue
        enriched = dict(row, source_url=source_url, published_at=published_at)
        record = extract_report(enriched, artifact_root, company_names[row['company_code']])
        if record is None:
            skipped.append({'company_code': row['company_code'], 'report_period': row['report_period'],
                            'reason': 'summary_table_or_contract_not_found'})
        else:
            records.append(record)

    chosen = {}
    for record in records:
        for metric in record['metrics']:
            key = (record['company_code'], metric['period'], metric['metric'])
            freshness = (record['report_period'], record.get('published_at') or '', record['sha256'])
            if key not in chosen or freshness > chosen[key][0]:
                chosen[key] = (freshness, record, metric)
    metrics_by_record = {}
    for _, record, metric in chosen.values():
        metrics_by_record.setdefault(record['id'], []).append(metric)
    records = [dict(record, metrics=sorted(metrics_by_record[record['id']],
                    key=lambda item: (item['period'], item['metric'])))
               for record in records if record['id'] in metrics_by_record]
    records.sort(key=lambda record: (record['company_code'], record['report_period'], record['id']))

    output_path = Path(output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(''.join(json.dumps(record, ensure_ascii=False) + '\n' for record in records), encoding='utf-8')
    available = {}
    for record in records:
        for metric in record['metrics']:
            available.setdefault(record['company_code'], set()).add((metric['period'], metric['metric']))
    target_periods = ('2024FY', '2025FY')
    required = {(period, metric) for period in target_periods
                for metric in ('net_profit', 'operating_cash_flow')}
    uncovered = [{'company_code': code,
                  'missing_inputs': [{'period': period, 'metric': metric}
                                     for period, metric in sorted(required - available.get(code, set()))]}
                 for code in sorted(company_names) if not required <= available.get(code, set())]
    if require_complete and uncovered:
        raise SystemExit(json.dumps({
            'error': 'incomplete_source_coverage',
            'companies_total': len(company_names),
            'companies_with_complete_2024_2025': len(company_names) - len(uncovered),
            'uncovered_companies': uncovered,
            'skipped_reports': skipped,
        }, ensure_ascii=False))
    print(json.dumps({'records': len(records), 'metrics': sum(len(row['metrics']) for row in records),
                      'companies_with_complete_2024_2025': len(company_names) - len(uncovered),
                      'companies_total': len(company_names), 'uncovered_companies': uncovered,
                      'skipped_reports': skipped}, ensure_ascii=False))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--database-url', required=True)
    parser.add_argument('--artifact-root', required=True)
    parser.add_argument('--output', required=True)
    parser.add_argument('--require-complete', action='store_true')
    args = parser.parse_args()
    build(args.database_url, args.artifact_root, args.output, args.require_complete)
