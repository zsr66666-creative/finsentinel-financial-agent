'use client';
import { FavoriteButton } from '@/components/personal-research';
import { authFetch } from '@/lib/accounts.mjs';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PortalShell } from '@/components/portal-shell';
import { VerifiedFinancials } from '@/components/verified-financials';
import { EvidenceSearch } from '@/components/evidence-search';
import { normalizeCollection } from '@/lib/domain.mjs';
import { FinancialMetricSources } from '@/components/financial-metric-sources';
import { FinancialComparison } from '@/components/financial-comparison';
import { FinancialAnalysisPanel } from '@/components/financial-analysis-panel';
type Row = Record<string, any>;
type Analysis = ReturnType<typeof import('@/lib/domain.mjs').normalizeFinancialAnalysis>;
export function CompanyResearch({ companyId, initialCompany = null, initialAnalysis = null, initialAnalysisError = '' }: { companyId: string; initialCompany?: Row | null; initialAnalysis?: Analysis | null; initialAnalysisError?: string }) {
  const [company, setCompany] = useState<Row | null>(initialCompany);
  const [metrics, setMetrics] = useState<Row[]>([]);
  const [period, setPeriod] = useState('all');
  const [loading, setLoading] = useState(!initialCompany);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let active = true;
    setLoading(!initialCompany); setError(''); setWarning(''); setCompany(initialCompany); setMetrics([]); setPeriod('all');
    async function get(path: string, optional = false) {
      const response = await authFetch(`${path}`, { signal: controller.signal });
      if (optional && response.status === 404) return { items: [] };
      if (!response.ok) throw new Error(response.status === 404 ? '未找到该公司，请从研究库重新选择。' : `数据服务返回 ${response.status}`);
      return response.json();
    }
    async function load() {
      try {
        const item = initialCompany ?? await get(`/api/v1/companies/${encodeURIComponent(companyId)}`);
        if (!active) return;
        if (!item || item.id !== companyId) throw new Error('公司数据标识不匹配。');
        setCompany(item);
        if (item.data_mode === 'real_pdf_candidates') return;
        try {
          const result = await get(`/api/v1/companies/${encodeURIComponent(companyId)}/metrics`, true);
          if (active) setMetrics(normalizeCollection(result));
        } catch { if (active) setWarning('财务指标加载失败'); }
      } catch (e) { if (active) setError(e instanceof Error && e.name === 'AbortError' ? '请求超时，请重试。' : e instanceof Error ? e.message : '加载失败'); }
      finally { clearTimeout(timer); if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [companyId, retry, initialCompany]);
  const periods = Array.from(new Set(metrics.map(row => String(row.period ?? '')).filter(Boolean))).sort().reverse();
  const shownMetrics = metrics.filter(row => period === 'all' || row.period === period);
  const indexedOnly = company?.data_mode === 'real_pdf_candidates';
  const demo = company && !['real', 'real_corpus', 'reviewed_real_pdf', 'real_pdf_candidates'].includes(company.data_mode);
  return <PortalShell title={company?.name ?? "公司研究"}><div className="content portal-content company-research">
    <header className="company-workspace-header"><div><span className="portal-kicker">COMPANY WORKSPACE</span><h1>{company?.name ?? '公司研究'}</h1><p><span className="company-code">{companyId}</span><span>{company?.industry ?? company?.sector ?? '行业待标注'}</span></p></div><div className="company-header-actions"><FavoriteButton kind="company" companyCode={companyId}/><Link className="portal-icon-button" href="/companies" aria-label="返回公司库"><span aria-hidden="true">←</span></Link></div></header>
    {loading && <p className="company-load-state" role="status">正在加载公司数据…</p>}
    {error && <div className="notice error" role="alert">{error}<button onClick={() => setRetry(v => v + 1)}>重新加载</button></div>}
    {company && <><nav className="company-section-nav" aria-label="公司研究分区"><a href="#company-overview">财务概览</a><a href="#company-reports">年度报告</a><a href="#company-metrics">指标与来源</a><a href="#company-evidence">候选证据</a></nav><FinancialComparison companyId={companyId} companyOnly/>
    <div className={`mode-banner ${demo ? 'synthetic-banner' : ''}`}><strong>{demo ? '演示 / 未验证真实来源' : '真实公开材料'}</strong><span>数据模式：{company.data_mode ?? '未标注'}。接入 API 不代表财务数据已经真实来源复核。</span></div>
    {warning && <div className="notice error" role="alert">{warning}<button onClick={() => setRetry(v => v + 1)}>重试</button></div>}
    {['002555', '002230'].includes(companyId) && <VerifiedFinancials key={companyId} companyCode={companyId} />}
    <FinancialAnalysisPanel key={companyId} companyId={companyId} inputs={metrics} initialAnalysis={initialAnalysis} initialError={initialAnalysisError} />
    {indexedOnly ? <><div id="company-metrics"/><p className="review-callout">上方财务核对与下方候选原文检索分别展示。检索仅覆盖实际已索引页，尚未建立人工复核的风险结论，不以缺失值代替零。</p><div id="company-evidence"><EvidenceSearch key={companyId} companyCode={companyId} /></div></> : <>
    <section className="panel comparison-card"><div className="panel-heading"><div><h2>研究范围</h2><p>各报告期分别展示，币种和单位以原记录为准。</p></div><label>报告期 <select aria-label="公司报告期" value={period} onChange={e => setPeriod(e.target.value)}><option value="all">全部报告期</option>{periods.map(p => <option key={p}>{p}</option>)}</select></label></div><p>市场：{company.market ?? company.exchange ?? '未标注'} · 行业：{company.industry ?? company.sector ?? '未标注'}</p></section>
    <div id="company-metrics"><FinancialMetricSources key={companyId} rows={shownMetrics} loading={loading} /></div>
    <div id="company-evidence"><EvidenceSearch key={companyId} companyCode={companyId} /></div>

    </>}
    </>}
  </div></PortalShell>;
}
