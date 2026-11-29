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

  assert.match(source, /useState\(initialAnalysis\?\.from_period \?\? '2024FY'\)/);
  assert.match(source, /useState\(initialAnalysis\?\.to_period \?\? '2025FY'\)/);
  assert.match(source, /2024FY.*2025FY/);
  assert.match(source, /来源校验（自动）/);
  assert.match(source, /missing_inputs/);
  assert.doesNotMatch(source, /使用已人工核验、口径一致的年报数据/);
});

test('every company page mounts one auditable analysis panel', () => {
  const source = readFileSync(new URL('../src/components/company-research.tsx', import.meta.url), 'utf8');

  assert.match(source, /<FinancialAnalysisPanel key=\{companyId\} companyId=\{companyId\} inputs=\{metrics\} initialAnalysis=/);
  assert.doesNotMatch(source, /\]\s*&&\s*<FinancialAnalysisPanel/);
});

test('auditable analysis submits the selected years with a native same-page GET form', () => {
  const source = readFileSync(new URL('../src/components/financial-analysis-panel.tsx', import.meta.url), 'utf8');

  assert.match(source, /<form className="financial-analysis-controls" method="get" action=\{`\/companies\//);
  assert.match(source, /<select name="from_period"/);
  assert.match(source, /<select name="to_period"/);
  assert.match(source, /type="submit"/);
  assert.match(source, /id="financial-analysis-results"/);
  assert.doesNotMatch(source, /authFetch\(/);
});

test('server analysis calls have a bounded wait and explicit error state', () => {
  const source = readFileSync(new URL('../src/lib/financial-analysis-page-data.mjs', import.meta.url), 'utf8');

  assert.match(source, /AbortSignal\.timeout\(20000\)/);
  assert.match(source, /分析服务暂时不可用/);
});

test('analysis page exposes server HTTP, parse, and empty-result outcomes', () => {
  const source = readFileSync(new URL('../src/components/financial-analysis-panel.tsx', import.meta.url), 'utf8');
  const loader = readFileSync(new URL('../src/lib/financial-analysis-page-data.mjs', import.meta.url), 'utf8');

  assert.match(source, /响应中未包含可展示的计算指标或证据/);
  assert.match(loader, /JSON\.parse|response\.json\(\)/);
  assert.match(loader, /errorForStatus/);
});
