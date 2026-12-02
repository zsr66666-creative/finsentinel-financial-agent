'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ReaderLink } from '@/components/reader-link';
import { FavoriteButton } from '@/components/personal-research';

export type Candidate = {
  chunk_id: string;
  provenance: { text?: string; page?: number; company_code?: string; period?: string; statement_scope?: string; document_sha256?: string; source_status?: string; source_url?: string };
  bm25_rank: number | null;
  vector_rank: number | null;
};

function statementLabel(value?: string) {
  return value === 'parent' ? '母公司报表' : value === 'consolidated' ? '合并报表' : value || '口径未标注';
}

function CandidateDetail({ item, index }: { item: Candidate; index: number }) {
  const source = item.provenance;
  return <article className="evidence-detail">
    <header><span className="evidence-detail-number">候选 {String(index + 1).padStart(2, '0')}</span><h3>PDF 物理页 {source.page ?? '未提供'}</h3></header>
    <dl className="evidence-detail-meta">
      <div><dt>公司 / 报告期</dt><dd>{source.company_code} · {source.period}</dd></div>
      <div><dt>报表口径</dt><dd>{statementLabel(source.statement_scope)}</dd></div>
    </dl>
    <div className="evidence-ranks"><span>关键词排序 <strong>#{item.bm25_rank ?? '—'}</strong></span><span>语义排序 <strong>#{item.vector_rank ?? '—'}</strong></span></div>
    <h4>原文摘录</h4>
    <div className="evidence-original-text" tabIndex={0} role="region" aria-label={`候选 ${index + 1} 原文`}>{source.text || '该片段未提供原文'}</div>
    <div className="evidence-source-actions"><ReaderLink locator={{ chunk_id: item.chunk_id, document_sha256: source.document_sha256 }} /><FavoriteButton kind="evidence" companyCode={source.company_code!} period={source.period} chunkId={item.chunk_id} /></div>
    <details className="evidence-source-info"><summary>来源标识与校验信息</summary><code>{item.chunk_id}</code><p>PDF SHA-256：{source.document_sha256 ?? '未提供'}</p><p>来源状态：{source.source_status ?? '未标注'}</p><p>来源：{source.source_url?.startsWith('https://static.cninfo.com.cn/') ? <a href={source.source_url} target="_blank" rel="noopener noreferrer">官方 PDF ↗</a> : '本地 PDF，请结合哈希与物理页码核对'}</p></details>
  </article>;
}

// The parent keys this component by result identity: a fresh search clears all selections.
export function EvidenceResults({ items }: { items: Candidate[] }) {
  const [active, setActive] = useState(items[0]?.chunk_id ?? '');
  const [selected, setSelected] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const detailId = useId();
  const compareTitle = useRef<HTMLHeadingElement>(null);
  const compareButton = useRef<HTMLButtonElement>(null);
  const current = items.find(item => item.chunk_id === active) ?? items[0];
  useEffect(() => { if (comparing) compareTitle.current?.focus(); }, [comparing]);
  if (!current) return <p className="portal-state" role="status">当前范围未返回候选片段，请核对公司、报告期与入库覆盖范围。</p>;
  function toggle(id: string) {
    setSelected(previous => previous.includes(id) ? previous.filter(value => value !== id) : previous.length < 2 ? [...previous, id] : previous);
    setComparing(false);
  }
  return <div className="evidence-results">
    <div className="evidence-results-heading"><div><h3>候选结果 <small>{items.length} 条</small></h3><p>选中原文查看详情，勾选两条并排核对。</p></div>
      {comparing ? <button type="button" className="secondary-button" onClick={() => { setComparing(false); requestAnimationFrame(() => compareButton.current?.focus()); }}>返回原文浏览</button> : <button type="button" ref={compareButton} className="secondary-button" disabled={selected.length !== 2} onClick={() => setComparing(true)}>并排对比（{selected.length}/2）</button>}
    </div>
    <div className="evidence-workspace-layout">
      <aside className="evidence-candidate-directory" aria-label="候选证据目录"><div className="evidence-directory-caption">候选目录 <small>最多选择 2 条对比</small></div>
        <ol>{items.map((item, index) => <li key={item.chunk_id} className={active === item.chunk_id ? 'active' : ''}>
          <input type="checkbox" aria-label={`选择候选 ${index + 1} 进行对比`} checked={selected.includes(item.chunk_id)} disabled={selected.length >= 2 && !selected.includes(item.chunk_id)} onChange={() => toggle(item.chunk_id)} />
          <button type="button" aria-pressed={!comparing && active === item.chunk_id} aria-controls={detailId} onClick={() => { setActive(item.chunk_id); setComparing(false); }}><span className="evidence-candidate-index">{String(index + 1).padStart(2, '0')} · PDF 物理页 {item.provenance.page ?? '未提供'}</span><strong>{item.provenance.text || '该片段未提供原文'}</strong><small>{item.provenance.period} · {statementLabel(item.provenance.statement_scope)}</small></button>
        </li>)}</ol>
      </aside>
      <div id={detailId} className="evidence-content-pane">
        {comparing ? <><h3 className="evidence-comparison-title" tabIndex={-1} ref={compareTitle}>原文并排对比</h3><div className="evidence-comparison-grid">{selected.map(id => { const index = items.findIndex(item => item.chunk_id === id); return <CandidateDetail key={id} item={items[index]} index={index} />; })}</div></> : <CandidateDetail key={current.chunk_id} item={current} index={items.indexOf(current)} />}
      </div>
    </div>
    <p className="evidence-result-note">候选排名不是置信度；金额、单位与报表口径仍需核对。未命中不代表财报未披露。</p>
  </div>;
}
