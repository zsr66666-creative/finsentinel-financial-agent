const COMPANY_PAGE_SIZE = 12;
export function paginateCompanies(companies, requestedPage=1) {
 const total=companies.length;
 const totalPages=Math.max(1,Math.ceil(total/COMPANY_PAGE_SIZE));
 const page=Math.min(totalPages,Math.max(1,Number.isFinite(requestedPage)?Math.trunc(requestedPage):1));
 const offset=(page-1)*COMPANY_PAGE_SIZE;
 return {items:companies.slice(offset,offset+COMPANY_PAGE_SIZE),page,totalPages,start:total?offset+1:0,end:Math.min(offset+COMPANY_PAGE_SIZE,total),total};
}
export function companyPageNumbers(page,totalPages) {
 const pages=[...new Set([1,page-1,page,page+1,totalPages].filter(n=>n>=1&&n<=totalPages))].sort((a,b)=>a-b);
 const result=[];
 for(const value of pages) {
  const previous=result[result.length-1];
  if(typeof previous==='number'&&value-previous===2)result.push(previous+1);
  else if(typeof previous==='number'&&value-previous>2)result.push(value<=page?'before':'after');
  result.push(value);
 }
 return result;
}
