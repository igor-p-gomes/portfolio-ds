"""Reproduce the synthetic probability-model comparison for the Pareto lab."""
import argparse
import json
from pathlib import Path
import numpy as np
from sklearn.datasets import make_classification
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.isotonic import IsotonicRegression
from sklearn.metrics import roc_auc_score, brier_score_loss, log_loss

def generate():
    X, y = make_classification(n_samples=8000, n_features=16, n_informative=6,
        n_redundant=4, weights=[0.78, 0.22], class_sep=0.9, flip_y=0.025,
        shuffle=False, random_state=42)
    # Strictly separate model training, calibration, selection and final evaluation.
    train, rest = train_test_split(np.arange(len(y)), train_size=0.55, stratify=y, random_state=41)
    cal, rest = train_test_split(rest, train_size=1200, stratify=y[rest], random_state=42)
    val, test = train_test_split(rest, train_size=1200, stratify=y[rest], random_state=43)
    def score(p, idx):
        p = np.clip(p, 1e-12, 1-1e-12)
        bins = np.minimum((p * 10).astype(int), 9)
        counts = np.bincount(bins, minlength=10)
        used = np.flatnonzero(counts > 0)
        nonempty = counts[used]
        mean = np.array([p[bins == i].mean() for i in used])
        frac = np.array([y[idx][bins == i].mean() for i in used])
        return dict(auc=float(roc_auc_score(y[idx], p)), brier=float(brier_score_loss(y[idx],p)),
                    logloss=float(log_loss(y[idx],p)),
                    ece=float(np.sum(nonempty/len(idx)*np.abs(frac-mean))),
                    curve=[[float(m),float(f),int(n)] for m,f,n in zip(mean,frac,nonempty)])
    rows=[]
    for n in (2,4,6,10,16):
        for family in ("Logistic","Boosting"):
            model = LogisticRegression(max_iter=1000) if family=="Logistic" else HistGradientBoostingClassifier(max_iter=100, max_leaf_nodes=15, random_state=42)
            model.fit(X[train,:n], y[train])
            probs = {k:model.predict_proba(X[ix,:n])[:,1] for k,ix in (("cal",cal),("val",val),("test",test))}
            def logit(p):
                p=np.clip(p,1e-6,1-1e-6)
                return np.log(p/(1-p)).reshape(-1,1)
            sigmoid = LogisticRegression(C=1e6,max_iter=1000).fit(logit(probs["cal"]), y[cal])
            iso = IsotonicRegression(out_of_bounds="clip").fit(probs["cal"],y[cal])
            for method in ("Raw","Sigmoid","Isotonic"):
                def transform(p):
                    if method=="Raw": return p
                    if method=="Sigmoid": return sigmoid.predict_proba(logit(p))[:,1]
                    return iso.predict(p)
                rows.append(dict(id=f"{family}-{n}-{method}", family=family, features=n, calibration=method,
                                 validation=score(transform(probs["val"]),val),
                                 test=score(transform(probs["test"]),test)))
    return dict(seed=42,splits=dict(train=len(train),calibration=len(cal),validation=len(val),test=len(test)), candidates=rows)

if __name__=="__main__":
    data=generate()
    root=Path(__file__).resolve().parents[2]
    parser=argparse.ArgumentParser()
    parser.add_argument("--output",type=Path,default=root/"dist"/"assets"/"optimization-data.js")
    output=parser.parse_args().output
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text("window.OPT_DATA = "+json.dumps(data,separators=(",",":"))+";\n")
    print(f"{len(data['candidates'])} candidates; splits: {data['splits']}")
