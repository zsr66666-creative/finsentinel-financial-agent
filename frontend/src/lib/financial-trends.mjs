// Source decimal strings are authoritative; these numbers are display coordinates only.
export function financialTrend(series,periods,metric) {
  const points=periods.map(period=>{
    const source=series?.[period]?.[metric];
    const valid=source?.unit==='CNY' && ['source_verified','human_verified'].includes(source.extraction_status) &&
      typeof source.value==='string' && /^-?\d+(?:\.\d+)?$/.test(source.value) && Number.isFinite(Number(source.value));
    return {period,raw:valid?source.value:null,value:valid?Number(source.value)/1e8:null};
  });
  return {points,...trendScale(points.flatMap(p=>p.value===null?[]:[p.value]))};
}
function trendScale(values) {
  const low=Math.min(0,...values),high=Math.max(0,...values),span=high-low||1;
  const target=span/3,power=10**Math.floor(Math.log10(target));
  const step=[1,2,2.5,5,10].find(n=>n*power>=target)*power;
  const min=low<0?Math.floor((low-span*.05)/step)*step:0;
  const max=high>0?Math.ceil((high+span*.12)/step)*step:(low<0?0:1);
  const ticks=[];
  for(let i=0;i<=Math.round((max-min)/step);i++) ticks.push(Number((min+i*step).toPrecision(12)));
  return {min,max,ticks};
}

// A common positive verified base is required; retain original source strings.
export function indexedFinancialTrend(series,periods,metric) {
  const trend=financialTrend(series,periods,metric),base=trend.points[0]?.value;
  if(base==null||base<=0)return null;
  const points=trend.points.map(p=>({...p,value:p.value===null?null:p.value/base*100}));
  return {points,...trendScale(points.flatMap(p=>p.value===null?[]:[p.value]))};
}
