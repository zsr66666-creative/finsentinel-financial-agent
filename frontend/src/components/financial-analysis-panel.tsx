'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import katex from 'katex';
import { authFetch } from '@/lib/accounts.mjs';
import { normalizeFinancialAnalysis } from '@/lib/domain.mjs';
import { formulaExpression, formulaSubstitution, formatAnalysisValue, reportPdf } from '@/lib/financial-analysis-presentation.mjs';
import { metricLabel } from './financial-metric-sources';

type Row = Record<string, any>;

const periods = ['2024FY', '2025FY'];
const missingInputReason: Record<string, string> = {
  missing: '来源指标尚未导入',
  ambiguous: '存在多条来源记录，需先消除冲突',
  evidence_mismatch: 'PDF、页码或原文证据绑定不一致',
  not_source_verified: '指标尚未通过来源校验',
  source_validation_missing: '自动校验记录不完整',
  synthetic_demo_only: '当前只有演示数据',
  real_source_not_imported: '尚无已核验财务输入：年报来源已登记，结构化指标尚未导入',
  incomplete_source_record: '来源证据字段不完整',
};

function pointNumber(value: unknown) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function Chart({ chart, toPeriod }: { chart: Row; toPeriod: string }) {
  const percent = chart.unit === '%';
  const points = (chart.series ?? []).flatMap((series: Row) =>
    (series.points ?? [{ period: toPeriod, value: series.value }]).map((point: Row) => ({
      label: percent ? `${series.name} · ${point.period}` : point.period,
      value: pointNumber(point.value),
    }))) as { label: string; value: number | null }[];
  const max = Math.max(1, ...points.map(({ value }) => Math.abs(value ?? 0)));
  const signed = percent || points.some(({ value }) => value !== null && value < 0);
  return <section className="panel padded financial-analysis-chart">
    <h3>{chart.title}</h3>
    <p>{percent ? '同比变化（%）' : '经营现金流净额 / 归母净利润（倍）'}</p>
    <ul className="financial-analysis-bars">
      {points.map(({ label, value }, index) => {
        const width = Math.abs(value ?? 0) / max * (signed ? 50 : 100);
        const negative = value !== null && value < 0;
        return <li className="financial-analysis-row" key={index}>
          <span>{label}</span><strong>{formatAnalysisValue(value === null ? null : String(value), chart.unit)}</strong>
          <div className={'financial-analysis-track' + (signed ? ' signed' : '')} aria-hidden="true">
            <span className={negative ? 'negative' : ''} style={{ width: `${width}%`, left: `${signed ? 50 - (negative ? width : 0) : 0}%` }} />
          </div>
        </li>;
      })}
    </ul>
  </section>;
}

function Calculation({ name, metric, evidence, inputs }: { name: string; metric: Row; evidence: Row[]; inputs: Row[] }) {
  const expression = formulaExpression(name);
  if (!expression) return null;
  const label = name === 'net_profit_yoy' ? '归母净利润同比' : name === 'operating_cash_flow_yoy' ? '经营现金流净额同比' : '现金流利润比';
  const substitutions = formulaSubstitution(metric, inputs, evidence);
  let equation: React.ReactNode;
  try {
    equation = <div className="financial-equation" dangerouslySetInnerHTML={{ __html: katex.renderToString(expression, { displayMode: true }) }} />;
  } catch {
    equation = <div className="financial-equation" role="math"><code>{expression}</code></div>;
  }
  return <article className="financial-calculation">
    <header><h3>{label}</h3><strong>{formatAnalysisValue(metric.value, metric.unit)}</strong></header>
    {equation}
    <p>{name === 'net_profit_yoy' ? 'NP 表示归母净利润' : name === 'operating_cash_flow_yoy' ? 'OCF 表示经营活动现金流量净额' : '经营活动现金流量净额 ÷ 归母净利润'}</p>
    <details>
      <summary>查看代入数据</summary>
      {substitutions.length ? <dl>{substitutions.map((item, index) => <div key={`${item.period}-${index}`}>
        <dt>{item.period} · {item.label}</dt><dd>{item.value} · 第 {item.page ?? '—'} 页</dd>
      </div>)}</dl> : <p>输入金额与来源页码见年报来源。</p>}
    </details>
  </article>;
}

export function FinancialAnalysisPanel({ companyId, inputs }: { companyId: string; inputs: Row[] }) {
  const [fromPeriod, setFromPeriod] = useState('2024FY');
  const [toPeriod, setToPeriod] = useState('2025FY');
  const [result, setResult] = useState<ReturnType<typeof normalizeFinancialAnalysis> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [responseState, setResponseState] = useState('');
  const activeRequest = useRef<AbortController | null>(null);
  const resultAnchor = useRef<HTMLDivElement | null>(null);

  useEffect(() => () => activeRequest.current?.abort(), [companyId]);
  useEffect(() => {
    if (result) setResponseState(`分析结果已展示：${result.company_name ?? companyId} · ${result.from_period ?? fromPeriod} 至 ${result.to_period ?? toPeriod}`);
  }, [result, companyId, fromPeriod, toPeriod]);
  useEffect(() => {
    if (result || error) resultAnchor.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [result, error]);

  async function run(from: string, to: string) {
      if (loading) return;
      activeRequest.current?.abort();
      const controller = new AbortController();
      activeRequest.current = controller;
      let timedOut = false;
      const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 20000);
      flushSync(() => {
        setLoading(true);
        setError('');
        setResult(null);
        setResponseState('分析请求已提交，正在校验所选年度…');
      });
      try {
        const query = new URLSearchParams({ from_period: from, to_period: to });
        const response = await authFetch(`/api/v1/companies/${encodeURIComponent(companyId)}/financial-analysis?${query}`, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error(response.status === 401 ? '登录会话已失效，请重新登录后再计算。' : response.status === 422 ? '年度范围无效，请选择起始年度早于截止年度。' : response.status >= 500 ? `分析服务暂时不可用（${response.status}），请稍后重试。` : `财务分析接口返回 ${response.status}`);
        setResponseState(`HTTP ${response.status} 已返回，正在解析分析结果…`);
        let payload: unknown;
        try {
          payload = await response.json();
        } catch {
          throw new Error('JSON解析失败：接口返回内容不是有效分析数据。');
        }
        const data = normalizeFinancialAnalysis(payload);
        if (!controller.signal.aborted) {
          setResult(data);
          setResponseState('分析结果已解析，正在展示结论、指标和证据。');
        }
      } catch (failure) {
        if (timedOut) setError('请求超过 20 秒仍未完成，请检查网络或稍后重试。');
        else if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : '财务分析失败');
      } finally {
        clearTimeout(timer);
        if (activeRequest.current === controller) { activeRequest.current = null; setLoading(false); }
      }
  }

  return <section className="financial-analysis-panel" aria-busy={loading}>
    <div className="panel comparison-card">
      <div className="panel-heading"><div><h2>现金流与净利润背离分析</h2><p>当前覆盖 2024FY 与 2025FY。来源按 PDF 哈希、报表项目、年度列、单位、物理页码和原文自动交叉校验；这不代表人工复核。结果标记为“来源校验（自动）”。</p></div></div>
      <div className="financial-analysis-controls">
        <label>起始年度<select disabled={loading} value={fromPeriod} onChange={event => {
          setFromPeriod(event.target.value); setResult(null); setError(''); setResponseState('');
        }}>{periods.map(period => <option key={period}>{period}</option>)}</select></label>
        <label>截止年度<select disabled={loading} value={toPeriod} onChange={event => {
          setToPeriod(event.target.value); setResult(null); setError(''); setResponseState('');
        }}>{periods.map(period => <option key={period}>{period}</option>)}</select></label>
        <button type="button" className="primary-button" disabled={loading || fromPeriod >= toPeriod} onClick={() => {
          void run(fromPeriod, toPeriod);
        }}>{loading ? '计算中…' : '运行可审计分析'}</button>
        {responseState && <p className="portal-state analysis-inline-status" role="status" aria-live="polite">{responseState}</p>}
      </div>
      {error && <p className="portal-state error" role="alert">{error}</p>}
      {loading && <p className="portal-state" role="status">正在校验所选年度的财务输入与年报证据，请稍候…</p>}
      {!loading && !error && result && !result.charts.length && !Object.keys(result.metrics).length && !result.evidence.length && <p className="portal-state" role="status">响应中未包含可展示的计算指标或证据，请检查该公司所选年度的来源覆盖。</p>}
    </div>
    <div ref={resultAnchor}>
    {result && <>
      <section className={`panel padded financial-analysis-conclusion ${result.status === 'completed' ? 'verified' : 'review'}`}>
        <span>{result.from_period} – {result.to_period} · {result.status === 'completed' ? '分析结论' : '需人工复核'}</span>
        <h2>{result.classification}</h2>
        {result.status !== 'completed' && (result.missing_inputs.length ? <div className="financial-analysis-missing-inputs">
          <p>以下输入尚不能用于可审计计算：</p>
          <ul>{(result.missing_inputs as Row[]).map((item, index) => <li key={`${item.period}-${item.metric}-${index}`}>
            <strong>{item.period} · {metricLabel(item.metric)}</strong>
            <span>{missingInputReason[item.reason] ?? '需要检查来源和证据绑定'}</span>
          </li>)}</ul>
        </div> : <p>所选年度的数据或来源证据不完整，当前无法计算。请检查来源证据详情。</p>)}
      </section>
      {result.charts.length > 0 && <div className="financial-analysis-chart-grid">
        {result.charts.map((chart: Row) => <Chart chart={chart} toPeriod={result.to_period ?? ''} key={chart.id} />)}
      </div>}
      {Object.keys(result.metrics).length > 0 && <section className="panel padded">
        <h2>计算方法</h2><p>本期为 {result.to_period}，上期为上一年度。</p>
        <div className="financial-calculation-grid">
          {Object.entries(result.metrics).map(([name, metric]) => <Calculation key={name} name={name} metric={metric as Row} evidence={result.evidence} inputs={inputs} />)}
        </div>
      </section>}
      {result.evidence.length > 0 && <section className="panel padded">
        <h2>年报来源</h2>
        <ul className="financial-source-list">{result.evidence.map((item: Row) => {
          const href = reportPdf(item.source_url, item.page);
          return <li key={item.evidence_id}>
            <div><strong>{metricLabel(item.metric)}</strong><small>{item.period} · PDF 第 {item.page ?? '—'} 页</small><small>{item.verification_label ?? (item.extraction_status === 'source_verified' ? '来源校验（自动）' : '来源待核验')}</small></div>
            {href ? <a className="secondary-button" href={href} target="_blank" rel="noreferrer">打开年报 PDF ↗</a> : <small>暂无 PDF 链接</small>}
          </li>;
        })}</ul>
      </section>}
    </>}
    </div>
  </section>;
}
