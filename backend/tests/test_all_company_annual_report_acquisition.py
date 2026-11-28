import copy
import json
from pathlib import Path

import pytest

from scripts.acquire_all_company_annual_reports import validate_manifest


def source_manifest():
    path = Path(__file__).resolve().parents[2] / 'data/manifests/financial-analysis-2025-source-manifest.json'
    return json.loads(path.read_text(encoding='utf-8'))


def source_manifest_2024():
    path = Path(__file__).resolve().parents[2] / 'data/manifests/financial-analysis-2024-source-manifest.json'
    return json.loads(path.read_text(encoding='utf-8'))


def test_source_manifest_covers_each_company_with_one_official_2025_annual_report():
    manifest = source_manifest()
    company_codes = {item['company_code'] for item in manifest['items']}

    reports = validate_manifest(manifest, company_codes)

    assert len(reports) == 27
    assert '000100' in company_codes
    assert '000725' in company_codes
    assert all(report['report_period'] == '2025FY' for report in reports)
    assert all('摘要' not in report['title'] for report in reports)


def test_source_manifest_rejects_missing_company_and_summary_pdf():
    manifest = source_manifest()
    codes_with_uncovered_company = {item['company_code'] for item in manifest['items']} | {'999999'}
    with pytest.raises(ValueError, match='cover every company'):
        validate_manifest(manifest, codes_with_uncovered_company)

    malformed = copy.deepcopy(manifest)
    malformed['items'][0]['title'] += '摘要'
    with pytest.raises(ValueError, match='full annual report'):
        validate_manifest(malformed, {item['company_code'] for item in malformed['items']})


def test_2024_manifest_covers_all_production_companies_with_full_official_reports():
    manifest = source_manifest_2024()
    company_codes = {item['company_code'] for item in source_manifest()['items']}

    reports = validate_manifest(manifest, company_codes)

    assert len(reports) == 27
    assert {report['company_code'] for report in reports} == company_codes
    assert all(report['report_period'] == '2024FY' for report in reports)
    assert all(report['source_url'].startswith('https://static.cninfo.com.cn/finalpage/') for report in reports)
    assert all('摘要' not in report['title'] for report in reports)


def test_annual_report_manifest_rejects_year_mismatch():
    manifest = source_manifest_2024()
    manifest['items'][0]['title'] = '2025年年度报告'

    with pytest.raises(ValueError, match='full annual report'):
        validate_manifest(manifest, {item['company_code'] for item in manifest['items']})
