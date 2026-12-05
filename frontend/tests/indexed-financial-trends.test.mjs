import test from 'node:test';
import assert from 'node:assert/strict';
import {indexedFinancialTrend} from '../src/lib/financial-trends.mjs';
const value=(v,status='source_verified',unit='CNY')=>({value:v,extraction_status:status,unit});
test('relative trends bind a positive verified base and retain original monetary strings',()=>{
 const series={a:{profit:value('100000000.25')},b:{profit:value('200000000.50')},c:{profit:value('0')}};
 const trend=indexedFinancialTrend(series,['a','b','c'],'profit');
 assert.deepEqual(trend.points.map(p=>p.value),[100,200,0]);
 assert.equal(trend.points[1].raw,'200000000.50');assert.equal(trend.min,0);
});
test('relative trends reject zero, negative, wrong-unit or unverified base amounts',()=>{
 for(const base of [value('0'),value('-1'),value('1','candidate'),value('1','source_verified','USD')])assert.equal(indexedFinancialTrend({a:{p:base},b:{p:value('2')}},['a','b'],'p'),null);
 assert.equal(indexedFinancialTrend({},[],'p'),null);
});
test('relative trends preserve missing gaps and negative subsequent amounts',()=>{
 const trend=indexedFinancialTrend({a:{p:value('100')},b:{p:value('999','candidate')},c:{p:value('-25')}},['a','b','c'],'p');
 assert.deepEqual(trend.points.map(p=>p.value),[100,null,-25]);assert.equal(trend.points[1].raw,null);assert.ok(trend.min<=-25);assert.ok(trend.max>=100);
});
