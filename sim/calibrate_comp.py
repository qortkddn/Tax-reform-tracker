"""종부세 분포 보정: 현행법으로 2025년 실제 결정 통계를 재현하는 공시가격 분포를 찾는다. 단위: 만원"""
import numpy as np, json
from scipy.stats import norm
from scipy.optimize import least_squares

# ── 근거 숫자 (출처는 sim/SOURCES.md) ──
N1, NM = 13_885_000, 2_421_000      # 1주택 / 2주택+ 소유자 (2025 주택소유통계)
P3 = 0.20                           # 가정: 다주택자 중 3주택+ 비중 (민감도 0.15~0.30)
N2, N3 = NM*(1-P3), NM*P3
T = dict(c1_12=10_225, c2_12=9_398, c3_12=3_844,   # 과표 12억 초과 개인 (2025 결정, 뉴시스)
         tax2=0,  # 아래에서 설정
         n_ind=471_000,                             # 개인 납세자 추정: 53.8만 × 87.4%(2024 개인 39.8만/전체 45.5만)
         vtot=36_300*12_965_000)                    # 가구 주택자산 총액 = 3.63억 × 1,296.5만 가구
T['tax2']=2517.65e4  # 2,517.65억 = 2,517.65e4 만원

CUR=[(30000,.005),(60000,.007),(120000,.01),(250000,.013),(500000,.015),(940000,.02),(1e12,.027)]
CUR3=[(30000,.005),(60000,.007),(120000,.01),(250000,.02),(500000,.03),(940000,.04),(1e12,.05)]
def band(tb,br):
    t=np.zeros_like(tb);lo=0
    for hi,r in br: t+=np.clip(np.minimum(tb,hi)-lo,0,None)*r;lo=hi
    return t
def propStd(tb): return np.where(tb<=6000,tb*.001,np.where(tb<=15000,6+(tb-6000)*.0015,np.where(tb<=30000,19.5+(tb-15000)*.0025,57+(tb-30000)*.004)))
def multi(tot,br):
    tb=np.maximum(tot-90000,0)*.6; calc=band(tb,br); ps=propStd(tot*.6)
    pd=ps*np.minimum(1,(tb*.6*.004)/np.maximum(ps,1e-9)); return tb,np.maximum(calc-pd,0)
def single_pre(pub):  # 세액공제 전
    tb=np.maximum(pub-120000,0)*.6; calc=band(tb,CUR); r=.45; ps=propStd(pub*r)
    pd=ps*np.minimum(1,(tb*r*.004)/np.maximum(ps,1e-9)); return tb,np.maximum(calc-pd,0)

n=400_000; U=(np.arange(n)+.5)/n; z=norm.ppf(U)   # 층화 분위수(공통 난수)
TH=90000  # 9억 초과는 파레토 꼬리 (고가주택 분포가 로그정규보다 두꺼움)
def draw(mu,s,a):
    v=np.exp(mu+s*z); q0=norm.sf((np.log(TH)-mu)/s)
    tail=v>TH; t=(1-U[tail])/q0; v=v.copy(); v[tail]=TH*t**(-1/a); return v
def sim(p):
    m1,m2,m3,s1,s2,a1,a2=p
    v1=draw(m1,s1,a1); v2=draw(m2,s2,a2); v3=draw(m3,s2,a2)
    w1,w2,w3=N1/n,N2/n,N3/n
    tb1,pre1=single_pre(v1); tb2,t2=multi(v2,CUR); tb3,t3=multi(v3,CUR3)
    S=lambda x,mu,s,a: norm.sf((np.log(x)-mu)/s) if x<=TH else norm.sf((np.log(TH)-mu)/s)*(x/TH)**(-a)  # 해석적 생존확률
    return dict(c1_12=N1*S(320000,m1,s1,a1), c2_12=N2*S(290000,m2,s2,a2), c3_12=N3*S(290000,m3,s2,a2),
        tax2=t2.sum()*w2, n_ind=N1*S(120000,m1,s1,a1)+N2*S(90000,m2,s2,a2)+N3*S(90000,m3,s2,a2),
        vtot=v1.sum()*w1+v2.sum()*w2+v3.sum()*w3, pre1=pre1.sum()*w1, n1=N1*S(120000,m1,s1,a1),
        t3=t3.sum()*w3)
keys=['c1_12','c2_12','c3_12','tax2','n_ind','vtot']
def res(p): s=sim(p); return [np.log(s[k]/T[k]) for k in keys]
x0=[np.log(18000),np.log(30000),np.log(45000),.8,.9,2.5,2.5]
r=least_squares(res,x0,bounds=([8,8,8,.2,.2,1.05,1.05],[12,12,12,2.5,2.5,10,10])); p=r.x; s=sim(p)
out={'params':dict(zip(['mu1','mu2','mu3','s1','s2','a1','a2'],p.tolist())),'P3':P3,
     'fit':{k:{'target':T[k],'model':s[k]} for k in keys},
     'implied_single_credit': 1-4285.15e4/s['pre1'], 'n1_payers':s['n1'],'tax3':s['t3'],
     'median_1':float(np.exp(p[0])),'mean_person':s['vtot']/(N1+NM)}
print(json.dumps(out,ensure_ascii=False,indent=1,default=float))
json.dump(out,open(__file__.replace('calibrate_comp.py','comp_params.json'),'w'),ensure_ascii=False,indent=1,default=float)
