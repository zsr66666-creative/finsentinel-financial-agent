'use client';
import { EvidenceResults, type Candidate } from '@/components/evidence-results';
import { useSession } from '@/components/demo-session';
import { queryPrefill, researchWrite } from '@/lib/research-library.mjs';
import { authFetch } from '@/lib/accounts.mjs';

import { useEffect, useMemo, useRef, useState } from 'react';
import { parseQueryPackage } from '@/lib/query-package.mjs';
import { selectScope, createRequestGate, coverageText, scopesForCompany, type EvidenceScope } from '@/lib/evidence-scopes.mjs';

import { useResearchCatalog } from '@/components/research-catalog';

type Query = { query: string; vector: number[]; model: string; company_code: string; period: string; top_k: number };
type SearchResult = { items: Candidate[]; retrieval_mode: string; warnings: string[]; duration_ms: number; encoding_ms?: number };

export function EvidenceSearch({ companyCode, initialPeriod, initialQuery }: { companyCode?: string; initialPeriod?: string; initialQuery?: string } = {}) {
  const {user}=useSession();
  const owner=useRef(user?.id); owner.current=user?.id;
  const [historyError,setHistoryError]=useState('');
  const historyAbort=useRef<AbortController|null>(null);
  const [query, setQuery] = useState<Query | null>(null);
  const [question, setQuestion] = useState(queryPrefill(initialQuery) || (companyCode && companyCode !== '002475' ? '期末应收账款在哪里披露？' : '立讯精密母公司期末应收账款是多少？'));
  const [submitted, setSubmitted] = useState('');
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const loadVersion = useRef(0);
  const gate = useRef(createRequestGate());
  const catalog = useResearchCatalog();
  const scopes = useMemo(() => scopesForCompany(catalog.items, companyCode).filter(s => !initialPeriod || s.period === initialPeriod), [catalog.items, companyCode, initialPeriod]);
  const [selected, setSelected] = useState('');
  const catalogBusy = catalog.loading;
  const catalogError = catalog.error;
  const scopeKey = (scope: EvidenceScope) => JSON.stringify([scope.company_code, scope.period]);
  const scope = scopes.find(item => scopeKey(item) === selected);
  useEffect(() => {
    gate.current.cancel(); ++loadVersion.current;
    setQuery(null); setResult(null); setBusy(false); setSubmitted(''); setError('');
    setSelected(previous => scopes.some(item => scopeKey(item) === previous) ? previous : scopes.length ? scopeKey(scopes.find(item => item.company_code === '002475' && item.period === '2026H1') ?? scopes[0]) : '');
  }, [scopes]);
  useEffect(() => { invalidate(); setHistoryError(''); historyAbort.current?.abort(); return () => { gate.current.cancel(); ++loadVersion.current; historyAbort.current?.abort(); }; }, [user?.id]);
  useEffect(()=>{if(initialQuery!==undefined){invalidate();setQuestion(queryPrefill(initialQuery));}},[initialQuery]);
  function invalidate() {
    gate.current.cancel(); ++loadVersion.current;
    setQuery(null); setResult(null); setError(''); setBusy(false); setSubmitted('');
  }
  function changeScope(next: EvidenceScope | null) {
    invalidate(); setSelected(next ? scopeKey(next) : '');
  }
  async function load(file?: File) {
    invalidate();
    const version = ++loadVersion.current;
    setQuery(null); setResult(null); setError('');
    if (!file) return;
    try {
      if (file.size > 100000) throw new Error('查询包超过 100 KB，请选择单个问题的导出文件。');
      const parsed = parseQueryPackage(await file.text());
      if (initialPeriod && parsed.period !== initialPeriod) throw new Error('查询包报告期与当前范围不一致。');
      if (companyCode && parsed.company_code !== companyCode) throw new Error('查询包公司与当前公司不一致，请回到证据比较页检索其他公司。');
      if (version === loadVersion.current) setQuery(parsed);
    } catch (e) { if (version === loadVersion.current) setError(e instanceof Error ? e.message : '无法读取查询包。'); }
  }
  async function search(online = false) {
    if (busy || (online ? !question.trim() || !scope || catalogBusy : !query)) return;
    ++loadVersion.current;
    const request = gate.current.begin();
    const ownerId=user?.id;setHistoryError('');historyAbort.current?.abort();
    setSubmitted(online ? `${scope!.company_name} · ${scope!.period}：${question.trim()}` : `${query!.company_code} · ${query!.period}：${query!.query}`);
    setBusy(true); setError(''); setResult(null);
    const controller = request.controller;
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const endpoint = online ? 'text' : 'vector';
      const payload = online ? { query: question.trim(), company_code: scope!.company_code, period: scope!.period, top_k: 5 } : query;
      const response = await authFetch(`/api/v1/evidence/search/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: controller.signal });
      if (!response.ok) throw new Error(response.status === 429 ? '编码服务繁忙，请稍后重试。' : response.status === 503 ? '编码或检索服务暂不可用，请稍后重试；未生成结论。' : `证据检索失败（${response.status}），请稍后重试。`);
      const body = await response.json();
      if (!Array.isArray(body.items) || !Array.isArray(body.warnings) || typeof body.retrieval_mode !== 'string' || typeof body.duration_ms !== 'number' || body.items.some((item: Candidate) => !item || typeof item.chunk_id !== 'string' || !item.provenance)) throw new Error('检索结果格式不完整。');
      if (body.items.some((item: Candidate) => item.provenance.company_code !== payload!.company_code || item.provenance.period !== payload!.period)) throw new Error('检索结果与请求的公司或报告期不一致，已停止展示。');
      if (gate.current.isCurrent(request) && owner.current===ownerId) { setResult(body); if(ownerId){const historyController=new AbortController();historyAbort.current=historyController;void researchWrite('/history',{kind:'search',query:payload!.query,company_code:payload!.company_code,period:payload!.period},'POST',historyController.signal).catch(e=>{if(gate.current.isCurrent(request)&&owner.current===ownerId)setHistoryError(`检索结果已展示；历史保存失败：${e.message}`);});} }
    } catch (e) { if (gate.current.isCurrent(request)) setError(e instanceof Error && e.name === 'AbortError' ? '检索超时，请重试。' : e instanceof Error ? e.message : '网络连接失败。'); }
    finally { clearTimeout(timer); if (gate.current.isCurrent(request)) setBusy(false); }
  }
  return <section className="panel comparison-card retrieval-card" aria-labelledby="retrieval-title">
    <div className="panel-heading"><div><h2 id="retrieval-title">原文证据工作台</h2><p>限定检索范围，浏览候选原文，选择两条并排核对。</p></div><span className="badge warning">候选片段 · 待核对</span></div>
    <div className="evidence-query-bar">
    <div className="evidence-scope-controls" aria-busy={catalogBusy}>
      <label htmlFor="evidence-company">公司<select aria-label="公司" id="evidence-company" value={scope?.company_code ?? ''} disabled={catalogBusy || !scopes.length} onChange={event => changeScope(selectScope(scopes, event.target.value, scope?.period ?? ''))}>
        {!scopes.length && <option value="">{catalogBusy ? '加载范围…' : '暂无可检索公司'}</option>}
        {Array.from(new Map(scopes.map(item => [item.company_code, item.company_name])).entries()).map(([code, name]) => <option key={code} value={code}>{name} · {code}</option>)}
      </select></label>
      <label htmlFor="evidence-period">报告期<select aria-label="报告期" id="evidence-period" value={scope?.period ?? ''} disabled={catalogBusy || !scope} onChange={event => changeScope(selectScope(scopes, scope!.company_code, event.target.value))}>
        {!scope && <option value="">暂无可检索报告期</option>}
        {scopes.filter(item => item.company_code === scope?.company_code).map(item => <option key={item.period} value={item.period}>{item.period}</option>)}
      </select></label>
    </div>
    {catalogError && <div className="error" role="alert">{catalogError} <button type="button" className="secondary-button" onClick={() => { invalidate(); catalog.refresh(); }}>重新加载范围</button></div>}
    {!catalogBusy && !catalogError && !scopes.length && <p role="status">当前还没有可检索的真实索引。采集完成的报告需建索引后才会出现在此处。</p>}
    <form className="evidence-question-form" onSubmit={event => { event.preventDefault(); void search(true); }}>
      <label htmlFor="evidence-question">研究问题</label>
      <textarea id="evidence-question" rows={2} maxLength={1000} value={question} onChange={event => { invalidate(); setQuestion(event.target.value); }} />
      <div className="form-footer"><span>{scope ? `${scope.company_name} · ${scope.period} · ${scope.chunk_count} 个已入库片段` : '请选择实际已入库范围'}</span><button className="primary-button" disabled={busy || catalogBusy || !scope || !question.trim()} type="submit">{busy ? '检索中…' : '在线检索证据 →'}</button></div>
    </form>
    </div>
    <div className="evidence-query-options">
    {scope && <details className="evidence-coverage-details"><summary>索引覆盖 · {scope.chunk_count} 个片段</summary><p className="evidence-coverage">{coverageText(scope)}</p></details>}
    <details className="retrieval-advanced"><summary>高级选项：导入本地查询包</summary>
    <label htmlFor="query-package">导入问题查询包（JSON）</label>
    <input id="query-package" type="file" accept=".json,application/json" onChange={e => { void load(e.target.files?.[0]); e.target.value = ''; }} />
    {query && <div className="review-callout"><strong>{query.query}</strong><p>{query.company_code} · {query.period} · BGE / 512 维</p></div>}
    <div className="form-footer"><span>仅检索已入库片段，不代表覆盖整份财报</span><button className="primary-button" disabled={!query || busy} onClick={() => void search()}>{busy ? '检索中…' : '检索候选证据 →'}</button></div>
    </details>
    </div>
    <div className="evidence-result-container" aria-busy={busy}>{busy && <p role="status" className="portal-state">正在检索候选原文，请稍候…</p>}{error && <p className="error" role="alert">{error}</p>}{result && <>
      {historyError&&<p className="error" role="status">{historyError}</p>}<p className="submitted-question">{submitted}</p>
      {result.warnings.length > 0 && <p className="evidence-search-warning" role="status">检索提示：{result.warnings.join(' / ')}</p>}
      <details className="evidence-search-performance"><summary>检索运行信息</summary><div className="result-meta">{typeof result.encoding_ms === 'number' && <span>查询编码 <strong>{result.encoding_ms.toFixed(1)} ms</strong></span>}<span>模式 <strong>{result.retrieval_mode}</strong></span><span>服务耗时 <strong>{result.duration_ms.toFixed(1)} ms</strong></span></div></details>
      <EvidenceResults key={loadVersion.current} items={result.items}/>
    </>}</div>
  </section>;
}
