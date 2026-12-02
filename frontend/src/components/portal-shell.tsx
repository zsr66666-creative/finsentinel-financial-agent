'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ProfileLink } from '@/components/demo-session';
import { useResearchCatalog } from '@/components/research-catalog';
import { PortalIcon } from '@/components/portal-icon';
import { ThemeControl } from '@/components/theme-provider';
import { catalogCompanies, chooseCompany, filterCompanies } from '@/lib/portal.mjs';
const groups=[
 {label:'研究工作台',items:[['/','home','研究首页'],['/companies','companies','公司研究'],['/reports','reports','报告库']]},
 {label:'常规',items:[['/evidence','search','原文检索'],['/compare','compare','证据比较'],['/workbench','dashboard','审计总览'],['/workbench/alerts','alerts','风险告警']]},
 {label:'数据质量',items:[['/workbench/data','data','数据覆盖'],['/workbench/review','review','待复核项目'],['/workbench/evals','evals','评测与版本']]},
 {label:'个人',items:[['/my-research','reports','我的研究'],['/settings','settings','账户设置']]},
];
function SidebarContent({close,collapsed=false}:{close?:()=>void;collapsed?:boolean}){
 const pathname=usePathname();return <>
  <Link className="portal-new" href="/evidence" onClick={close} aria-label="开始研究" title={collapsed?'开始研究':undefined}><span aria-hidden="true">＋</span>{!collapsed&&' 开始研究'}</Link>
  <nav aria-label="功能导航">{groups.map(g=><div className="portal-nav-group" key={g.label}><div className="nav-caption">{g.label}</div>{g.items.map(([href,icon,label])=>{const active=pathname===href||(href==='/companies'&&pathname.startsWith('/companies/'));return <Link key={href} href={href} onClick={close} title={collapsed?label:undefined} aria-label={label} className={`nav-item ${active?'active':''}`} aria-current={active?'page':undefined}><PortalIcon name={icon}/><span>{label}</span></Link>;})}</div>)}</nav>
  <div className="sidebar-bottom"><ProfileLink compact={collapsed}/></div>
 </>;
}
export function PortalShell({children,title}:{children:React.ReactNode;title:string}){
 const pathname=usePathname();const router=useRouter();const dialog=useRef<HTMLDialogElement>(null);const menu=useRef<HTMLButtonElement>(null);
 const {items,loading,error}=useResearchCatalog();const companies=catalogCompanies(items);
 const [collapsed,setCollapsed]=useState(false);const [mobile,setMobile]=useState(false);
 const [query,setQuery]=useState('');const [open,setOpen]=useState(false);
 const matches=query.trim()?filterCompanies(companies,'all',query).slice(0,6):[];
 useEffect(()=>{dialog.current?.close();setOpen(false);setQuery('');},[pathname]);
 useEffect(()=>{
  try{setCollapsed(localStorage.getItem('finsentinel-sidebar-collapsed')==='true');}catch{}
  const media=window.matchMedia('(max-width:760px)');
  const sync=()=>{setMobile(media.matches);if(!media.matches)dialog.current?.close();};
  sync();media.addEventListener('change',sync);return()=>media.removeEventListener('change',sync);
 },[]);
 function toggleNavigation(){
  if(mobile){dialog.current?.showModal();return;}
  const next=!collapsed;setCollapsed(next);
  try{localStorage.setItem('finsentinel-sidebar-collapsed',String(next));}catch{}
 }
 function close(){dialog.current?.close();}
 return <div className={`shell portal-shell${collapsed?' portal-sidebar-collapsed':''}`}>
  <a className="portal-skip" href="#portal-main">跳到主要内容</a>
  <header className="topbar portal-topbar">
    <div className="portal-topbar-brand"><button type="button" className="portal-menu-button" ref={menu} aria-label={mobile?'打开导航':collapsed?'展开侧边栏':'收起侧边栏'} aria-controls={mobile?'portal-mobile-navigation':'portal-desktop-navigation'} aria-expanded={mobile?undefined:!collapsed} onClick={toggleNavigation}><PortalIcon name="menu"/></button><Link href="/" className="brand portal-brand"><span className="portal-brand-mark">f<span>.</span></span><span>FinSentinel<small>金融证据研究</small></span></Link></div>
    <form className="portal-global-search" role="search" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}} onSubmit={e=>{e.preventDefault();if(!query.trim())return;const company=chooseCompany(companies,query);setOpen(false);router.push(company?`/companies/${encodeURIComponent(company.company_code)}`:`/companies?q=${encodeURIComponent(query.trim())}`);}}>
      <PortalIcon name="search"/><input type="search" aria-label="搜索已索引公司名称或代码" placeholder={loading?'正在加载研究范围…':'搜索公司名称或股票代码'} value={query} onFocus={()=>setOpen(true)} onKeyDown={e=>{if(e.key==='Escape')setOpen(false);}} onChange={e=>{setQuery(e.target.value);setOpen(true);}}/>
      <button type="submit" aria-label="搜索公司" aria-busy={loading} disabled={loading||!!error||!query.trim()}>搜索</button>
      {open&&query.trim()&&<div className="portal-search-results">{loading?<p role="status">正在加载目录…</p>:error?<p role="status">目录暂不可用，请在研究首页重试。</p>:matches.length?<><small>实际已索引公司</small>{matches.map(c=><Link key={c.company_code} href={`/companies/${c.company_code}`} onClick={()=>setOpen(false)}><span>{c.company_name}</span><small>{c.company_code} · {c.industry}</small></Link>)}</>:<p role="status">没有匹配的已索引公司。</p>}</div>}
    </form>
    <div className="portal-topbar-right"><span className={`portal-catalog-status ${error?'error':''}`}><i/>{loading?'目录加载中':error?'目录未连接':'研究目录已连接'}</span><Link className="portal-icon-button" href="/my-research" aria-label="我的研究"><PortalIcon name="reports" size={18}/></Link><div className="portal-theme-button" title="外观"><PortalIcon name="palette" size={18}/><ThemeControl/></div><ProfileLink compact/></div>
  </header>
  <aside id="portal-desktop-navigation" className="sidebar portal-sidebar" aria-label="侧边栏"><SidebarContent collapsed={collapsed}/></aside>
  <dialog id="portal-mobile-navigation" className="portal-nav-dialog" ref={dialog} aria-label="功能导航菜单" onClick={e=>{if(e.target===e.currentTarget)close();}} onClose={()=>menu.current?.focus()}><div className="portal-dialog-brand"><Link href="/" className="brand portal-brand" onClick={close}><span className="portal-brand-mark">f<span>.</span></span><span>FinSentinel<small>金融证据研究</small></span></Link><button type="button" className="portal-menu-close" aria-label="关闭导航" onClick={close}><PortalIcon name="close"/></button></div><SidebarContent close={close}/></dialog>
  <main className="main portal-main" id="portal-main" tabIndex={-1} aria-label={title}>{children}</main>
 </div>;
}
