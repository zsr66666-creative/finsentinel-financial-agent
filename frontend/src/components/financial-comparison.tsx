'use client';
import { useEffect, useMemo, useState } from 'react';
import { authFetch } from '@/lib/accounts.mjs';
import { money, pageRows, symlog, scatterLabels } from '@/lib/financial-comparison.mjs';

type Source = {value:string;unit:string;page:number;excerpt:string;document_sha256:string;source_url:string;extraction_status:string};
type Company = {company_id:string;name:string;series:Record<string,Record<string,Source>>;changes:Record<string,{difference:string;yoy:string|null}>};
type Excluded = {company_id:string;name:string;reason:string};
type Comparison = {items:Company[];excluded:Excluded[];periods:string[];verification:string;scope_note:string};
const metrics = [{id:'net_profit',name:'归母净利润',color:'var(--fc-purple)'},{id:'operating_cash_flow',name:'经营活动现金流量净额',color:'var(--fc-teal)'}];
const amount = (s:Source|undefined) => s ? Number(s.value)/1e8 : 0;
export function ComparisonPager({page,pages,total,label,onChange}:{page:number;pages:number;total:number;label:string;onChange:(page:number)=>void}) {
 return <nav className="fc-pager" aria-label={`${label}分页`}><span>共 {total} {label==='公司'?'家':'条'} · 每页 12 {label==='公司'?'家':'条'}</span><div><button disabled={page<=1} onClick={()=>onChange(page-1)} aria-label={`${label}上一页`}>←</button><span aria-live="polite">{page} / {pages}</span><button disabled={page>=pages} onClick={()=>onChange(page+1)} aria-label={`${label}下一页`}>→</button></div></nav>;
}
function PairBars({previous,current,min,max,color}:{previous:number;current:number;min:number;max:number;color:string}) {
 const x=(v:number)=>8+(v-min)/(max-min||1)*204,zero=x(0);
 return <svg className="fc-pair-bars" viewBox="0 0 220 36" aria-hidden="true"><line x1={zero} x2={zero} y1="0" y2="36" className="fc-baseline"/>{[previous,current].map((v,i)=><rect key={i} x={Math.min(x(v),zero)} y={i*18+2} width={Math.max(.8,Math.abs(x(v)-zero))} height="12" rx="3" fill={color} opacity={i?1:.33}/>)}</svg>;
}
function Trend({row,periods}:{row:Company;periods:string[]}) {
 const values=periods.flatMap(p=>metrics.map(m=>amount(row.series[p]?.[m.id])));
 const low=Math.min(0,...values),high=Math.max(0,...values),range=high-low||1;
 const y=(v:number)=>260-(v-low)/range*190,zero=y(0);
 return <figure className="fc-chart"><figcaption><b>b</b><div><h3>{row.name} · 三年财务轨迹</h3><p>相同金额坐标 · 单位：亿元</p></div></figcaption><div className="fc-chart-scroll" tabIndex={0} role="region" aria-label="三年柱状图，可横向滚动"><svg viewBox="0 0 640 335" role="img" aria-label={`${row.name}三年归母净利润和经营现金流柱状图`}>
 {[0,.5,1].map(t=>{const v=low+t*range;return <g key={t}><line x1="72" x2="620" y1={y(v)} y2={y(v)} className="fc-gridline"/><text x="62" y={y(v)+5} textAnchor="end" className="fc-axis">{v.toFixed(0)}</text></g>;})}<line x1="72" x2="620" y1={zero} y2={zero} className="fc-baseline"/>
 {periods.map((p,i)=>metrics.map((m,j)=>{const v=amount(row.series[p]?.[m.id]),xx=119+i*174+j*57;return <g key={p+m.id}><rect x={xx} y={Math.min(zero,y(v))} width="39" height={Math.max(1,Math.abs(zero-y(v)))} rx="5" fill={m.color}><title>{p} {m.name}：{money(row.series[p][m.id].value,'1')} 元</title></rect><text x={xx+19} y={v>=0?y(v)-10:y(v)+21} textAnchor="middle" className="fc-value">{money(row.series[p][m.id].value)}</text>{j===0&&<text x={xx+48} y="306" textAnchor="middle" className="fc-axis">{p.replace('FY','')}</text>}</g>;}))}
 </svg></div><div className="fc-legend">{metrics.map(m=><span key={m.id}><i style={{background:m.color}}/>{m.name}</span>)}</div></figure>;
}
function SampleScatter({rows,selected,onSelect}:{rows:Company[];selected:string;onSelect:(id:string)=>void}) {
 const raw=rows.map(r=>({id:r.company_id,name:r.name,x:amount(r.series['2025FY'].net_profit),y:amount(r.series['2025FY'].operating_cash_flow)}));
 const xs=raw.map(p=>symlog(p.x)),ys=raw.map(p=>symlog(p.y));
 const xmin=Math.min(0,...xs)-.45,xmax=Math.max(0,...xs)+.45,ymin=Math.min(0,...ys)-.45,ymax=Math.max(0,...ys)+.45;
 const x=(v:number)=>90+(symlog(v)-xmin)/(xmax-xmin)*740,y=(v:number)=>440-(symlog(v)-ymin)/(ymax-ymin)*370;
 const points=raw.map(p=>({...p,x:x(p.x),y:y(p.y)}));
 const labels=scatterLabels(points,[selected,'000100','000725','601138','002351','002055']);
 const ticks=[-1000,-100,-10,0,10,100,1000];
 return <figure className="fc-chart fc-scatter"><figcaption><b>c</b><div><h3>行业样本位置 · 2025</h3><p>{rows.length} 家纳入 · 对称对数坐标保留负值和零</p></div></figcaption><div className="fc-chart-scroll" tabIndex={0} role="region" aria-label="公司散点图，可横向滚动"><svg viewBox="0 0 900 515" role="img" aria-label="2025年归母净利润和经营现金流样本位置；点击样本切换公司">
 {ticks.filter(v=>symlog(v)>=xmin&&symlog(v)<=xmax).map(v=><g key={'x'+v}><line x1={x(v)} x2={x(v)} y1="70" y2="440" className={v===0?'fc-baseline':'fc-gridline'}/><text x={x(v)} y="466" textAnchor="middle" className="fc-axis">{v}</text></g>)}
 {ticks.filter(v=>symlog(v)>=ymin&&symlog(v)<=ymax).map(v=><g key={'y'+v}><line x1="90" x2="830" y1={y(v)} y2={y(v)} className={v===0?'fc-baseline':'fc-gridline'}/><text x="77" y={y(v)+5} textAnchor="end" className="fc-axis">{v}</text></g>)}
 <text x="90" y="27" className="fc-axis-title">经营现金流 / 亿元</text><text x="830" y="503" textAnchor="end" className="fc-axis-title">归母净利润 / 亿元</text>
 {points.map(p=><circle key={p.id} data-company={p.id} className={`fc-sample ${p.id===selected?'active':''}`} cx={p.x} cy={p.y} r={p.id===selected?8:5.5} tabIndex={0} role="button" aria-label={`查看${p.name}财务对比`} onClick={()=>onSelect(p.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(p.id);}}}><title>{p.name}：利润 {money(rows.find(r=>r.company_id===p.id)!.series['2025FY'].net_profit.value)}；现金流 {money(rows.find(r=>r.company_id===p.id)!.series['2025FY'].operating_cash_flow.value)} 亿元</title></circle>)}
 {labels.map(l=><g key={l.id} className="fc-scatter-label" aria-hidden="true"><line x1={l.px} y1={l.py} x2={Math.max(l.x,Math.min(l.px,l.x+l.w))} y2={Math.max(l.y,Math.min(l.py,l.y+l.h))}/><rect x={l.x} y={l.y} width={l.w} height={l.h} rx="5"/><text x={l.x+l.w/2} y={l.y+20} textAnchor="middle">{l.name}</text></g>)}
 </svg></div><p className="fc-footnote">点的位置表示金额关系，不代表风险评级。点选样本可查看年度明细。</p></figure>;
}
export function FinancialComparison({companyId}:{companyId?:string}) {
 const [data,setData]=useState<Comparison|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0),[loading,setLoading]=useState(true);
 const [query,setQuery]=useState(''),[page,setPage]=useState(1),[selected,setSelected]=useState('000100');
 useEffect(()=>{let active=true;const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),15000);setLoading(true);setError('');setData(null);
 authFetch('/api/v1/financial-comparison',{signal:controller.signal}).then(async r=>{if(!r.ok)throw new Error(`接口返回 ${r.status}`);const body=await r.json();if(!Array.isArray(body.items)||!Array.isArray(body.excluded))throw new Error('数据格式异常');if(active)setData(body);}).catch(e=>{if(active)setError('财务对比暂不可用，请重试。');}).finally(()=>{clearTimeout(timeout);if(active)setLoading(false);});
 return ()=>{active=false;clearTimeout(timeout);controller.abort();};},[retry]);
 useEffect(()=>{if(!data)return;const ids=[...data.items,...data.excluded].map(r=>r.company_id);if(companyId&&ids.includes(companyId))setSelected(companyId);else setSelected(current=>ids.includes(current)?current:(data.items[0]?.company_id??''));},[companyId,data]);
 const companies=useMemo(()=>(data?[...data.items,...data.excluded]:[]).filter(r=>`${r.name} ${r.company_id}`.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>a.company_id.localeCompare(b.company_id)),[data,query]);
 const paging=pageRows(companies,page),row=data?.items.find(r=>r.company_id===selected),pending=data?.excluded.find(r=>r.company_id===selected);
 const limits=useMemo(()=>metrics.map(m=>{const vs=(data?.items??[]).flatMap(r=>['2024FY','2025FY'].map(p=>amount(r.series[p][m.id])));return {min:Math.min(0,...vs),max:Math.max(0,...vs)};}),[data]);
 function select(id:string){setSelected(id);const index=companies.findIndex(r=>r.company_id===id);if(index>=0)setPage(Math.floor(index/12)+1);}
 return <section className="financial-comparison" aria-label="跨公司财务对比"><header className="fc-heading"><div><span className="eyebrow">FINANCIAL COMPARISON</span><h2>跨公司财务对比</h2><p>真实年报 · 2023—2025 · 金额、增减与同比同屏核对</p></div>{data&&<span className="fc-coverage">{data.items.length} 家纳入 / {data.excluded.length} 家待核验</span>}</header>
 {error?<div role="alert" className="fc-state">{error}<button onClick={()=>setRetry(n=>n+1)}>重新加载</button></div>:loading?<div role="status" className="fc-state">正在校验年度数据与来源…</div>:!data?.items.length?<div className="fc-state">暂无可比较的完整数据。{data?.excluded.length?'部分公司仍待核验。':''}</div>:<>
 <div className="fc-table-heading"><h3><b>a</b> 年度对比 <small>单位：亿元</small></h3><input aria-label="筛选对比公司" placeholder="查找公司名称 / 代码" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/></div>
 <div className="fc-table-scroll" tabIndex={0} role="region" aria-label="年度财务对比表，可横向滚动"><table className="fc-table"><thead><tr><th scope="col">公司 / 代码</th>{metrics.map(m=><th scope="col" key={m.id}>{m.name}<span>2024 <i className="fc-key previous" style={{background:m.color}}/>　2025 <i className="fc-key" style={{background:m.color}}/>　增减额 / 同比</span></th>)}</tr></thead><tbody>{paging.rows.map(r=><tr key={r.company_id} className={r.company_id===selected?'selected':''}><th scope="row"><button onClick={()=>select(r.company_id)} aria-pressed={r.company_id===selected}>{r.name}<small>{r.company_id}</small></button></th>{'series' in r?metrics.map((m,j)=>{const c=r as Company;const diff=c.changes[m.id];return <td key={m.id}><div className="fc-metric-cell"><PairBars previous={amount(c.series['2024FY'][m.id])} current={amount(c.series['2025FY'][m.id])} min={limits[j].min} max={limits[j].max} color={m.color}/><div className="fc-amounts"><span>{money(c.series['2024FY'][m.id].value)}</span><strong>{money(c.series['2025FY'][m.id].value)}</strong></div><div className="fc-change"><strong>{!diff.difference.startsWith('-')?'+':''}{money(diff.difference)}</strong><small>{diff.yoy===null?'基期 ≤ 0':`${Number(diff.yoy)>0?'+':''}${money(diff.yoy,'1')}%`}</small></div></div></td>;}):<td colSpan={2}><span className="fc-pending">待核验</span> <span className="fc-muted">{(r as Excluded).reason}</span></td>}</tr>)}</tbody></table>{!paging.total&&<p className="fc-state">没有匹配的公司，请调整关键词。</p>}</div>
 <ComparisonPager {...paging} label="公司" onChange={setPage}/>
 <div className="fc-analysis-heading"><div><h3>公司深度对照</h3><p>从年度数据定位行业样本，再回到来源核对。</p></div><select aria-label="图表对比公司" value={selected} onChange={e=>select(e.target.value)}><option value="" disabled>选择公司</option>{[...data.items,...data.excluded].sort((a,b)=>a.company_id.localeCompare(b.company_id)).map(c=><option key={c.company_id} value={c.company_id}>{c.name}{'reason' in c?' · 待核验':''}</option>)}</select></div>
 <div className="fc-charts">{row?<Trend row={row} periods={data.periods}/>:<div className="fc-state" role="status">{pending?`${pending.name} · 待核验：${pending.reason}`:'请选择一家公司查看三年数据。'}</div>}<SampleScatter rows={data.items} selected={selected} onSelect={select}/></div>
 {row&&<details className="fc-sources"><summary>{row.name} · 原始金额与来源（6 条）</summary><div>{data.periods.map(p=>metrics.map(m=>{const s=row.series[p][m.id];return <article key={p+m.id}><header><strong>{p} · {m.name}</strong><a href={`${s.source_url}#page=${s.page}`} target="_blank" rel="noreferrer">第 {s.page} 页 ↗</a></header><p>{money(s.value,'1')} 元</p><small>{s.extraction_status==='human_verified'?'人工核验':'来源校验（自动）'}</small><blockquote>{s.excerpt}</blockquote></article>;}))}</div></details>}
 {data.excluded.length>0&&<details className="fc-quarantine"><summary>{data.excluded.length} 家待核验 · 暂不参与图表</summary>{data.excluded.map(c=><p key={c.company_id}><strong>{c.name} {c.company_id}</strong>　{c.reason}</p>)}</details>}
 <p className="fc-footnote">{data.verification} {data.scope_note} 年度同比仅在上年金额大于零时计算；增减额＝2025－2024。图中金额四舍五入至 0.01 亿元，原始金额保留至分。</p>
 </>}
 </section>;
}
