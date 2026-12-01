import test from 'node:test';
import assert from 'node:assert/strict';
import * as pagination from '../src/lib/pagination.mjs';
const companies=Array.from({length:31},(_,i)=>({code:String(i)}));
test('company pagination returns 12/12/7 without duplicates or omissions',()=>{
 const pages=[1,2,3].map(page=>pagination.paginateCompanies(companies,page));
 assert.deepEqual(pages.map(p=>p.items.length),[12,12,7]);
 assert.deepEqual(pages.flatMap(p=>p.items),companies);
 assert.deepEqual(pages.map(p=>[p.start,p.end,p.totalPages]),[[1,12,3],[13,24,3],[25,31,3]]);
});
test('empty, single and stale page requests stay within real company bounds',()=>{
 assert.deepEqual(pagination.paginateCompanies([],4),{items:[],page:1,totalPages:1,start:0,end:0,total:0});
 for(const page of [0,-1,NaN,Infinity]) assert.equal(pagination.paginateCompanies(companies,page).page,1);
 assert.equal(pagination.paginateCompanies(companies,99).page,3);
 assert.equal(pagination.paginateCompanies(companies.slice(0,2),3).page,1);
 assert.deepEqual(pagination.paginateCompanies(companies.slice(0,12),1).items,companies.slice(0,12));
});
test('page navigation stays bounded for large catalogs and exposes endpoints',()=>{
 assert.deepEqual(pagination.companyPageNumbers(2,3),[1,2,3]);
 assert.deepEqual(pagination.companyPageNumbers(50,100),[1,'before',49,50,51,'after',100]);
 assert.deepEqual(pagination.companyPageNumbers(1,100),[1,2,'after',100]);
 assert.deepEqual(pagination.companyPageNumbers(100,100),[1,'before',99,100]);
});
