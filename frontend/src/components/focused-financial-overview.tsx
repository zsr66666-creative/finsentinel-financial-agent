'use client';
import Link from 'next/link';
import type { Comparison } from '@/components/financial-comparison';
import { FinancialTrendCharts } from '@/components/financial-trend-charts';
import { ReaderLink } from '@/components/reader-link';
import { useResearchCatalog } from '@/components/research-catalog';
import { catalogReports } from '@/lib/portal.mjs';
import { money } from '@/lib/financial-comparison.mjs';
import { financialTrend } from '@/lib/financial-trends.mjs';

export function FocusedFinancialOverview({companyId,data,loading,error,onRetry}:{companyId:string;data:Comparison|null;loading:boolean;error:string;onRetry:()=>void}) {
 const catalog=useResearchCatalog();
 const reports=catalogReports(catalog.items).filter(r=>r.company_code===companyId).sort((a,b)=>b.period.localeCompare(a.period));
 const row=data?.items.find(r=>r.company_id===companyId);
 const pending=data?.excluded.find(r=>r.company_id===companyId);
 const lastPeriod=data?.periods.at(-1)??'';
 const latest=(metric:string)=>row?financialTrend(row.series,[lastPeriod],metric).points[0].raw:null;
 return <section className="company-financial-overview" id="company-overview" aria-label="公司财务概览" aria-busy={loading}>
  <div className="enterprise-kpis">
   <article className="profit"><span>归母净利润 · {lastPeriod||'最新年度'}</span><strong>{money(latest('net_profit'))}<small>亿元</small></strong><p>{row?'归母口径 · 原始金额保留至分':loading?'正在加载来源关联数据':'暂无可展示的完整金额'}</p></article>
   <article className="cash"><span>经营现金流净额 · {lastPeriod||'最新年度'}</span><strong>{money(latest('operating_cash_flow'))}<small>亿元</small></strong><p>合并报表口径 · 与归母净利润分别核对</p></article>
   <article className="reports"><span>已索引报告</span><strong>{catalog.loading||catalog.error?'—':reports.length}<small>份</small></strong><p>{catalog.error?'目录暂不可用':'仅统计当前实际索引目录'}</p></article>
   <article className="periods"><span>年度对比状态</span><strong>{loading?'加载中':row?'可展示':pending?'待核验':'未纳入'}</strong><p>{row?`${data?.periods.join(' / ')}`:'缺失或待核验值不补零'}</p></article>
  </div>
  {error?<div className="panel enterprise-state" role="alert">{error}<button onClick={onRetry}>重新加载财务概览</button></div>:loading?<div className="panel enterprise-state" role="status">正在加载本公司财务对照与来源…</div>:<div className="company-overview-grid">
   {row?<FinancialTrendCharts company={row} periods={data!.periods}/>:<div className="panel enterprise-state" role="status">{pending?`${pending.name} · 待核验：${pending.reason}`:'本公司尚未纳入完整财务对比，请通过下方指标和来源核对。'}</div>}
   <section className="panel company-report-sources" id="company-reports" aria-label="公司报告与来源">
    <header><h3>报告与来源</h3><Link href={`/reports?q=${encodeURIComponent(companyId)}`}>全部报告 →</Link></header>
    {reports.slice(0,3).map(r=><article key={`${r.period}-${r.document_id}`}><div><strong>{r.period} · 已索引报告</strong><p>{r.pages.length} 个物理页 · {r.chunk_count} 个片段</p></div><ReaderLink locator={{company_code:companyId,period:r.period,document_sha256:r.document_sha256,page:r.pages[0]??1}}/></article>)}
    {!reports.length&&<p className="enterprise-state">{catalog.error?'报告目录暂不可用':'当前目录未返回该公司报告。'}</p>}
    <div className="source-verification-note">核对顺序：报告期间 → 指标口径 → 原始金额 → 来源页码。来源关联校验不等于人工逐项数值审计。</div>
   </section>
  </div>}
 </section>;
}
