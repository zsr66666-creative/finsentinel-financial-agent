'use client';

import { useId, useRef, useState } from 'react';
import { formatFinancialNumber } from '@/lib/verified-financials.mjs';
import { reportPdf } from '@/lib/financial-analysis-presentation.mjs';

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
  const href = selected && reportPdf(selected.source_url, selected.source_page);

  return <section className="panel comparison-card">
    <div className="panel-heading"><h2>财务指标与来源</h2><span>{rows.length} 条</span></div>
    <div className="financial-source-cards">
      {rows.map((row, index) => <article key={row.id ?? index}>
        <span>{row.period ?? '报告期未标注'}</span>
        <h3>{metricLabel(row.metric ?? row.name)}</h3>
        <strong>{displayValue(row)}</strong>
        <button type="button" className="secondary-button" aria-haspopup="dialog" onClick={event => {
          opener.current = event.currentTarget;
          setSelected(row);
          dialog.current?.showModal();
        }}>查看证据 →</button>
      </article>)}
    </div>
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
