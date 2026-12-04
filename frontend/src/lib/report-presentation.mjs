const hues = ['rose','apricot','gold','sage','cyan','blue','violet'];
const approvedYears = [2018,2019,2020,2022,2023,2024,2025];
export function reportYear(period) {
  return typeof period === 'string' ? period.match(/^(\d{4})(?:FY|H[12]|Q[1-4])$/)?.[1] ?? '' : '';
}
export function reportTone(period) {
  const year=Number(reportYear(period));
  if (!year) return 'neutral';
  const index=approvedYears.indexOf(year);
  return hues[index>=0 ? index : ((year-2026)%7+7)%7];
}
export function filterReports(rows,year='all') {
  return rows.filter(row=>year==='all'||reportYear(row.period)===year);
}
