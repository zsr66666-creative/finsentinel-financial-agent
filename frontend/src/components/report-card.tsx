import Link from 'next/link';
import { ReaderLink } from '@/components/reader-link';
import { PortalIcon } from '@/components/portal-icon';
import { reportTone } from '@/lib/report-presentation.mjs';

export function ReportCard({report:r}:{report:Record<string,any>}) {
 return <article className="portal-report-row enterprise-report-card" data-tone={reportTone(r.period)}>
  <header className="report-card-heading">
   <span className="report-card-icon" aria-hidden="true"><PortalIcon name="reports" size={22}/></span>
   <div><h3><Link href={`/companies/${r.company_code}`}>{r.company_name}</Link></h3><p>{r.period} · 已索引报告</p></div>
   <span className="report-period-tag">{r.period}</span>
  </header>
  <div className="portal-report-body">
   <p className="report-card-meta">{r.company_code} <span>·</span> {r.industry}</p>
   <div className="report-card-coverage"><span className="report-coverage-label">索引覆盖</span>
    <div className="report-coverage-values"><span className="report-coverage-kind">{r.coverage_kind==='all_text_pages'?'文本页已索引':r.coverage_kind==='selected_pages'?'选页覆盖':'片段覆盖'}</span>
     <strong>{r.chunk_count}<small> 个片段</small></strong><span>{r.pages.length} 个物理页{r.total_pages?` / 全文 ${r.total_pages} 页`:''}</span>
    </div><p>人工复核状态未由目录提供</p>
   </div>
   <details className="report-card-source"><summary>查看覆盖页码与来源标识</summary>
    <p>物理页码：{r.pages.join('、')||'未提供'}</p><p>来源状态：{r.source_statuses.join(' / ')||'未提供'}</p>
    <p>PDF SHA-256：<code>{r.document_sha256}</code></p><p>来源校验不等于人工复核；全文可读与索引覆盖范围分开。</p>
   </details>
   <footer className="report-card-actions"><ReaderLink locator={{company_code:r.company_code,period:r.period,document_sha256:r.document_sha256,page:r.pages[0]??1}}/><Link className="report-company-link" href={`/companies/${r.company_code}`}>公司研究 →</Link></footer>
  </div>
 </article>;
}
