import test from 'node:test';
import assert from 'node:assert/strict';
import { metricCollections } from '../src/lib/metric-collections.mjs';

test('collections sort actual periods latest first without changing amounts or losing duplicate records', () => {
  const rows = [
    { period: '2024FY', metric: 'net_profit', value: '0.00' },
    { period: '2025FY', metric: 'net_profit', value: '-9007199254740993.01' },
    { period: '2025FY', metric: 'net_profit', value: '2.00', statement_scope: 'parent' },
    { period: '2025H1', metric: 'revenue', value: null },
    { metric: 'net_profit', value: '3.00' },
  ];
  const snapshot = structuredClone(rows);
  const groups = metricCollections(rows);
  assert.deepEqual(groups.map(g => g.period), ['2025FY', '2025H1', '2024FY', '报告期未标注']);
  assert.equal(groups[0].rows.length, 2);
  assert.equal(groups[0].rows[0].value, '-9007199254740993.01');
  assert.equal(groups.flatMap(g => g.rows).length, rows.length);
  assert.deepEqual(rows, snapshot);
});

test('metric filter searches every period and preserves missing fields and unknown periods', () => {
  const rows = [{ period: '2023FY', metric: 'revenue', value: '0' },
    { period: 'unlabelled', name: 'legacy', value: null },
    { period: '2025FY', metric: 'revenue', value: '1' }];
  assert.deepEqual(metricCollections(rows, 'legacy')[0].rows, [rows[1]]);
  assert.deepEqual(metricCollections(rows, 'revenue').map(g => g.period), ['2025FY', '2023FY']);
  assert.deepEqual(metricCollections(rows, 'absent'), []);
  assert.deepEqual(metricCollections([]), []);
});
