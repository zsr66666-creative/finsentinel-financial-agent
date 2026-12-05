export type TrendSource={value:string;unit:string;extraction_status:string};
export function financialTrend(series:Record<string,Record<string,TrendSource>>,periods:string[],metric:string):{
 points:{period:string;raw:string|null;value:number|null}[];min:number;max:number;ticks:number[];
};
export function indexedFinancialTrend(series:Record<string,Record<string,TrendSource>>,periods:string[],metric:string):ReturnType<typeof financialTrend>|null;
