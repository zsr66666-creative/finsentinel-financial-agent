// Decimal strings remain authoritative; Number is used only for chart coordinates.
export function money(value, divisor = '100000000', digits = 2) {
 if (value === null || value === undefined) return '—';
 const match = String(value).match(/^(-?)(\d+)(?:\.(\d+))?$/);
 if (!match) return '—';
 const [,sign,whole,fraction=''] = match;
 const scale=10n**BigInt(fraction.length), den=BigInt(divisor)*scale;
 const numerator=BigInt(whole+fraction)*10n**BigInt(digits);
 const rounded=(numerator+den/2n)/den;
 const text=rounded.toString().padStart(digits+1,'0');
 const integer=(digits?text.slice(0,-digits):text).replace(/\B(?=(\d{3})+(?!\d))/g,',');
 return (sign&&rounded!==0n?'-':'')+integer+(digits?'.'+text.slice(-digits):'');
}
export function pageRows(rows,page,size=12) {
 const pages=Math.max(1,Math.ceil(rows.length/size));const current=Math.min(pages,Math.max(1,page));
 return {rows:rows.slice((current-1)*size,current*size),page:current,pages,total:rows.length};
}
export const symlog = value => Math.sign(value)*Math.log1p(Math.abs(value));
export function scatterLabels(points,ids) {
 const placed=[];
 for(const id of [...new Set(ids)].slice(0,5)) {
  const p=points.find(x=>x.id===id);if(!p)continue;
  const w=Math.max(84,[...p.name].length*16+18),h=29;
  const candidates=[];
  for(let y=35;y<=420;y+=36)for(let x=76;x+w<880;x+=24) candidates.push({x,y,w,h,id});
  candidates.sort((a,b)=>Math.hypot(a.x+w/2-p.x,a.y+h/2-p.y)-Math.hypot(b.x+w/2-p.x,b.y+h/2-p.y));
  const box=candidates.find(b=>points.every(q=>q.x<b.x-8||q.x>b.x+w+8||q.y<b.y-8||q.y>b.y+h+8)&&placed.every(q=>b.x+w+5<q.x||q.x+q.w+5<b.x||b.y+h+5<q.y||q.y+q.h+5<b.y));
  if(box)placed.push({...box,name:p.name,px:p.x,py:p.y});
 }
 return placed;
}
