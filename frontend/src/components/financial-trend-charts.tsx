'use client';
import { useState } from 'react';
import { financialTrend, indexedFinancialTrend, type TrendSource } from '@/lib/financial-trends.mjs';
import { money } from '@/lib/financial-comparison.mjs';

type TrendCompany={name:string;series:Record<string,Record<string,TrendSource>>;changes:Record<string,{difference:string;yoy:string|null}>};
const metrics=[{id:'net_profit',name:'归母净利润',scope:'归母口径',tone:'profit',marker:'circle'},
 {id:'operating_cash_flow',name:'经营现金流净额',scope:'合并口径',tone:'cash',marker:'square'}];

export function FinancialTrendCharts({company,periods}:{company:TrendCompany;periods:string[]}) {
 const [indexed,setIndexed]=useState(false);
 return <figure className="financial-trend-study fc-chart" aria-label={`${company.name}年度财务对照`}>
  <figcaption><div><span className="institutional-chart-kicker">FINANCIAL PERFORMANCE</span><h3>盈利与现金流</h3><p>{company.name} · {indexed?`相对变化，${periods[0]} = 100`:'独立线性刻度 · 单位：亿元'}</p></div><div className="institutional-view-switch" aria-label="趋势图模式"><button aria-pressed={!indexed} onClick={()=>setIndexed(false)}>年度金额</button><button aria-pressed={indexed} onClick={()=>setIndexed(true)}>相对变化</button></div></figcaption>
  <div className="financial-trend-pair">{metrics.map(metric=>{
   const trend=indexed?indexedFinancialTrend(company.series,periods,metric.id):financialTrend(company.series,periods,metric.id);
   if(!trend)return <section className={`financial-trend-metric ${metric.tone}`} key={metric.id}><h4>{metric.name}</h4><p role="status">基期金额须为正且已关联来源，当前不能计算相对变化。</p></section>;
   const latest=trend.points.at(-1),change=company.changes[metric.id];
   const x=(i:number)=>54+i*(312/Math.max(1,periods.length-1));
   const y=(n:number)=>230-(n-trend.min)/(trend.max-trend.min)*176;
   const segments:string[]=[];let path='';
   trend.points.forEach((p,i)=>{if(p.value===null){if(path)segments.push(path);path='';}else path+=`${path?' L':'M'} ${x(i)} ${y(p.value)}`;});
   if(path)segments.push(path);
   return <section className={`financial-trend-metric ${metric.tone}`} key={metric.id}>
    <header><h4>{metric.name}</h4><span>{metric.scope}</span></header>
    <p className="trend-latest"><strong>{money(latest?.raw??null)}</strong><span>亿元 · {latest?.period??'—'}</span></p>
    <svg viewBox="0 0 420 275" role="img" aria-label={`${metric.name}，独立金额刻度；缺失值保留为空`}>
     {trend.ticks.map(v=><g key={v}><line x1="48" x2="396" y1={y(v)} y2={y(v)} className={v===0?'trend-zero':'trend-grid'}/><text x="38" y={y(v)+4} textAnchor="end" className="trend-tick">{v.toLocaleString('zh-CN',{maximumFractionDigits:2})}</text></g>)}
     {latest&&latest.value!==null&&<rect x={x(periods.length-1)-23} y="40" width="46" height="190" className="trend-latest-band"/>}
     {segments.map((d,i)=><path d={d} key={i} className="trend-line"/>)}
     {trend.points.map((point,i)=><g key={point.period}>
      <text x={x(i)} y="260" textAnchor="middle" className="trend-tick">{point.period.replace('FY','')}</text>
      {point.value!==null?<>
       {i===periods.length-1&&<circle cx={x(i)} cy={y(point.value)} r="10" className="trend-halo"/>}
       {metric.marker==='circle'?<circle cx={x(i)} cy={y(point.value)} r="4.5" className={i===periods.length-1?'trend-point latest':'trend-point'}/>:<rect x={x(i)-4} y={y(point.value)-4} width="8" height="8" className={i===periods.length-1?'trend-point latest':'trend-point'}/>}
       <text x={x(i)} y={y(point.value)-16} textAnchor="middle" className="trend-value">{indexed?point.value.toFixed(2):money(point.raw)}</text>
       <title>{point.period}：{money(point.raw,'1')} 元</title>
      </>:<text x={x(i)} y="224" textAnchor="middle" className="trend-tick">未提供</text>}
     </g>)}
    </svg>
    <dl className="trend-changes"><div><dt>较上年增减</dt><dd>{change?`${!change.difference.startsWith('-')?'+':''}${money(change.difference)} 亿元`:'—'}</dd></div><div><dt>同比变化</dt><dd>{change?.yoy!==null&&change?.yoy!==undefined?`${Number(change.yoy)>0?'+':''}${money(change.yoy,'1')}%`:'基期不适用'}</dd></div></dl>
   </section>;
  })}</div>
  <p className="trend-caption">{indexed?`相对变化以 ${periods[0]} 为 100；基期须为正，指数不等于原始金额。`:'两图均含零点，刻度独立，线条高度不可直接跨图比较。'} 空心为历史年度、实心为最新年度；圆点与方点区分指标。缺失或未经来源校验的值不补零。</p>
 </figure>;
}
