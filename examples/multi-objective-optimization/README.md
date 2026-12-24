# Multi-objective optimization: model selection and calibration

Companion source to https://www.ipgomes.com/optimization-lab. Fully synthetic data; no employer data or code.

- `generate.py`: reproducible 8,000-record classification experiment with fixed seed, 4,400 training, 1,200 calibration, 1,200 validation and 1,200 untouched holdout. Two families, five feature subsets, three calibration methods. Brier, log loss, ROC AUC, 10-bin ECE and reliability diagrams. Feature count is a proxy for acquisition complexity, not measured inference latency.
- `optimization-core.js`: Pareto dominance, nondominated filtering, 2-D hypervolume (minimization), mean nearest-neighbor distance for GD/IGD, additive epsilon, weighted scalarization.
- `optimization-data.js`: generated statistics, no real records.
- `core.test.cjs`: deterministic unit tests of the mathematical primitives.

Run:
```bash
python -m pip install -r requirements.txt
python generate.py --output optimization-data.js
node core.test.cjs
```

Select on validation metrics, then evaluate the chosen configuration on the separate test set. Do not select/tune against test results. A single synthetic sample cannot establish robust performance; use resampling and uncertainty analysis when applying the methodology to real problems.
