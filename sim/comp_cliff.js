// 가설 1: 14억 절벽 — 통과안에서 14억 이하는 0원, 14억을 넘는 비거주자는 12억만 공제
const E=require('./engine.js'),R=require('./comp_result.json');
const tax=(pub,res,yr)=>E.comp({cnt:'1',pub:String(pub),age:'0',y:String(yr),hold:'0',live:'0',res:res},yr,true).tax;
for(const yr of [2027,2028]){console.log(yr,'세액공제 전 종부세(만원): 14억',tax(140000,false,yr).toFixed(0),'| 14억+1만원 비거주',tax(140001,false,yr).toFixed(0),'| 14억+1만원 거주',tax(140001,true,yr).toFixed(0),'| 15억 비거주',tax(150000,false,yr).toFixed(0),'| 16억 비거주',tax(160000,false,yr).toFixed(0))}
// 인원: 1세대1주택 공시가 구간별 (과표 구간 → 공시가 = 과표/0.6 + 12억)
const M=require('./comp_cells.json'),B=require('./comp_bins.json');const edges=[0,...B.edges];
let a=0,b=0;for(let i=0;i<21;i++){const lo=edges[i]*100/.6+120000,hi=(edges[i+1]??edges[i]*3)*100/.6+120000,w=M.cells[0][i]*R.F1;
 const f=(x,y)=>Math.max(0,Math.min(hi,y)-Math.max(lo,x))/(hi-lo); a+=w*f(120000,140000); b+=w*f(140000,160000)}
console.log('1세대1주택 공시가 12~14억(통과안에서 종부세 0원):',Math.round(a),'명 / 14~16억:',Math.round(b),'명 → 그중 비거주(8%) 약',Math.round(b*.08),'명');
