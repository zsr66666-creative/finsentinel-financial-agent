'use client';
import { FinancialComparison } from '@/components/financial-comparison';
import { PortalShell } from '@/components/portal-shell';
export default function FinancialComparisonPage(){
 return <PortalShell title="财务对比"><div className="content portal-content institutional-comparison-page"><FinancialComparison/></div></PortalShell>;
}
