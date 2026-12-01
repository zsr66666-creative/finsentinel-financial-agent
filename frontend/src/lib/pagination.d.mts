export function paginateCompanies<T>(companies:T[],requestedPage?:number):{items:T[];page:number;totalPages:number;start:number;end:number;total:number};
export function companyPageNumbers(page:number,totalPages:number):(number|'before'|'after')[];
