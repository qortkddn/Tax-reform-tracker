// 계산 결과 검산 테스트: 손으로 검산한 예시의 세액이 바뀌지 않았는지 확인합니다.
// 실행: NODE_PATH=$(npm root -g) node tests/calc.test.js
const {chromium}=require('playwright');const path=require('path');
const CASES=[
 // [이름, 계산식(브라우저에서 실행), 기대값(만원 또는 원), 허용오차]
 ['종소세 산출세액: 과세표준 3,500만원','prog(3500)',399,0.01],
 ['종소세 산출세액: 과세표준 3,200만원','prog(3200)',354,0.01],
 ['근로장려금 홑벌이 총소득 3,000만원 (현행)','eitcRaw("one",3000,false)[0]',31.6667,0.01],
 ['근로장려금 홑벌이 총소득 3,000만원 (정부안)','eitcRaw("one",3000,true)[0]',94.3478,0.01],
 ['근로장려금 맞벌이 총소득 3,000만원 (현행)','eitcRaw("two",3000,false)[0]',171.1111,0.01],
 ['근로장려금 맞벌이 총소득 5,000만원 (현행: 대상 아님)','eitcRaw("two",5000,false)[0]',0,0],
 ['코인: 5,000만원에 팔고 취득가 2,000만원','coin({sell:"5000",buy:"2000",fmv:"",cost:""}).tax',605,0.01],
 ['코인: 취득가 모름 (판 금액 50% 인정)','coin({sell:"5000",buy:"",fmv:"",cost:""}).tax',495,0.01],
 ['취득세: 9억원 1주택 생애최초 45세','acq(HH({}),false).tot',2770,0.01],
 ['취득세: 9억원 2주택 조정대상지역 (8% 중과)','acq(HH({cnt:"2",adj:true,first:false}),false).tot',7560,0.01],
 ['재산세: 공시가격 15억원 1주택','prop(150000,true).tot',248.4,0.01],
 ['종부세 2028년: 15억원 1주택 실거주 (현행)','comp(HH({}),2028,false).tot',41.472,0.01],
 ['종부세 2028년: 15억원 1주택 실거주 (정부안)','comp(HH({}),2028,true).tot',21.504,0.01],
 ['종부세 2028년: 2주택 합계 20억원 조정 (현행)','comp(HH({cnt:"2",other:"50000",adj:true}),2028,false).tot',313.92,0.01],
 ['종부세 2028년: 2주택 합계 20억원 조정 (정부안)','comp(HH({cnt:"2",other:"50000",adj:true}),2028,true).tot',742.56,0.01],
 ['양도세: 20억원 1주택 12년 보유·6년 거주 (현행)','cgCalc(CP({}),CUR).tax',4744.564,0.01],
 ['양도세: 같은 집 2029년 양도 (정부안)','cgCalc(CP({}),GOV,"2029").tax',7874.548,0.01],
 ['양도세: 2주택 조정대상지역 2027년 (현행 +20%p)','cgCalc(CP({cnt:"2",adj:true,one:false}),CUR,"2027").tax',76222.85,0.01],
 ['양도세: 2주택 조정대상지역 2027년 (정부안 +5%p)','cgCalc(CP({cnt:"2",adj:true,one:false}),GOV,"2027").tax',56959.1,0.01],
 ['양도세: 미등기 70%','cgCalc(CP({reg:"n"}),CUR).tax',90090,0.01],
 ['장특공제율: 비조정 다주택 12년 보유·6년 거주 (현행)','cgCalc(CP({cnt:"2",one:false}),CUR).rate',0.24,0.0001],
 ['장특공제율: 같은 집 2028년 (정부안: 보유 1%·거주 2% 중 큰 쪽)','cgCalc(CP({cnt:"2",one:false}),only("lt","Y"),"2028").rate',0.12,0.0001],
 ['법인세 산출세액: 과세표준 10억원','ktax(100000)',18000,0.01],
 ['최저한세: 중견·일반 과세표준 150억원','kmin(1500000,"big")',160000,0.01],
 ['법인세 통합: 과세표준 9.64억, 공제 8,450만원 → 최저한세에 걸림','kCalc({k:{tb:"96400",size:"big"}},0,5200,3250).tot',11368,0.01],
 ['법인세 통합: 중소기업은 R&D 공제가 최저한세 제외','kCalc({k:{tb:"96400",size:"sme"}},0,5200,3250).tot',10558,0.01],
 ['주주: 회사에 판 주식 2억 차익 (현행 양도세 10%)','shTax({sell:"30000",buy:"10000",fin:"500",pur:"other",co:"sme",big:false},false,3500).tax',2172.5,0.01],
 ['주주: 같은 거래 정부안 (의제배당 종합과세)','shTax({sell:"30000",buy:"10000",fin:"500",pur:"other",co:"sme",big:false},true,3500).tax',6794.7,0.01],
 ['주주: 같은 거래가 양도소득세 탭에서 빠지는 금액','shCg({sell:"30000",buy:"10000",fin:"500",pur:"other",co:"sme",big:false})',2172.5,0.01],
 ['주주: 이익소각이면 지금도 배당소득 (양도세 0)','shCg({sell:"30000",buy:"10000",fin:"500",pur:"cancel",co:"sme",big:false})',0,0],
 ['주주: 이익소각 의제배당 (Gross-up 11%, 2027년 지급분부터)','shDiv({sell:"30000",buy:"10000",fin:"500",pur:"cancel",co:"sme",big:false},true,3500)',5406.83,0.01],
 ['창업감면 vs 투자공제: 현행 50% 감면 선택이 유리','kBest({k:{tb:"100000",size:"sme"}},0,4000,2500,.5).tot',6800,0.01],
 ['창업감면: 정부안 60%','kBest({k:{tb:"100000",size:"sme"}},0,4000,2500,.6).tot',5000,0.01],
 ['창업감면 70%: 최저한세에 걸려 감면 일부 소멸','kBest({k:{tb:"100000",size:"sme"}},0,4000,2500,.7).tot',4800,0.01],
 ['창업감면 100%: 최저한세 제외','kBest({k:{tb:"100000",size:"sme"}},0,4000,2500,1).tot',1800,0.01],
 ['투자공제가 더 유리하면 투자공제 선택','kBest({k:{tb:"100000",size:"sme"}},0,0,9000,.25).pick=="inv"?1:0',1,0],
 ['간단 계산: 직장인 4,000만·배우자 700만·월세 1,200만 → 기본공제+월세 통합 (산출세액 한도)','(QA={type:"wage",inc:"4000",sp:"pay",spPay:"700",deps:"1",rent:"1200",house:"0",coin:"0"},qCalc().items.slice(0,2).reduce(function(a,x){return a+x.v},0))',431750,1],
 ['간단 계산: 같은 사람 + 1주택 15억(6년 거주) → 합계: 기본공제 247,500 + 종부세 337,920 (집이 있으면 월세공제 제외, 근로장려금은 간단 계산에서 제외)','(QA={type:"wage",inc:"4000",sp:"pay",spPay:"700",deps:"1",rent:"1200",house:"1",pub:"150000",live:"6"},Math.round(qCalc().tot))',585420,1],
 ['간단 계산(근로+사업): 총급여 5,000만 + 사업소득 1,000만 → 과세표준 (근로소득금액 3,775 − 보험료 425 + 1,000 − 기본공제 150 = 4,200)','(QA={type:"both",inc:"5000",bizInc:"1000",sp:"no",deps:"0",rent:"0",house:"0"},qTb().tb)',4200,0.01],
 ['간단 계산(근로+사업): 종합소득금액 4,775만(4,500 초과) → 월세 공제율 15%','(QA={type:"both",inc:"5000",bizInc:"1000",sp:"no",deps:"0"},qRentRate()*100)',15,0.0001],
 ['간단 계산(근로만): 총급여 5,000만 → 월세 공제율 17% (기존과 같음)','(QA={type:"wage",inc:"5000",sp:"no",deps:"0"},qRentRate()*100)',17,0.0001],
 ['간단 계산(근로+사업): 월세 1,200만 → 한도 확대분 200만×15%×1.1','(QA={type:"both",inc:"5000",bizInc:"1000",sp:"no",deps:"0",rent:"1200",house:"0"},Math.round(qCalc().tot))',330000,1],
 ['간단 계산(집 팔 때): 1주택 20억 양도·취득 8.3억·12년 보유·6년 거주, 2029년 → 정부안 양도세 3,130만원 증가','(QA={type:"none",house:"1",pub:"150000",live:"6",topics:["sellHouse"],hsell:"200000",hbuy:"83000",hy:"2029",hhold:"12",hlive:"6"},qCalc().items.filter(function(x){return x.t.indexOf("집을 팔 때")==0})[0].v)',-31299840,1],
 ['간단 계산(내 법인): 일반기업 과세표준 9.64억, 자기주식 처분이익 3,000만 → 법인세 660만원 감소','(QA={type:"none",house:"0",topics:["corp"],ktb:"96400",ksize:"big",kreg:"1",krd:"0",kinv:"0",ktr:"3000"},qCalc().corp.v)',6600000,1],
 ['간단 계산(토지): 5억 양도·2억 취득·8년 → 지방소득세 249.5만원 증가','(QA={type:"none",house:"0",topics:["land"],lsell:"50000",lbuy:"20000",lhold:"8"},qCalc().once)',-2495000,1],
 ['상세 탭(근로+사업): 총급여 5,000만 + 사업소득 1,000만 → 월세 공제율 15% (종합소득금액 4,775만)','rentRate({type:"both",inc:"5000",biz:"1000"})*100',15,0.0001],
 ['간단 계산: 근로장려금 항목이 나오지 않아요','(QA={type:"wage",inc:"2000",sp:"no",deps:"0",rent:"0",house:"0"},qCalc().items.filter(function(x){return x.t.indexOf("근로장려금")>=0}).length)',0,0],
 ['간단 → 세목별 탭 자동 입력: 답한 값(법인 과세표준)은 채우고, 답하지 않은 칸(집 취득가)은 비워요','(document.getElementById("demo").click(),QA={type:"none",house:"0",topics:["corp"],ktb:"96400",ksize:"big",kreg:"1",krd:"0",kinv:"0",ktr:"3000"},qFill(false),($("kptb").value=="96400"&&$("hbuy").value==""&&$("pinc").value=="")?1:0)',1,0],
 ['상속세 산출세액: 과세표준 125억원','itax(1250000)',579000,0.01],
 ['가업상속공제 현행: 경영 32년(한도 600억), 가업 700억·기타 30억','gaCalc({biz:"7000000",oth:"300000",yrs:"32",heir:"6"},false).tax',561630,0.01],
 ['가업상속공제 정부안: 32년×20억=640억 한도','gaCalc({biz:"7000000",oth:"300000",yrs:"32",heir:"6"},true).tax',367630,0.01],
 ['가업상속공제 정부안: 상속인 종사 3년이면 공제 불가','gaCalc({biz:"500000",oth:"200000",yrs:"25",heir:"3"},true).ok?1:0',0,0],
 ['비사업용 토지: 5억 양도·2억 취득·8년 (현행 지방소득세 +1%p)','landCalc({sell:"50000",buy:"20000",hold:"8"},false).tax',10980.2,0.01],
 ['비사업용 토지: 같은 토지 정부안 (+2%p)','landCalc({sell:"50000",buy:"20000",hold:"8"},true).tax',11229.7,0.01],
 ['재경위(11.30) 월세: 근로+사업, 월세 1,400만 → 한도 확대분 400만×15%×1.1','(QA={type:"both",inc:"5000",bizInc:"1000",sp:"no",deps:"0",rent:"1400",house:"0"},Math.round(qCalc().tot))',660000,1],
 ['재경위 통과안만 표시: 카드에 \'정부안\' 글자가 없고 부가가치세 탭이 빠짐','(document.body.innerText.indexOf("정부안")<0&&!document.getElementById("st-vat")&&document.querySelectorAll(".cmp.two").length>0)?1:0',1,0],
 ['본회의(12.2): 법률 항목 17건 확정 표시, 시행령 사항·지방세는 개정안으로 구분','([].filter.call(document.querySelectorAll(".card .pill.ok"),function(x){return x.textContent=="확정"}).length*100+document.querySelectorAll("[data-fin]").length)',1818,0],
 ['본회의(12.2) 종부세: 단독 1주택 공시가 13억·비거주 → 14억 이하라 개정 후 종부세 0','Math.round(comp({cnt:"1",pub:"130000",age:"50",y:"2028",hold:"10",live:"0",res:false},2028,true).tot)',0,0],
 ['본회의(12.2) 종부세: 공시가 16억·비거주 → 12억 공제 그대로 (세금 있음)','(comp({cnt:"1",pub:"160000",age:"50",y:"2028",hold:"10",live:"0",res:false},2028,true).tot>0?1:0)',1,0],
 ['간단 계산: 집 3채 이상이면 3주택으로 계산 (종부세가 2채보다 무거움)','(function(){QA={type:"none",house:"2",hcnt:"2",pub:"300000",topics:[]};var a=qCalc().items.filter(function(x){return x.t.indexOf("종합부동산세")==0})[0].v;QA.hcnt="3";var b=qCalc().items.filter(function(x){return x.t.indexOf("종합부동산세")==0})[0].v;return (qCnt()=="3"&&b<a)?1:0})()',1,0],
 ['간단 계산: 다주택 종부세는 거주기간과 무관','(function(){QA={type:"none",house:"2",hcnt:"2",pub:"300000",live:"0",topics:[]};var a=qCalc().items[0].v;QA.live="10";var b=qCalc().items[0].v;return Math.round(a-b)})()',0,0],
 ['재경위(11.30) 고령자 감면: 60세 이상·2027년 양도 → 50%','(function(){var o=cgCalc(CP({y:"2027",live:"6",sen:true,age:65}),GOV,"2027");return o.red/o.calc})()',0.5,0.0001],
 ['재경위(11.30) 고령자 감면: 60세 미만·2027년 양도 → 25% (신설)','(function(){var o=cgCalc(CP({y:"2027",live:"6",sen:true,age:45}),GOV,"2027");return o.red/o.calc})()',0.25,0.0001],
 ['재경위(11.30) 고령자 감면: 60세 미만·2028년 양도 → 15% (신설)','(function(){var o=cgCalc(CP({y:"2028",live:"6",sen:true,age:45}),GOV,"2028");return o.red/o.calc})()',0.15,0.0001],
];
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+path.resolve(__dirname,'../index.html'));
 await p.evaluate(()=>{
  window.HH=o=>Object.assign({kind:"house",buy:"90000",pub:"150000",sell:"200000",y:"2029",age:"45",hold:"12",live:"6",res:true,first:true,big:false,cnt:"1",other:"",adj:false},o);
  window.CP=o=>({c:Object.assign({sell:"200000",buy:"80000",exp:"3000",y:"2029",hold:"12",live:"6",cnt:"1",reg:"y",adj:false,one:true,sen:false},o)});
 });
 let fail=0;for(const [name,expr,want,tol] of CASES){const got=await p.evaluate(e=>eval(e),expr);const ok=Math.abs(got-want)<=tol;if(!ok)fail++;console.log((ok?'PASS':'FAIL')+'  '+name+'  기대 '+want+' / 결과 '+(Math.round(got*10000)/10000))}
 if(errs.length){fail++;console.log('JS ERR',errs)}
 await b.close();console.log(fail?`${fail} FAIL`:`ALL PASS (${CASES.length}건)`);process.exit(fail?1:0)})();
