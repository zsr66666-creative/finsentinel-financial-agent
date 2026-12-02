export function money(value: unknown, divisor?: string, digits?: number): string;
export function pageRows<T>(rows: T[], page: number, size?: number): {rows:T[];page:number;pages:number;total:number};
export function symlog(value:number):number;
export function scatterLabels(points: {id:string;name:string;x:number;y:number}[], ids:string[]): {id:string;name:string;x:number;y:number;w:number;h:number;px:number;py:number}[];
