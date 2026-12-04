import test from 'node:test';
import assert from 'node:assert/strict';
import { reportTone, reportYear, filterReports } from '../src/lib/report-presentation.mjs';
import { financialTrend } from '../src/lib/financial-trends.mjs';

test('report hues follow periods across reordering and pagination, unknown periods stay neutral', () => {
  const periods = ['2018FY','2019FY','2020FY','2022FY','2023FY','2024FY','2025FY'];
  assert.equal(new Set(periods.map(reportTone)).size, 7);
  assert.equal(reportTone('2025FY'), reportTone('2025Q1'));
  assert.equal(reportTone('2024H1'), reportTone('2024FY'));
  assert.equal(reportYear('2025FY'), '2025');
  assert.equal(reportTone('unknown'), 'neutral');
  assert.equal(reportYear(''), '');
  assert.deepEqual(periods.map(reportTone), periods.toReversed().map(reportTone).reverse());
});

test('report year filtering keeps distinct PDFs and applies to the complete filtered catalog', () => {
  const rows = Array.from({length:25},(_,i)=>({company_code: '000100',period:i%2?'2024FY':'2025FY',document_id:String(i)}));
  assert.equal(filterReports(rows, '2025').length,13);
  assert.equal(filterReports(rows, 'all').length,25);
  assert.equal(filterReports(rows, '2023').length,0);
  assert.equal(new Set(filterReports(rows,'2025').map(r=>r.document_id)).size,13);
});

const proof = value => ({value,unit:'CNY',extraction_status:'source_verified'});
test('trend geometry preserves true zero and negative values, leaves missing or invalid inputs as gaps', () => {
  const series = {'2023FY':{net_profit:proof('0')},'2024FY':{net_profit:proof('-200000000')},'2025FY':{net_profit:proof('500000000')}};
  const result = financialTrend(series,['2023FY','2024FY','2025FY'],'net_profit');
  assert.deepEqual(result.points.map(p=>p.value),[0,-2,5]);
  assert.ok(result.min<=-2 && result.max>=5);
  assert.ok(result.ticks.includes(0));
  const invalid = {'2023FY':{net_profit:proof('')},'2024FY':{net_profit:{...proof('100'),unit:'USD'}},'2025FY':{net_profit:{...proof('123'),extraction_status:'unverified'}}};
  assert.deepEqual(financialTrend(invalid,['2023FY','2024FY','2025FY'],'net_profit').points.map(p=>p.value),[null,null,null]);
  assert.deepEqual(financialTrend({},['2024FY'],'net_profit').points.map(p=>p.value),[null]);
});

test('each metric has its own zero-inclusive scale and authoritative decimal source string', () => {
  const series = {'2024FY':{net_profit:proof('1564109407.00'),operating_cash_flow:proof('29526569404.00')},'2025FY':{net_profit:proof('4516783411.00'),operating_cash_flow:proof('44021698580.00')}};
  const profit=financialTrend(series,['2024FY','2025FY'],'net_profit');
  const cash=financialTrend(series,['2024FY','2025FY'],'operating_cash_flow');
  assert.ok(profit.max < cash.max);
  assert.equal(profit.min,0);
  assert.equal(profit.points[1].raw,'4516783411.00');
  const zero=financialTrend({'2025FY':{net_profit:proof('0')}},['2025FY'],'net_profit');
  assert.ok(Number.isFinite(zero.max) && zero.max>zero.min);
});
