import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { loadFinancialAnalysisPageData } from '../src/lib/financial-analysis-page-data.mjs';

test('server page loader forwards session cookies and returns company plus submitted analysis', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(url.endsWith('/000100')
      ? { id: '000100', name: 'TCL科技' }
      : { status: 'needs_review', classification: '待复核', metrics: {}, charts: [], evidence: [] }), { status: 200 });
  };

  const result = await loadFinancialAnalysisPageData({
    companyId: '000100',
    searchParams: { from_period: '2024FY', to_period: '2025FY' },
    cookie: 'session=valid',
    fetchImpl,
    apiBaseUrl: 'http://127.0.0.1:8000',
  });

  assert.equal(result.company.name, 'TCL科技');
  assert.equal(result.analysis.classification, '待复核');
  assert.equal(calls.length, 2);
  assert.ok(calls.every(({ init }) => init.headers.cookie === 'session=valid'));
  assert.match(calls[1].url, /from_period=2024FY&to_period=2025FY$/);
});

test('server loader reports invalid year ranges without calling analysis API', async () => {
  const calls = [];
  const result = await loadFinancialAnalysisPageData({
    companyId: '000100',
    searchParams: { from_period: '2025FY', to_period: '2024FY' },
    cookie: '',
    fetchImpl: async url => {
      calls.push(url);
      return new Response(JSON.stringify({ id: '000100', name: 'TCL科技' }), { status: 200 });
    },
    apiBaseUrl: 'http://127.0.0.1:8000',
  });

  assert.equal(calls.length, 1);
  assert.match(result.analysisError, /起始年度早于截止年度/);
});

test('server loader exposes API errors in page data rather than dropping the submission', async () => {
  const result = await loadFinancialAnalysisPageData({
    companyId: '000100',
    searchParams: { from_period: '2024FY', to_period: '2025FY' },
    cookie: 'session=expired',
    fetchImpl: async url => new Response(JSON.stringify(url.endsWith('/000100') ? { id: '000100', name: 'TCL科技' } : {}), {
      status: url.endsWith('/000100') ? 200 : 401,
    }),
    apiBaseUrl: 'http://127.0.0.1:8000',
  });

  assert.match(result.analysisError, /登录会话已失效/);
});

test('company analysis can submit and display without client-side event handlers', () => {
  const panel = readFileSync(new URL('../src/components/financial-analysis-panel.tsx', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../src/app/companies/[companyId]/page.tsx', import.meta.url), 'utf8');

  assert.match(panel, /<form[^>]+method="get"/);
  assert.match(panel, /name="from_period"/);
  assert.match(panel, /name="to_period"/);
  assert.match(panel, /financial-analysis-results/);
  assert.match(page, /loadFinancialAnalysisPageData/);
  assert.match(page, /headers\(\)/);
});
