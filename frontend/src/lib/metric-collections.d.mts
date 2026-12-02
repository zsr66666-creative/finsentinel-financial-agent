export function metricCollections<T extends Record<string, any>>(rows:T[], metric?:string):{period:string;rows:T[]}[];
