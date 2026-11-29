import { normalizeFinancialAnalysis } from './domain.mjs';

function errorForStatus(status) {
  if (status === 401) return '登录会话已失效，请重新登录后再计算。';
  if (status === 422) return '年度范围无效，请选择起始年度早于截止年度。';
  if (status >= 500) return `分析服务暂时不可用（${status}），请稍后重试。`;
  return `财务分析接口返回 ${status}`;
}

function requestedPeriod(value) {
  return typeof value === 'string' ? value : '';
}

export async function loadFinancialAnalysisPageData({
  companyId,
  searchParams = {},
  cookie = '',
  fetchImpl = fetch,
  apiBaseUrl = process.env.FINSENTINEL_INTERNAL_API_URL ?? 'http://127.0.0.1:8000',
}) {
  const headers = cookie ? { cookie } : {};
  const request = (path) => fetchImpl(`${apiBaseUrl}${path}`, {
    cache: 'no-store',
    headers,
    signal: AbortSignal.timeout(20000),
  });
  let company = null;
  let analysis = null;
  let analysisError = '';

  try {
    const response = await request(`/api/v1/companies/${encodeURIComponent(companyId)}`);
    if (response.ok) company = await response.json();
    else analysisError = errorForStatus(response.status);
  } catch {
    analysisError = '公司数据服务暂时不可用，请稍后重试。';
  }

  const fromPeriod = requestedPeriod(searchParams.from_period);
  const toPeriod = requestedPeriod(searchParams.to_period);
  if (!fromPeriod && !toPeriod) return { company, analysis, analysisError };
  if (!fromPeriod || !toPeriod || fromPeriod >= toPeriod) {
    return { company, analysis, analysisError: '年度范围无效，请选择起始年度早于截止年度。' };
  }

  try {
    const query = new URLSearchParams({ from_period: fromPeriod, to_period: toPeriod });
    const response = await request(`/api/v1/companies/${encodeURIComponent(companyId)}/financial-analysis?${query}`);
    if (!response.ok) {
      analysisError = errorForStatus(response.status);
    } else {
      analysis = normalizeFinancialAnalysis(await response.json());
      analysisError = '';
    }
  } catch {
    analysisError = '分析服务暂时不可用，请稍后重试。';
  }
  return { company, analysis, analysisError };
}
