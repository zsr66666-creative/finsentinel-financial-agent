'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { formatFinancialNumber } from '@/lib/verified-financials.mjs';
import { reportPdf } from '@/lib/financial-analysis-presentation.mjs';
import { metricCollections } from '@/lib/metric-collections.mjs';

type Row = Record<string, any>;

const labels: Record<string, string> = {
  net_profit: '归母净利润',
  operating_cash_flow: '经营活动现金流量净额',
  revenue: '营业收入',
};

export function metricLabel(value: string) {
  return labels[value] ?? value ?? '财务指标';
}

function displayValue(row: Row) {
  const value = formatFinancialNumber(row.value);
  return value === '—' ? value : `${value} ${row.unit === 'CNY' ? '元' : row.unit ?? ''}`.trim();
}

export function FinancialMetricSources({ rows, loading }: { rows: Row[]; loading: boolean }) {
  const [selected, setSelected] = useState<Row | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const title = useId();
  const detailId = useId();
  const [period, setPeriod] = useState('');
  const [metric, setMetric] = useState('all');
  const metricKeys = Array.from(new Set(rows.map(row => row.metric ?? row.name ?? 'unknown')));
  const activeMetric = metricKeys.includes(metric) ? metric : 'all';
  const groups = metricCollections(rows, activeMetric);
  const current = groups.find(group => group.period === period) ?? groups[0];
  const href = selected && reportPdf(selected.source_url, selected.source_page);
  useEffect(() => {
    if (selected && !rows.includes(selected)) dialog.current?.close();
  }, [rows, selected]);

  return <section className="panel comparison-card metric-collection" aria-busy={loading}>
    <div className="panel-heading"><div><h2>财务数据合集</h2><p>{groups.length} 个报告期 · {rows.length} 条指标记录，按报告期查看数据与来源。</p></div>
      <label className="metric-filter">筛选指标<select aria-label="筛选财务指标" value={activeMetric} onChange={event => { setMetric(event.target.value); setPeriod(''); }}><option value="all">全部指标</option>{metricKeys.map(key => <option key={key} value={key}>{metricLabel(key === 'unknown' ? '财务指标' : key)}</option>)}</select></label>
    </div>
    {loading ? <p className="portal-state" role="status">正在加载财务数据合集…</p> : current ? <div className="metric-collection-layout">
    <div className="metric-collection-detail" id={detailId}>
      <header><h3>{current.period}</h3><span className="metric-collection-position">当前选集 {groups.indexOf(current) + 1} / {groups.length}</span></header>
      <div className="financial-source-cards">
      {current.rows.map((row, index) => <article key={`${row.id ?? 'metric'}-${index}`}>
        <span>{row.period ?? '报告期未标注'}</span>
        <h3>{metricLabel(row.metric ?? row.name)}</h3>
        <strong>{displayValue(row)}</strong>
        <small>{row.statement_scope === 'consolidated' ? '合并报表' : row.statement_scope === 'parent' ? '母公司报表' : row.statement_scope ?? '口径未标注'} · {row.currency ?? (row.unit === 'CNY' ? '人民币' : '币种未标注')}</small>
        <button type="button" className="secondary-button" aria-haspopup="dialog" onClick={event => {
          opener.current = event.currentTarget;
          setSelected(row);
          dialog.current?.showModal();
        }}>查看证据 →</button>
      </article>)}
      </div>
      <p className="metric-collection-note">数值保留原记录精度。通过“查看证据”核对报表口径、物理页码与原文摘录。</p>
    </div>
    <aside className="metric-collection-directory" aria-label="财务报告期合集">
      <header><h3>报告期选集</h3><span>{groups.length} 期</span></header>
      <div className="metric-period-list">{groups.map((group, index) => <button key={group.period} type="button" aria-pressed={group.period === current.period} aria-controls={detailId} onClick={() => setPeriod(group.period)}><span className="metric-period-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><strong>{group.period}</strong><small>{group.rows.length} 条指标</small></button>)}</div>
    </aside>
    </div> : null}
    {!loading && !rows.length && <p className="empty">该报告期暂无财务指标。</p>}
    <dialog ref={dialog} className="financial-source-drawer" aria-labelledby={title}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.current?.close();
      }}
      onClose={() => { setSelected(null); opener.current?.focus(); }}>
      <header><h2 id={title}>指标证据</h2><button autoFocus type="button" className="secondary-button" onClick={() => dialog.current?.close()}>关闭</button></header>
      {selected && <div className="financial-drawer-body">
        <h3>{metricLabel(selected.metric ?? selected.name)}</h3>
        <strong>{displayValue(selected)}</strong>
        <dl>
          <div><dt>报告期</dt><dd>{selected.period ?? '未标注'}</dd></div>
          <div><dt>报表口径</dt><dd>{selected.statement_scope === 'consolidated' ? '合并报表' : selected.statement_scope === 'parent' ? '母公司报表' : selected.statement_scope ?? '未标注'}</dd></div>
          <div><dt>币种</dt><dd>{selected.currency ?? (selected.unit === 'CNY' ? '人民币' : '未标注')}</dd></div>
          <div><dt>PDF 物理页</dt><dd>{selected.source_page ?? '未提供'}</dd></div>
        </dl>
        {selected.excerpt && <blockquote>{selected.excerpt}</blockquote>}
        {href ? <a className="primary-button" href={href} target="_blank" rel="noreferrer">打开年报 PDF ↗</a> : <p>暂无 PDF 链接。</p>}
        {selected.document_sha256 && <details><summary>来源校验信息</summary><p>SHA-256 <code>{selected.document_sha256}</code></p></details>}
      </div>}
    </dialog>
  </section>;
}
