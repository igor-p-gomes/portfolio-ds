"""Reproduce the public lab from fictional data. Run from repository root."""
import json
import math
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
from fairlearn.reductions import EqualizedOdds, ErrorRate, ExponentiatedGradient

CUTOFF = .18
BOUND = .01

def sample(n, seed):
    # Same seeded fictional applications as the previous portfolio demo.
    state = seed
    def rng():
        nonlocal state
        state = (1664525*state + 1013904223) & 0xFFFFFFFF
        return (state+.5)/4294967296
    def gaussian():
        return math.sqrt(-2*math.log(rng()))*math.cos(2*math.pi*rng())
    def clip(x, a, b):
        return min(b,max(a,x))
    features, regions, bands, targets = [], [], [], []
    for _ in range(n):
        region = int(rng()<.5)
        income = clip(3000-700*region+850*gaussian(),750,6500)
        burden = clip(.30+.09*gaussian()+.035*region-.000033*(income-2600),.04,.80)
        late = int(rng()<.16+.08*region+.12*max(0,burden-.3))
        income_z, burden_z = (income-2600)/900, (burden-.3)/.1
        latent = -2.43-.29*income_z+.58*burden_z+1.12*late+.66*region+.55*gaussian()
        y = int(rng()<1/(1+math.exp(-latent)))
        features.append((income_z,burden_z,late))
        regions.append(region)
        bands.append(income<2500)
        targets.append(y)
    return tuple(np.asarray(z) for z in (features,regions,bands,targets))

def group_metrics(decline, target, mask):
    good = mask & (target == 0)
    bad = mask & (target == 1)
    assert good.any() and bad.any()
    return dict(n=int(mask.sum()), repay=int(good.sum()), default=int(bad.sum()),
                declineRepay=decline[good].mean(), approveDefault=(1-decline[bad]).mean())

def summarize(decline, region, low_income, target):
    slices = dict(region=[region==0,region==1], income=[low_income,~low_income],
                  both=[band & (region==r) for band in [low_income,~low_income] for r in [0,1]])
    result={}
    for key, masks in slices.items():
        groups = [group_metrics(decline,target,m) for m in masks]
        gaps = [float(np.ptp([r[k] for r in groups])) for k in ['declineRepay','approveDefault']]
        result[key] = dict(groups=groups, gaps=gaps, eo=max(gaps))
    approved = 1-decline
    return dict(slices=result, approval=approved.mean(), defaults=approved[target==1].sum()/max(1e-12,approved.sum()))

def run():
    x,a,_,y=sample(2400,48152)
    xt,at,lt,yt=sample(1600,193174)
    baseline = LogisticRegression().fit(np.column_stack((x,a)),y)
    plain = LogisticRegression().fit(x,y)
    # Label 1 = default / the classifier's decision is to decline. Relative
    # FP and FN costs set the unconstrained Bayes cutoff to 18%.
    eo = ExponentiatedGradient(
        LogisticRegression(), EqualizedOdds(difference_bound=BOUND),
        objective=ErrorRate(costs={'fp':CUTOFF,'fn':1-CUTOFF}),
        eps=.01, max_iter=100)
    eo.fit(x,y,sensitive_features=a)
    weights=eo.weights_[eo.weights_>0]
    assert np.isclose(weights.sum(),1)
    # Weighted expected decisions, not a second Monte Carlo draw and not default risks.
    decline=sum(weight*eo.predictors_[i].predict(xt) for i,weight in weights.items())
    output={key:summarize(d,at,lt,yt) for key,d in {
        'region':(baseline.predict_proba(np.column_stack((xt,at)))[:,1]>=CUTOFF).astype(float),
        'plain':(plain.predict_proba(xt)[:,1]>=CUTOFF).astype(float),
        'constrained':decline,
    }.items()}
    assert output['constrained']['slices']['region']['eo']<output['plain']['slices']['region']['eo']
    assert all(r['slices']['region']['groups'][0]['n']+r['slices']['region']['groups'][1]['n']==1600 for r in output.values())
    print('Mixture weights',weights.to_dict())
    for name,r in output.items():
        print(name, *(round(x*100,2) for x in [*r['slices']['region']['gaps'],r['slices']['region']['eo'],r['approval'],r['defaults']]))
        print(r['slices']['region']['groups'])
    path=Path('dist/assets/credit-results.js')
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text('window.creditLabResults = '+json.dumps(output,indent=2,allow_nan=False)+';\n')

if __name__=='__main__':
    run()
