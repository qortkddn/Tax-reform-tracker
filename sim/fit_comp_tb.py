"""국세통계(2025 주택분 종부세 결정) 표를 재현하도록 보유주택수 그룹별 과세표준 분포를 맞춘다. 단위: 백만원"""
import csv, json, numpy as np
from scipy.stats import norm
from scipy.optimize import least_squares
r=list(csv.DictReader(open('comp2025_tasis.csv')))
E=[10,50,100,200,300,400,500,600,700,800,900,1000,1200,1400,2000,3000,5000,8000,9400,10000]  # 구간 경계(백만원)
bins=np.array([int(x['인원']) for x in r[:21]],float); binTB=np.array([int(x['과세표준']) for x in r[:21]],float)
G=r[21:28]; gn=np.array([int(x['인원']) for x in G],float); gtb=np.array([int(x['과세표준']) for x in G],float)
edges=np.log(np.array(E))
def cdfs(mu,s):  # 각 그룹의 구간별 비율 (로그정규)
    c=norm.cdf((edges[None,:]-mu[:,None])/s[:,None]); c=np.concatenate([np.zeros((len(mu),1)),c,np.ones((len(mu),1))],1); return np.diff(c,axis=1)
def mean_ln(mu,s): return np.exp(mu+s**2/2)
def res(p):
    mu,s=p[:7],p[7:]; share=cdfs(mu,s); cnt=(share*gn[:,None]).sum(0)
    e1=np.log((cnt+50)/(bins+50)); e2=np.log(mean_ln(mu,s)*gn/gtb)
    return np.concatenate([e1,3*e2])
x0=np.concatenate([np.log(gtb/gn)-.5,np.ones(7)])
f=least_squares(res,x0,bounds=(np.r_[np.full(7,3),np.full(7,.2)],np.r_[np.full(7,14),np.full(7,3.5)]))
mu,s=f.x[:7],f.x[7:]; cnt=(cdfs(mu,s)*gn[:,None]).sum(0)
print('구간별 인원: 실제 vs 모델')
for x,a,b in zip(r[:21],bins,cnt): print(f"  {x['구분']:8s} {a:9.0f} {b:9.0f} {b/a-1:+.0%}")
print('그룹 평균과표 오차', np.round(mean_ln(mu,s)*gn/gtb-1,3))
json.dump({'groups':[x['구분'] for x in G],'mu':mu.tolist(),'s':s.tolist(),'n':gn.tolist()},open('comp_tb_fit.json','w'),ensure_ascii=False,indent=1)

# ── 2단계: 그룹×구간 인원표를 IPF(반복비례조정)로 맞춤 → 구간 인원·그룹 인원이 실제와 정확히 일치 ──
M=cdfs(mu,s)*gn[:,None]
bmean=binTB/bins; lt=np.log(bmean)
from scipy.optimize import brentq
for _ in range(300):
    M*=(bins/M.sum(0))[None,:]
    for g in range(7):  # 그룹 인원·과세표준 합을 동시에 맞추는 지수 기울기
        row=M[g]; f=lambda l:(row*np.exp(l*lt)*bmean).sum()/(row*np.exp(l*lt)).sum()-gtb[g]/gn[g]
        l=brentq(f,-5,5); row=row*np.exp(l*lt); M[g]=row*gn[g]/row.sum()
print('구간 인원 최대오차',np.abs(M.sum(0)/bins-1).max().round(4))
gtb_model=(M*bmean[None,:]).sum(1)
print('\nIPF 후 그룹별 과세표준 합 오차:',dict(zip([x['구분'] for x in G],np.round(gtb_model/gtb-1,3))))
np.save('comp_cells.npy',M); json.dump({'bin_mean_tb':bmean.tolist(),'edges':E},open('comp_bins.json','w'))
