"""근로장려금: 국세통계 14-2-12 (2025 신청, 가구유형×지급액 구간)을 재현하는 소득 분포를 복원하고, 현행 vs 통과안 비교. 단위 만원(표는 백만원)"""
import sys
LAM=float(sys.argv[1]) if len(sys.argv)>1 else 0.002
import numpy as np, json
from scipy.optimize import nnls
exec(open('eitc2025_partial.py').read().split("for k,v in D.items()")[0])  # D (1차 캡처)
up_hi=[20,30,50,70,90,100,120,130,140,150,160,170,180,190,200,220,230,240,250,260,270,280,290,300,310,320,330]
up_add={'단독':[(0,0)]*13,'홑벌이':[(12286,22181),(19118,37271),(7965,16625),(7783,16876),(14582,33034),(7923,18550),(10780,26360),(8365,21412),(3141,8150),(0,0),(0,0),(0,0),(0,0)],
        '맞벌이':[(0,0)]*5+[(2410,5733),(10999,27087),(3599,9180),(3408,9016),(810,2193),(924,2603),(521,1500),(561,1634)]}
flat={'단독':(742768,1148644),'홑벌이':(245249,643606),'맞벌이':(42176,127792)}
dn_top={'단독':[(0,0)]*3,'홑벌이':[(0,0)]*3,'맞벌이':[(4246,12620),(4541,13074),(4703,13076)]}  # 330,320,310 미만
dn_hi=[220,210,200,190,180,170,160,150,140,130,120,100,90,70,50,30,10]
EITC={'단독':dict(a=400,b=900,c=2200,m=165,c2=2600,m2=180,b2=900),'홑벌이':dict(a=700,b=1400,c=3200,m=285,c2=3700,m2=310,b2=1400),'맞벌이':dict(a=800,b=1700,c=4400,m=330,c2=5200,m2=360,b2=1800)}
def amt(inc,e,gov):
    a,b,c,m=(e['a'],e['b2'],e['c2'],e['m2']) if gov else (e['a'],e['b'],e['c'],e['m'])
    return np.where((inc<=0)|(inc>=c),0,np.where(inc<a,inc*m/a,np.where(inc<=b,m,m-(inc-b)*m/(c-b))))
out={}
for t,e in EITC.items():
    tot_n,tot_a=D[t]['tot']
    # 관측 행: (구간, 하한, 상한, 가구, 금액[만원])
    rows=[]; lo=0
    for hi,(n,a) in zip(up_hi, D[t]['up']+up_add[t]): rows.append(('up',lo,hi,n,a*100)); lo=hi
    rows.append(('flat',0,1e9,flat[t][0],flat[t][1]*100))
    for hi,(n,a) in zip([330,320,310],dn_top[t]): rows.append(('dn',hi-10,hi,n,a*100))
    dn_lo=dn_hi[1:]+[0]
    for hi,l,(n,a) in zip(dn_hi,dn_lo,D[t]['dn']): rows.append(('dn',l,hi,n,a*100))
    seen_n=sum(r[3] for r in rows); seen_a=sum(r[4] for r in rows)
    rows.append(('dn',220,300,tot_n-seen_n,tot_a*100-seen_a))   # 캡처 못 한 점감 230~300만원 행 합계(표 합계에서 역산)
    # 평탄구간 평균액으로 재산 50% 감액 비율 h 역산 (데이터 근거)
    h=(e['m']-flat[t][1]*100/flat[t][0])/(e['m']/2)
    # 소득 격자(10만원 단위), 격자별 가구수 w ≥ 0 를 NNLS로 추정
    g=np.arange(5,e['c'],10.0); full=amt(g,e,False)
    seg=np.where(g<e['a'],'up',np.where(g<=e['b'],'flat','dn'))
    A=[];y=[];AM=[];YM=[]
    for s,l,hi,n,a in rows:
        # 구간 분류는 '감액 전 산정액', 금액 칸은 '감액 후 지급 신청액' (예: 맞벌이 270만원 미만 평균 246만원)
        inb=((seg==s)&(full>=l)&(full<hi)).astype(float)
        A.append(inb); y.append(n); AM.append(inb*full*(1-h/2)); YM.append(a)
    A=np.array(A); y=np.array(y,float)
    # 평활화(이웃 격자 차이 벌점) 추가해 불안정 방지
    lam=np.sqrt(tot_n)*LAM; Dm=(np.eye(len(g))-np.eye(len(g),k=1))[:-1]*lam
    w,_=nnls(np.vstack([A,Dm]),np.concatenate([y,np.zeros(len(g)-1)]),maxiter=20000)   # 인원 행만으로 적합
    fit_n=A@w; AM=np.array(AM); YM=np.array(YM); fit_a=AM@w   # 금액 행은 적합에 안 씀 → 독립 검증
    cur=(full*(1-h/2))@w; gv=amt(g,e,True); gov=(gv*(1-h/2))@w
    out[t]=dict(h=h,rows=len(rows),n_model=w.sum(),n_actual=tot_n,amt_model=cur,amt_actual=tot_a*100,
        gov_existing=gov,delta=gov-cur,max_row_err=float(np.max(np.abs(fit_n-y)/np.maximum(y,1000))),amt_row_err=float(np.max(np.abs(fit_a-YM)/np.maximum(YM,1000))),
        dens_at_cap=float(w[-5:].mean()/10))  # 상한 직전 1만원당 가구(참고)
for t,o in out.items():
    print(f"{t}: 감액비율 h={o['h']:.1%} | 가구 모델 {o['n_model']:,.0f} / 실제 {o['n_actual']:,} | 금액 모델 {o['amt_model']/1e4:,.0f}억 / 실제 {o['amt_actual']/1e4:,.0f}억 | 인원 행 최대오차 {o['max_row_err']:.1%} | 금액(검증) 행 최대오차 {o['amt_row_err']:.1%}")
    print(f"      기존 신청가구 기준 통과안 금액 {o['gov_existing']/1e4:,.0f}억 → 증가 {o['delta']/1e4:+,.0f}억")
print('합계 증가(기존 신청가구만):',round(sum(o['delta'] for o in out.values())/1e4),'억')
json.dump(out,open('eitc_result.json','w'),ensure_ascii=False,indent=1,default=float)
