export type FinancialAnalysisRow = Record<string, any>;

export function formatAnalysisValue(value: unknown, unit: unknown): string;
export function formulaExpression(name: string): string;
export function formulaSubstitution(
  metric: FinancialAnalysisRow,
  inputs: FinancialAnalysisRow[],
  evidence: FinancialAnalysisRow[],
): Array<{ period: string; label: string; value: string; page: number | null | undefined }>;
export function reportPdf(source: unknown, page: unknown): string | null;
