import test from 'node:test';
import assert from 'node:assert/strict';
import { money, pageRows, symlog, scatterLabels } from '../src/lib/financial-comparison.mjs';
test('money preserves cents beyond Number precision and pages clamp',()=>{
 assert.equal(money('9007199254740993.03', '1', 2), '9,007,199,254,740,993.03');
 assert.equal(money('-199999999.99'), '-2.00');
 assert.equal(money('0'), '0.00');
 assert.equal(pageRows(Array.from({length:25},(_,i)=>i),99).rows.length,1);
 assert.equal(pageRows(Array.from({length:25},(_,i)=>i),1).rows.length,12);
 assert.equal(symlog(-10), -symlog(10));
});
test('scatter labels stay clear of all dots and each other',()=>{
 const points=Array.from({length:29},(_,i)=>({id:String(i),name:'测试公司',x:200+(i%3)*3,y:200+(i%5)*3}));
 const labels=scatterLabels(points,points.slice(0,5).map(p=>p.id));
 assert.equal(labels.length,5);
 for(const l of labels){
  assert.ok(points.every(p=>p.x<l.x-7||p.x>l.x+l.w+7||p.y<l.y-7||p.y>l.y+l.h+7));
  for(const other of labels.filter(x=>x!==l)) assert.ok(l.x+l.w+3<other.x||other.x+other.w+3<l.x||l.y+l.h+3<other.y||other.y+other.h+3<l.y);
 }
});
