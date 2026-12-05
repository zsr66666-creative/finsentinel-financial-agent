'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import type { Comparison, Source } from '@/components/financial-comparison';
import { FinancialTrendCharts } from '@/components/financial-trend-charts';
import { PortalIcon } from '@/components/portal-icon';
import { useResearchCatalog } from '@/components/research-catalog';
import { ReaderLink } from '@/components/reader-link';
import { catalogReports } from '@/lib/portal.mjs';
import { money } from '@/lib/financial-comparison.mjs';
import { financialTrend } from '@/lib/financial-trends.mjs';

const metrics=[{id:'net_profit',name:'归母净利润',tone:'profit',scope:'归母口径'},
 {id:'operating_cash_flow',name:'经营现金流净额',tone:'cash',scope:'合并口径'}];

export function FocusedFinancialOverview({companyId,data,loading,error,onRetry}:{companyId:string;data:Comparison|null;loading:boolean;error:string;onRetry:()=>void}) {
 const catalog=useResearchCatalog();
 const reports=catalogReports(catalog.items).filter(r=>r.company_code===companyId).sort((a,b)=>b.period.localeCompare(a.period));
 const row=data?.items.find(r=>r.company_id===companyId),pending=data?.excluded.find(r=>r.company_id===companyId);
 const periods=data?.periods??[],latestPeriod=periods.at(-1)??'',previousPeriod=periods.at(-2)??'';
 const dialog=useRef<HTMLDialogElement>(null);
 const [detail,setDetail]=useState<{source:Source;name:string;period:string}|null>(null);
 const raw=(period:string,metric:string)=>row?financialTrend(row.series,[period],metric).points[0].raw:null;
 function source(metric:string,period=latestPeriod):Source|null {
  return raw(period,metric)!==null?row!.series[period][metric]:null;
 }
 function open(metric:typeof metrics[number],period=latestPeriod){
  const record=source(metric.id,period);if(!record)return;
  setDetail({source:record,name:metric.name,period});dialog.current?.showModal();
 }
 const sourcePages=[...new Set(metrics.map(m=>source(m.id)?.page).filter((p):p is number=>typeof p==='number'&&Number.isInteger(p)&&p>0))];
 const page=sourcePages[0];
 return <section className="company-financial-overview" id="company-overview" aria-label="公司财务概览" aria-busy={loading}>
  <div className="enterprise-kpis">
   {metrics.map(metric=>{
    const value=raw(latestPeriod,metric.id),change=row?.changes[metric.id];
    const comparable=value!==null&&raw(previousPeriod,metric.id)!==null;
    return <article className={metric.tone} key={metric.id}><span><i/>{metric.name}</span><strong>{money(value)}<small>亿元</small></strong><p>{comparable&&change?.yoy!=null?<><b>{Number(change.yoy)>0?'+':''}{money(change.yoy,'1')}%</b> 同比<span> · 年度增量 {change.difference.startsWith('-')?'':'+'}{money(change.difference)} 亿元</span></>:loading?'正在加载来源关联数据':`${metric.scope} · ${latestPeriod||'最新年度'}`}</p></article>;
   })}
   <article className="periods"><span>财务对照</span><strong>{previousPeriod.replace('FY','')||'—'} <em>→</em> {latestPeriod.replace('FY','')||'—'}</strong><p>FY · 年度报告</p></article>
   <article className="reports"><span>原文定位</span><strong>{sourcePages.length>1?`${sourcePages.length} 处来源`:page?`第 ${String(page).padStart(2,'0')} 页`:'—'}</strong><p>{page?'对应报告的物理页码':loading?'正在加载来源':pending?'本公司数据待核验':'暂无来源关联金额'}</p></article>
  </div>
  {error?<div className="panel enterprise-state" role="alert">{error}<button onClick={onRetry}>重新加载财务概览</button></div>:loading?<div className="panel enterprise-state" role="status">正在加载本公司财务对照与来源…</div>:<>
   <div className="company-overview-grid">
    {row?<FinancialTrendCharts company={row} periods={periods}/>:<div className="panel enterprise-state" role="status">{pending?`${pending.name} · 待核验：${pending.reason}`:'本公司尚未纳入完整财务对比，请通过下方指标和来源核对。'}</div>}
    <section className="panel company-report-sources" id="company-reports" aria-label="公司报告与来源">
     <header><h3>原文核验</h3><Link href={`/reports?q=${encodeURIComponent(companyId)}`}>报告中心 →</Link></header>
     <div className="institutional-document-meta"><PortalIcon name="reports" size={23}/><div><strong>{row?.name??companyId}</strong><p>{latestPeriod||'年度报告'} · 来源记录</p></div>{page&&<span>{sourcePages.map(p=>`P.${String(p).padStart(2,'0')}`).join(' / ')}</span>}</div>
     {row?<div className="institutional-source-paper"><div>原文引用金额 <span>单位：元</span></div><h4>主要会计数据<br/>与财务指标</h4>{metrics.map(metric=>{
      const record=source(metric.id);return <section key={metric.id}><p>{metric.name} · {metric.scope}</p>{record?<><button className={`institutional-source-amount ${metric.tone}`} onClick={()=>open(metric)} aria-label={`核对${metric.name}原文`}><span>{latestPeriod}</span><strong>{money(record.value,'1')}</strong></button><p className="institutional-source-previous">{previousPeriod} <span>{money(raw(previousPeriod,metric.id),'1')}</span></p></>:<p className="institutional-source-unavailable">未提供来源校验的完整金额</p>}</section>;})}<small>点击金额查看原始数值、原文摘录与对应页码</small></div>:<p className="enterprise-state">{pending?'待核验数据不进入图表，不以缺失值补零。':'当前没有可核对的来源关联金额。'}</p>}
     <div className="institutional-source-links">{reports.slice(0,2).map(r=><ReaderLink key={`${r.period}-${r.document_id}`} locator={{company_code:companyId,period:r.period,document_sha256:r.document_sha256,page:r.pages[0]??1}}>{r.period} · 阅读已索引报告 →</ReaderLink>)}{!reports.length&&<p>{catalog.error?'报告目录暂不可用':'当前目录未返回该公司报告。'}</p>}</div>
    </section>
   </div>
   {row&&<section className="panel institutional-year-table" aria-label="年度财务指标"><header><h3>年度财务指标</h3><span>原始金额可追溯 · 单位：亿元</span></header><div className="institutional-table-scroll"><table><thead><tr><th>财务指标</th>{periods.map(p=><th key={p} className={p===latestPeriod?'latest-amount':''}>{p}</th>)}<th>年度增量</th><th>同比</th><th>来源</th></tr></thead><tbody>{metrics.map(metric=>{
    const change=row.changes[metric.id],comparable=raw(latestPeriod,metric.id)!==null&&raw(previousPeriod,metric.id)!==null;
    return <tr key={metric.id}><th><i className={metric.tone}/>{metric.name}</th>{periods.map(p=><td key={p} className={p===latestPeriod?'latest-amount':''}>{money(raw(p,metric.id))}</td>)}<td>{comparable&&change?`${change.difference.startsWith('-')?'':'+'}${money(change.difference)}`:'—'}</td><td>{comparable&&change?.yoy!=null?`${Number(change.yoy)>0?'+':''}${money(change.yoy,'1')}%`:'—'}</td><td><button disabled={!source(metric.id)} onClick={()=>open(metric)}>原文核对 ↗</button></td></tr>;
   })}</tbody></table></div><p>归母净利润与合并经营现金流分别核对；来源关联校验不等于人工逐项复核。</p></section>}
  </>}
  <dialog className="institutional-detail-dialog" ref={dialog} aria-label="原始金额与来源明细" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}><header><h3>{detail?.name??'来源明细'} · {row?.name??companyId}</h3><button onClick={()=>dialog.current?.close()} aria-label="关闭来源明细"><PortalIcon name="close"/></button></header>{detail&&<div><p>{detail.period} · 人民币元</p><strong className="institutional-raw-amount">{money(detail.source.value,'1')}</strong><p>对应报告 · 物理页 {detail.source.page}</p><blockquote>{detail.source.excerpt}</blockquote><a className="primary-button" href={`${detail.source.source_url}#page=${detail.source.page}`} target="_blank" rel="noreferrer">打开报告原文 ↗</a><p className="institutional-source-hash">文档 SHA-256：{detail.source.document_sha256}</p></div>}</dialog>
 </section>;
}
