import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { normalizeFinancialAnalysis } from '../src/lib/domain.mjs';

test('analysis normalization keeps period and metric coverage gaps', () => {
  const result = normalizeFinancialAnalysis({
    status: 'needs_review',
    missing_inputs: [{ period: '2024FY', metric: 'net_profit', reason: 'missing' }],
  });

  assert.deepEqual(result.missing_inputs, [
    { period: '2024FY', metric: 'net_profit', reason: 'missing' },
  ]);
});

test('all-company analysis selects the sourced years and explains automatic validation', () => {
  const source = readFileSync(new URL('../src/components/financial-analysis-panel.tsx', import.meta.url), 'utf8');

  assert.match(source, /useState\('2024FY'\)/);
  assert.match(source, /useState\('2025FY'\)/);
  assert.match(source, /2024FY.*2025FY/);
  assert.match(source, /来源校验（自动）/);
  assert.match(source, /missing_inputs/);
  assert.doesNotMatch(source, /使用已人工核验、口径一致的年报数据/);
});

test('every company page mounts one auditable analysis panel', () => {
  const source = readFileSync(new URL('../src/components/company-research.tsx', import.meta.url), 'utf8');

  assert.match(source, /<FinancialAnalysisPanel key=\{companyId\} companyId=\{companyId\} inputs=\{metrics\} \/>/);
  assert.doesNotMatch(source, /\]\s*&&\s*<FinancialAnalysisPanel/);
});

test('auditable analysis stays hidden until the user submits a year range', () => {
  const source = readFileSync(new URL('../src/components/financial-analysis-panel.tsx', import.meta.url), 'utf8');

  assert.match(source, /void run\(fromPeriod, toPeriod\)/);
  assert.doesNotMatch(source, /setRequest\(/);
  assert.doesNotMatch(source, /if \(!request\) return/);
});

test('auditable analysis request has a bounded wait and visible timeout state', () => {
  const source = readFileSync(new URL('../src/components/financial-analysis-panel.tsx', import.meta.url), 'utf8');

  assert.match(source, /setTimeout\(\(\) => \{ timedOut = true; controller\.abort\(\); \}, 20000\)/);
  assert.match(source, /请求超过 20 秒仍未完成，请检查网络或稍后重试。/);
  assert.match(source, /finally \{\s*clearTimeout\(timer\)/);
});

test('analysis exposes HTTP, parse, and empty-result outcomes instead of silently clearing', () => {
  const source = readFileSync(new URL('../src/components/financial-analysis-panel.tsx', import.meta.url), 'utf8');

  assert.match(source, /HTTP \$\{response\.status\} 已返回/);
  assert.match(source, /分析结果已解析/);
  assert.match(source, /响应中未包含可展示的计算指标或证据/);
  assert.match(source, /JSON解析失败/);
  assert.match(source, /分析请求已提交，正在校验所选年度/);
  assert.match(source, /flushSync\(\(\) => \{/);
  assert.ok(source.indexOf('flushSync(() => {') < source.indexOf('authFetch(`/api/v1/companies/'));
  assert.match(source, /scrollIntoView\(\{ behavior: 'smooth', block: 'start' \}\)/);
  assert.match(source, /分析结果已展示/);
});
