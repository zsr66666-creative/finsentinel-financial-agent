export function reportYear(period: unknown): string;
export function reportTone(period: unknown): string;
export function filterReports<T extends {period:string}>(rows:T[],year?:string):T[];
