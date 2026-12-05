# Credit risk: Equalized Odds reductions

Reproduces the fictional benchmark from the portfolio. No employer data or code.
Run from this directory with Python 3.12:

```sh
python -m pip install -r requirements.txt
python build.py
```

The script generates `dist/assets/credit-results.js` and prints the test results.
See the [interactive case](https://www.ipgomes.com/credit-lab#audit).

The prediction target is default (1); a decision of 1 declines an application.
We compare logistic regression with and without region to a Fairlearn
ExponentiatedGradient reduction with an EqualizedOdds training constraint on
region. Each baseline uses an 18% risk cutoff. The constrained decision rule uses
false-positive/false-negative costs of 0.18/0.82 to align with that decision
cutoff, not by thresholding the mixture. The constraint uses
`difference_bound=0.01` relative to the overall outcome-conditioned rates on
training, not a 1 pp guarantee for pairwise gaps or held-out data. The constrained
rates are calculated from predicted decisions weighted by the mixture weights,
not from sampled decisions. The default rate among approvals is the ratio of
expected default approvals to expected total approvals. One seeded train/test
split is used. Do not use this example to make lending decisions.
