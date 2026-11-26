import { formatFinancialNumber } from './verified-financials.mjs';

const metricNames = {
  net_profit: '归母净利润',
  operating_cash_flow: '经营活动现金流量净额',
};

const expressions = {
  net_profit_yoy: String.raw`\frac{NP_t-NP_{t-1}}{\lvert NP_{t-1}\rvert}\times100\%`,
  operating_cash_flow_yoy: String.raw`\frac{OCF_t-OCF_{t-1}}{\lvert OCF_{t-1}\rvert}\times100\%`,
  cash_profit_ratio: String.raw`\frac{OCF_t}{NP_t}`,
};

export function formatAnalysisValue(value, unit) {
  if (typeof value !== 'string' || !/^-?\d+(?:\.\d+)?$/.test(value)) return '—';
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  const formatted = number.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return unit === '%' ? `${number > 0 ? '+' : ''}${formatted}%` : `${formatted} 倍`;
}

export function formulaExpression(name) {
  return expressions[name] ?? '';
}

export function formulaSubstitution(metric, inputs, evidence) {
  return (metric.evidence_ids ?? []).flatMap((evidenceId, index) => {
    const proof = evidence.find(item => item.evidence_id === evidenceId);
    const input = inputs.find(item => item.id === metric.input_ids?.[index] &&
      item.period === proof?.period && item.metric === proof?.metric);
    if (!proof || !input) return [];
    const amount = formatFinancialNumber(String(input.value));
    if (amount === '—') return [];
    return [{
      period: proof.period,
      label: metricNames[proof.metric] ?? proof.metric,
      value: `${amount} ${input.unit === 'CNY' ? '元' : input.unit ?? ''}`.trim(),
      page: proof.page,
    }];
  });
}

export function reportPdf(source, page) {
  if (typeof source !== 'string') return null;
  try {
    const url = new URL(source);
    if (url.protocol !== 'https:' || url.hostname !== 'static.cninfo.com.cn' || url.username || url.password) return null;
    const number = Number(page);
    if (Number.isSafeInteger(number) && number > 0) url.hash = `page=${number}`;
    return url.href;
  } catch {
    return null;
  }
}
