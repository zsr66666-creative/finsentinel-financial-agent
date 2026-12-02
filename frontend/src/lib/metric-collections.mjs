// Group references, never aggregate or coerce monetary values across scopes/units.
export function metricCollections(rows, metric = 'all') {
  const groups = new Map();
  for (const row of rows) {
    if (metric !== 'all' && (row.metric ?? row.name ?? 'unknown') !== metric) continue;
    const period = typeof row.period === 'string' && row.period.trim() ? row.period : '报告期未标注';
    if (!groups.has(period)) groups.set(period, { period, rows: [] });
    groups.get(period).rows.push(row);
  }
  const order = period => {
    const match = /^(\d{4})(FY|H1|Q[1-4])$/.exec(period);
    return match ? Number(match[1]) * 10 + ({ FY: 5, H1: 2, Q1: 1, Q2: 2, Q3: 3, Q4: 4 })[match[2]] : -1;
  };
  return [...groups.values()].sort((a, b) => order(b.period) - order(a.period) || b.period.localeCompare(a.period));
}
