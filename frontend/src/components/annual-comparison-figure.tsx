import type { Company } from '@/components/financial-comparison';
import { financialTrend } from '@/lib/financial-trends.mjs';
import { money } from '@/lib/financial-comparison.mjs';

type Row=Company|{company_id:string;name:string;reason:string};
const metrics=[{id:'net_profit',name:'归母净利润',tone:'profit'},{id:'operating_cash_flow',name:'经营现金流净额',tone:'cash'}];
export function AnnualComparisonFigure({rows,selected,onSelect}:{rows:Row[];selected:string;onSelect:(id:string)=>void}){
 const series=(row:Row,metric:string)=>'series' in row?financialTrend(row.series,['2024FY','2025FY'],metric).points:[];
 const axes=metrics.map(metric=>{
  const values=rows.flatMap(row=>series(row,metric.id).flatMap(p=>p.value===null?[]:[p.value]));
  const low=Math.min(0,...values),high=Math.max(0,...values),span=high-low||1;
  const power=10**Math.floor(Math.log10(span/3));
  const step=([1,2,2.5,5,10].find(n=>n*power>=span/3)??10)*power;
  const lo=Math.floor(low/step)*step,hi=Math.ceil(high/step)*step||step,width=hi-lo||1;
  const ticks=[];for(let i=0;i<=Math.round(width/step);i++)ticks.push(lo+i*step);
  return {min:lo-width*.16,max:hi+width*.26,ticks};
 });
 const bottom=105+rows.length*46,height=bottom+48;
 return <figure className="institutional-comparison-figure"><figcaption><div><h3>利润与现金流 · 年度变化</h3><p>空心为 2024 年，实心为 2025 年 · 单位：亿元</p></div></figcaption><div className="fc-chart-scroll" tabIndex={0} role="region" aria-label="跨公司年度对照图，可横向滚动"><svg viewBox={`0 0 1120 ${height}`} role="img" aria-label="本页公司2024与2025年归母净利润和经营现金流金额对照，标注为2025金额">
  <text x="20" y="35" className="annual-company-header">公司 / 证券代码</text>
  {metrics.map((metric,j)=>{
   const axis=axes[j],left=240+j*445,w=350;
   const x=(value:number)=>left+(value-axis.min)/(axis.max-axis.min)*w;
   return <g key={metric.id} className={`annual-series ${metric.tone}`}><text x={left} y="35" className="annual-metric-header">{metric.name}</text><text x={left+w} y="35" textAnchor="end" className="annual-company-header">亿元</text>
    {axis.ticks.map(value=><g key={value}><line x1={x(value)} x2={x(value)} y1="75" y2={bottom} className={value===0?'annual-zero':'annual-grid'}/><text x={x(value)} y={bottom+25} textAnchor="middle" className="annual-axis">{value.toLocaleString('zh-CN',{maximumFractionDigits:2})}</text></g>)}
    {rows.map((row,i)=>{
     const [a,b]=series(row,metric.id),y=100+i*46;
     if(!a||!b||a.value===null||b.value===null)return j===0?<text key={row.company_id} x={left} y={y+5} className="annual-axis">待核验 / 未提供完整金额</text>:null;
     const decreasing=b.value<a.value;
     return <g key={row.company_id}><rect x={left} y={y-19} width={w} height="38" className={row.company_id===selected?'annual-selected':'annual-row-tint'}/><line x1={x(a.value)} x2={x(b.value)} y1={y} y2={y} className="annual-pair-line"/><circle cx={x(a.value)} cy={y} r="4.3" className="annual-previous"/>{j===0?<circle cx={x(b.value)} cy={y} r="5" className="annual-current"/>:<path d={`M ${x(b.value)} ${y-6} l 6 6 -6 6 -6 -6 z`} className="annual-current"/>}<text x={x(b.value)+(decreasing?-10:10)} y={y+5} textAnchor={decreasing?'end':'start'} className="annual-value">{money(b.raw)}</text><title>{row.name} · {metric.name}：2024年 {money(a.raw,'1')} 元，2025年 {money(b.raw,'1')} 元</title></g>;
    })}
   </g>;
  })}
  {rows.map((row,i)=><g key={row.company_id} className="annual-company-control" role="button" tabIndex={0} aria-label={`查看${row.name}财务对比`} onClick={()=>onSelect(row.company_id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(row.company_id);}}}><text x="20" y={100+i*46} className={row.company_id===selected?'annual-company-name selected':'annual-company-name'}>{row.name}</text><text x="20" y={117+i*46} className="annual-axis">{row.company_id}</text></g>)}
 </svg></div><p>两项指标刻度独立、包含零，并随当前页金额调整。缺失或待核验金额不绘制；按标注金额比较，不表示评级。</p></figure>;
}
