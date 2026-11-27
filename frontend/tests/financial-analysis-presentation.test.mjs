import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formatAnalysisValue, formulaExpression, formulaSubstitution, reportPdf } from '../src/lib/financial-analysis-presentation.mjs';

test('company pages keep only the first duplicate analysis panel visible', () => {
  const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');
  assert.match(css, /\.company-research\s*>\s*\.financial-analysis-panel\s*~\s*\.financial-analysis-panel\s*\{\s*display:\s*none;\s*\}/);
});

test('analysis values use readable precision and units', () => {
  assert.equal(formatAnalysisValue('0.409751625', '%'), '+0.41%');
  assert.equal(formatAnalysisValue('-21.0317359', '%'), '-21.03%');
  assert.equal(formatAnalysisValue('0.60847309', 'ratio'), '0.61 倍');
  assert.equal(formatAnalysisValue(null, '%'), '—');
});

test('formula expressions are selected by metric name', () => {
  assert.match(formulaExpression('net_profit_yoy'), /NP_t/);
  assert.match(formulaExpression('cash_profit_ratio'), /OCF_t/);
  assert.equal(formulaExpression('unknown'), '');
});

test('formula substitutions show period-bound source values', () => {
  assert.deepEqual(formulaSubstitution({
    input_ids: ['previous', 'current'], evidence_ids: ['proof-prev', 'proof-current'],
  }, [
    { id: 'previous', period: '2023FY', metric: 'net_profit', value: '3506011590.67', unit: 'CNY' },
    { id: 'current', period: '2024FY', metric: 'net_profit', value: '3520377530.14', unit: 'CNY' },
  ], [
    { evidence_id: 'proof-prev', metric: 'net_profit', period: '2023FY', page: 167 },
    { evidence_id: 'proof-current', metric: 'net_profit', period: '2024FY', page: 173 },
  ]), [
    { period: '2023FY', label: '归母净利润', value: '3,506,011,590.67 元', page: 167 },
    { period: '2024FY', label: '归母净利润', value: '3,520,377,530.14 元', page: 173 },
  ]);
});

test('PDF links point to the official report and requested physical page', () => {
  assert.equal(reportPdf('https://static.cninfo.com.cn/finalpage/2025-03-25/1222882571.PDF', 173),
    'https://static.cninfo.com.cn/finalpage/2025-03-25/1222882571.PDF#page=173');
  assert.equal(reportPdf('https://example.test/report.pdf', 173), null);
  assert.equal(reportPdf('javascript:alert(1)', 173), null);
});

test('financial analysis review state explains when calculation inputs are not verified', () => {
  const source = readFileSync(new URL('../src/components/financial-analysis-panel.tsx', import.meta.url), 'utf8');
  assert.match(source, /尚无已核验财务输入/);
  assert.match(source, /无法计算/);
});

