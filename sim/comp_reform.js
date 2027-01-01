// 종부세: 2025 실제 납세자 재구성 → 현행/정부안/통과안 세액 비교. 근거 없는 값은 쓰지 않고 가능한 양 끝값(범위)으로만 계산.
const E=require('./engine.js'),fs=require('fs');
const M=require('./comp_cells.json'),B=require('./comp_bins.json');
const edges=[0,...B.edges,null]; const K=20; // 구간당 20개 점
const RES1=0.92; // ③ 1주택 실거주 비율: 주거실태조사 자가점유/자가보유(서울 44.1/47.7)
// 1호 중 1세대1주택 비율 ① : 과표 12억 초과 실측(10,225 / 모델 1호 인원) — 아래에서 계산
const groups=['1호','2호','3호','4호','5호','6~10호','11호 이상'], ncnt=[1,2,3,4,5,8,15];
function pts(b){const lo=edges[b],hi=edges[b+1]??edges[b]*3,mean=B.bin_mean_tb[b];
  let p=[...Array(K)].map((_,i)=>lo+(hi-lo)*(i+.5)/K);const m=p.reduce((a,x)=>a+x,0)/K; // 구간 평균이 실제와 같도록 조정
  return p.map(x=>mean+(x-m)*Math.min(1,(mean-lo)/Math.max(m-lo,1e-9),(hi-mean)/Math.max(hi-m,1e-9)))}
const tail1=M.cells[0].slice(13).reduce((a,x)=>a+x,0), F1=10225/tail1;
function multiTax(tot,n,yr,gov,res,adj){return E.compMulti({pub:String(tot*(res?1:0)),other:String(tot*(res?0:1)),cnt:String(n),res:res,adj:adj},yr,gov).tax}
// res 플래그+pub 비율: res=true & pub=tot → 거주주택 비율 100%(공제 9억, 납세자에게 가장 유리), res=false → 4억(가장 불리)
// 그룹별 법인 과표 비중: 국세통계 '종부세액'(공제 전)과 개인만 가정한 세액의 차이로 역산 (diag: 1호≈0, 2~5호 7~11%, 6~10호 13%, 11호+ 42%)
function corpShare(g){if(g==0)return 0;let I=0;for(let b=0;b<21;b++){const w=M.cells[g][b],x=B.bin_mean_tb[b]*100;I+=w*E.band(x,g>=2?E.CB.cur3:E.CB.cur)}
 const gross=[801185,352404,110046,60501,40452,106161,378522][g]*100,tbA=[101910634,44470640,10525378,5382690,3456629,8577697,15086180][g]*100,cr=g<=1?.027:.05;return (gross-I)/(tbA*cr-I)}
function corpTax(tot,g,yr){const many=g>=2,fmr=yr<2027?.6:(many&&yr>=2028?.8:.7),r=yr<2027?(many?.05:.027):yr==2027?(many?.05:.035):.05,tb=tot*fmr,ps=E.propStd(tot*.6),pd=ps*Math.min(1,(tb*.6*.004)/Math.max(ps,1e-9));return Math.max(tb*r-pd,0)}
function run(){
 const out={cur:0,g27:[0,0],g28:[0,0],p27:[0,0],p28:[0,0]}; // [최소,최대] 만원
 let pre1=0,credAct=187943e2; // 세액공제 실제(1호) 1,879.43억 = 만원
 const one=[];
 for(let g=0;g<7;g++)for(let b=0;b<21;b++){const w=M.cells[g][b]/K;if(w<=0)continue;
  for(const tbM of pts(b)){const tb=tbM*100; // 백만원→만원
   if(g==0){ // 1세대1주택(비율 F1) + 일반 1호(1-F1)
     const pub=tb/.6+120000; const a=E.comp({cnt:'1',pub:String(pub),age:'0',y:'2025',hold:'0',live:'0',res:true},2025,false);
     pre1+=w*F1*a.tax; one.push({w:w*F1,pub});
     const tot=tb/.6+90000; out.cur+=w*(1-F1)*multiTax(tot,1,2025,false,true,false);
     for(const [k,yr] of [['27',2027],['28',2028]]){const lo=Math.min(multiTax(tot,1,yr,true,true,false),multiTax(tot,1,yr,true,true,true)),hi=Math.max(multiTax(tot,1,yr,true,false,true),multiTax(tot,1,yr,true,false,false));
       for(const s of ['g','p']){out[s+k][0]+=w*(1-F1)*lo;out[s+k][1]+=w*(1-F1)*hi}}
   }else{const n=ncnt[g],sc=corpShare(g),tc=tb/.6; // 법인: 공제 없음, 현행 fmr 60%
     out.cur+=w*sc*corpTax(tc,g,2025); for(const [k,yr] of [['27',2027],['28',2028]])for(const s of ['g','p'])for(const j of [0,1])out[s+k][j]+=w*sc*corpTax(tc,g,yr);
     const w0=w; {const w=w0*(1-sc);const tot=tb/.6+90000;out.cur+=w*multiTax(tot,n,2025,false,true,false);
     for(const [k,yr] of [['27',2027],['28',2028]]){const c=[multiTax(tot,n,yr,true,true,false),multiTax(tot,n,yr,true,true,true),multiTax(tot,n,yr,true,false,false),multiTax(tot,n,yr,true,false,true)];
       for(const s of ['g','p']){out[s+k][0]+=w*Math.min(...c);out[s+k][1]+=w*Math.max(...c)}}}}
 }}
 const before1={}; for(const k in out)before1[k]=Array.isArray(out[k])?[...out[k]]:out[k];
 const C=credAct/pre1; out.cur+=pre1-credAct; // 현행 1세대1주택: 실제 공제총액만큼 차감 (평균 공제율 C)
 // 개편 후 1세대1주택: 세액공제 범위 = [0, C] (거주기간 0 ~ 보유기간 전부), 한도 800/600만원
 for(const p of one){for(const [k,yr,cap] of [['27',2027,800],['28',2028,600]]){
   const mk=(gov,ded)=>{const tb=Math.max(p.pub-ded,0)*.7,calc=E.band(tb,yr<=2027?E.CB.g27:E.CB.g28),pr=E.prop(p.pub),
     r=p.pub<=30000?.43:p.pub<=60000?.44:.45,pd=pr.tax*Math.min(1,(tb*r*.004)/Math.max(E.propStd(p.pub*r),1e-9));return Math.max(calc-pd,0)};
   // 통과안: 14억 이하 비과세, 초과 시 거주 14억/비거주 12억
   const pa=p.pub<=140000?0:RES1*mk(1,140000)+(1-RES1)*mk(1,120000);
   // 정부안: 거주 14억/비거주 9억 (14억 이하 일괄 비과세 없음)
   const ga=RES1*mk(1,140000)+(1-RES1)*mk(1,90000);
   for(const [s,v] of [['p',pa],['g',ga]]){out[s+k][0]+=p.w*(v-Math.min(v*C,cap));out[s+k][1]+=p.w*v}}}
 const part1={};for(const k of ['g27','g28','p27','p28'])part1[k]=[out[k][0]-before1[k][0],out[k][1]-before1[k][1]];
 return {out,C,F1,part1,pre1,credAct};
}
const r=run(),o=r.out,eok=x=>Math.round(x/1e4);
console.log('1세대1주택 비율 F1',r.F1.toFixed(3),' 평균 세액공제율 C',r.C.toFixed(3));
console.log('현행 재현(억):',eok(o.cur),' (실제 결정세액 13,089억, 세부담상한 제외)');
for(const k of ['g27','g28','p27','p28'])console.log(k,'세액(억) 범위',o[k].map(eok),' 증감',o[k].map(x=>eok(x-o.cur)));
const c1=(r.pre1-r.credAct);console.log('1세대1주택 현행(억)',eok(c1));for(const k of ['g27','g28','p27','p28'])console.log('  1세대1주택',k,'증감',r.part1[k].map(x=>eok(x-c1)),' 나머지',[eok(o[k][0]-r.part1[k][0]-(o.cur-c1)),eok(o[k][1]-r.part1[k][1]-(o.cur-c1))]);
fs.writeFileSync(__dirname+'/comp_result.json',JSON.stringify(r,null,1));
