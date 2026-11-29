import { headers } from 'next/headers';
import { CompanyResearch } from '@/components/company-research';
import { loadFinancialAnalysisPageData } from '@/lib/financial-analysis-page-data.mjs';
export default async function CompanyPage({ params, searchParams }: { params: Promise<{ companyId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { companyId } = await params;
  const query = await searchParams;
  const submitted = query.from_period !== undefined || query.to_period !== undefined;
  const pageData = submitted ? await loadFinancialAnalysisPageData({ companyId, searchParams: query, cookie: (await headers()).get('cookie') ?? '' }) : null;
  return <CompanyResearch companyId={companyId} initialCompany={pageData?.company ?? null} initialAnalysis={pageData?.analysis ?? null} initialAnalysisError={pageData?.analysisError ?? ''} />;
}
