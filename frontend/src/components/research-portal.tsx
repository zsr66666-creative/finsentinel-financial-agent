'use client';
import { ReportCard } from '@/components/report-card';
import { reportYear, reportTone, filterReports } from '@/lib/report-presentation.mjs';
import Link from 'next/link';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PortalShell } from '@/components/portal-shell';
import { PortalIcon } from '@/components/portal-icon';
import { CatalogStatus, useResearchCatalog } from '@/components/research-catalog';
import { paginateCompanies, companyPageNumbers } from '@/lib/pagination.mjs';
import { catalogCompanies, catalogReports, catalogSummary, filterCompanies } from '@/lib/portal.mjs';
function CatalogBrowserContent({kind='companies',compact=false}:{kind?:'companies'|'reports';compact?:boolean}){
 const params=useSearchParams();const routeQuery=params.get('q')??'';
 const catalog=useResearchCatalog();const [industry,setIndustry]=useState('all');const [query,setQuery]=useState('');const [year,setYear]=useState('all');const [page,setPage]=useState(1);const countRef=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(!compact){setQuery(routeQuery);setPage(1);}},[compact,routeQuery]);
 const companies=catalogCompanies(catalog.items);const industries=Array.from(new Set(companies.map(c=>c.industry)));
 const filtered=filterCompanies(companies,industry,query);const codes=new Set(filtered.map(c=>c.company_code));
 const allReports=catalogReports(catalog.items);
 const years=Array.from(new Set(allReports.map(r=>reportYear(r.period)).filter(Boolean))).sort().reverse();
 const reports=filterReports(allReports.filter(r=>codes.has(r.company_code)),year);
 const companyPaging=paginateCompanies(filtered,page),reportPaging=paginateCompanies(reports,page);
 const paging=kind==='reports'?reportPaging:companyPaging;const paginated=!compact;
 const shown=compact?filtered.slice(0,6):companyPaging.items;const shownReports=compact?reports.slice(0,6):reportPaging.items;
 const itemLabel=kind==='reports'?'报告':'公司',unit=kind==='reports'?'份':'家';
 function changePage(next:number){setPage(next);requestAnimationFrame(()=>{countRef.current?.scrollIntoView({block:'start',behavior:'instant'});countRef.current?.focus({preventScroll:true});});}
 return <section className="portal-catalog" aria-label={kind==='reports'?'报告目录':'公司目录'}>
 {compact&&<div className="portal-section-heading"><div><h2>{kind==='reports'?'已索引报告':'探索公司'}</h2><p>从真实入库范围出发，进入独立研究页面。</p></div>{compact&&<Link href="/companies">全部公司 →</Link>}</div>}
 {kind==='reports'?<form className="enterprise-catalog-filters" onSubmit={e=>e.preventDefault()}>
  <label>公司名称 / 股票代码<span className="portal-filter"><PortalIcon name="search"/><input type="search" aria-label="筛选公司名称或代码" placeholder="输入名称或代码查找报告" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/></span></label>
  <label>所属行业<select aria-label="筛选报告行业" value={industry} onChange={e=>{setIndustry(e.target.value);setPage(1);}}><option value="all">全部行业</option>{industries.map(i=><option key={i}>{i}</option>)}</select></label>
  <label>报告年度<select aria-label="筛选报告年度" value={year} onChange={e=>{setYear(e.target.value);setPage(1);}}><option value="all">全部年度</option>{years.map(y=><option key={y}>{y}</option>)}</select></label>
  <button type="button" className="secondary-button" onClick={()=>{setQuery('');setIndustry('all');setYear('all');setPage(1);}}>重置筛选</button>
  <p>输入即筛选 · 条件作用于完整目录，再按每页 12 份展示。</p>
 </form>:<div className="portal-catalog-tools"><div className="portal-tabs" aria-label="行业筛选"><button aria-pressed={industry==='all'} onClick={()=>{setIndustry('all');setPage(1);}}>全部行业</button>{industries.map(i=><button key={i} aria-pressed={industry===i} onClick={()=>{setIndustry(i);setPage(1);}}>{i}</button>)}</div><label className="portal-filter"><PortalIcon name="search"/><input type="search" aria-label="筛选公司名称或代码" placeholder="公司名称 / 代码" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/></label></div>}
 <CatalogStatus/>{!catalog.loading&&!catalog.error&&catalog.items.length>0&&<>
 <p className="portal-list-count" ref={countRef} tabIndex={-1} aria-live="polite" aria-atomic="true">{kind==='reports'?`${reports.length} 份报告`:`${filtered.length} 家公司`} · 实际已索引{paginated&&paging.total>0&&<span> · 显示 {paging.start}–{paging.end} {unit} · 第 {paging.page} / {paging.totalPages} 页</span>}</p>
 {kind==='reports'&&<div className="report-year-legend" aria-label="报告年度配色"><small>年度配色 · 仅区分期间</small>{years.map(y=><span className="report-year-key" data-tone={reportTone(`${y}FY`)} key={y}><i aria-hidden="true"/>{y}</span>)}</div>}
 {kind==='companies'?<div className="portal-company-list">{shown.map(c=><article className="portal-company-row" key={c.company_code}>
 <header><span className="portal-company-monogram" aria-hidden="true">{c.company_name.slice(0,1)}</span><div><h3><Link href={`/companies/${c.company_code}`}>{c.company_name}</Link></h3><p className="reference-company-code">{c.company_code}</p></div><span className="reference-company-industry">{c.industry}</span></header>
 <div className="reference-company-periods"><div className="reference-company-report-label"><PortalIcon name="reports" size={17}/><span>报告年度<small>{c.report_count} 份已索引报告</small></span></div><div className="reference-company-period-chips">{c.periods.map(period=><span key={period}>{period}</span>)}</div></div>
 <div className="reference-company-statuses"><p className="reference-company-status"><span aria-hidden="true">●</span> 原文可检索</p><span className="reference-company-research"><PortalIcon name="companies" size={14}/>公司研究</span></div><p className="reference-company-note">选择报告年度，查看财务表现、计算与来源证据。</p>
 <footer><Link href={`/evidence?company=${c.company_code}&period=${encodeURIComponent(c.periods[c.periods.length-1]??'')}`}><PortalIcon name="search" size={16}/>检索原文</Link><Link className="reference-detail-link" href={`/companies/${c.company_code}`}>进入研究 <PortalIcon name="arrow" size={14}/></Link></footer>
 </article>)}</div>:<div className="portal-report-list">{shownReports.map(r=><ReportCard report={r} key={`${r.company_code}-${r.period}-${r.document_id}-${r.document_sha256}`}/>)}</div>}
 {paginated&&paging.total>0&&<nav className="company-pagination" aria-label={`${itemLabel}列表分页`}><p>显示 {paging.start}–{paging.end} {unit}，共 {paging.total} {unit}<span>每页 12 {unit}</span></p><div className="company-pagination-controls"><button type="button" disabled={paging.page===1} onClick={()=>changePage(paging.page-1)} aria-label={`上一页${itemLabel}`}>上一页</button>{companyPageNumbers(paging.page,paging.totalPages).map(value=>typeof value==='number'?<button type="button" key={value} aria-label={`第 ${value} 页${itemLabel}`} aria-current={value===paging.page?'page':undefined} onClick={()=>changePage(value)}>{value}</button>:<span key={value} aria-hidden="true">…</span>)}<button type="button" disabled={paging.page===paging.totalPages} onClick={()=>changePage(paging.page+1)} aria-label={`下一页${itemLabel}`}>下一页</button></div></nav>}
 {!(kind==='reports'?reports.length:filtered.length)&&<p className="portal-state" role="status">当前筛选没有匹配结果，请调整行业或搜索词。</p>}
 </>}
 </section>;
}
export function CatalogBrowser(props:{kind?:'companies'|'reports';compact?:boolean}){return <Suspense fallback={<p role="status">正在打开目录…</p>}><CatalogBrowserContent {...props}/></Suspense>;}
export function ResearchHome(){
 const catalog=useResearchCatalog();const summary=catalogSummary(catalog.items);
 const ready=!catalog.loading&&!catalog.error;const companies=catalogCompanies(catalog.items);
 const featured=companies.slice(0,3);
 return <PortalShell title="研究概览"><div className="content portal-content reference-home">
  <header className="reference-page-heading"><h1>研究概览</h1><Link className="secondary-button" href="/companies">开始研究 <PortalIcon name="arrow" size={15}/></Link></header>
  <section className="reference-summary" aria-label="真实研究目录统计">
   <div className="reference-summary-main"><h2>研究范围概览</h2><p>公司、报告与原文索引覆盖</p>
    <div className="reference-kpis">{[
     [summary.companies,'已索引公司','当前研究目录','companies'],
     [summary.reports,'已索引报告','已接入的真实报告','reports'],
     [summary.chunks,'原文片段','可检索的来源片段','evals']
    ].map(([value,label,note,icon])=><article key={String(label)}><div className="reference-kpi-label"><span className="reference-icon"><PortalIcon name={String(icon)} size={17}/></span>{label}</div><strong>{ready?Number(value).toLocaleString():'—'}</strong><small>{note}</small><div className="reference-kpi-footer">实时目录统计</div></article>)}</div>
   </div><aside className="reference-summary-status"><small>当前研究状态</small><strong>{catalog.loading?'目录加载中':catalog.error?'目录未连接':'目录已连接'}</strong><p className={catalog.error?'error':''}>{catalog.error?'请重试加载研究目录':catalog.loading?'正在获取真实索引范围':'● 原文索引可用'}</p><small>分析结果以选定报告为准</small><Link href="/companies" className="primary-button">开始研究 <PortalIcon name="arrow" size={17}/></Link></aside>
  </section><CatalogStatus/>
  <div className="reference-home-columns">
   <section className="reference-panel"><header><div className="reference-panel-title"><span className="reference-icon"><PortalIcon name="reports" size={17}/></span><h2>报告与证据</h2></div><p>从可定位来源开始研究</p></header><div className="reference-list">{[
    ['/reports','报告库','按公司和报告期查看已索引材料'],
    ['/evidence','原文检索','检索来源片段，打开报告物理页'],
    ['/compare','证据比较','核对期间、口径与金额变化']
   ].map(([href,title,note])=><Link key={href} href={href}><i/><span><strong>{title}</strong><small>{note}</small></span><PortalIcon name="arrow" size={17}/></Link>)}</div></section>
   <section className="reference-panel"><header><div className="reference-panel-title"><span className="reference-icon mint"><PortalIcon name="companies" size={17}/></span><h2>公司研究</h2></div><p>进入公司，选择报告期后运行可审计分析</p></header><div className="reference-list">{featured.map(c=><Link href={`/companies/${c.company_code}`} key={c.company_code}><i/><span><strong>{c.company_name}</strong><small>{c.company_code} · {c.report_count} 份报告 · {c.periods.join(' / ')}</small></span><span className="reference-detail-link">查看</span></Link>)}{!featured.length&&<p className="empty">{catalog.loading?'正在加载公司目录…':'暂无可展示的公司。'}</p>}</div></section>
  </div>
  <section className="reference-workflow"><h2>研究流程</h2><div>{[
   ['/companies','01 选择公司','进入独立公司研究页'],['/reports','02 选择报告期','确认分析年度与报表口径'],['/evidence','03 核对结论','查看图表、计算与原文证据']
  ].map(([href,title,note])=><Link href={href} key={href}><strong>{title}</strong><span>{note}</span></Link>)}</div></section>
 </div></PortalShell>;
}
export function ResearchLibrary({kind}:{kind:'companies'|'reports'}){const title=kind==='companies'?'公司研究':'报告库';return <PortalShell title={title}><div className={`content portal-content ${kind==='companies'?'company-library':'report-library'}`}><section className="portal-page-title"><span className="portal-kicker">RESEARCH LIBRARY</span><h1>{title}</h1><p>{kind==='companies'?'独立查看每家公司的报告、指标与证据。':'报告覆盖范围以实际索引为准；选页材料不代表全文覆盖。'}</p></section><CatalogBrowser kind={kind}/></div></PortalShell>;}
