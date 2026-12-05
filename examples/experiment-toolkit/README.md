# Experiment Toolkit

Three independent modules from Igor Gomes’s portfolio, with no npm dependencies.

    node --test toolkit.test.js

- experiment.js: hypothetical fixed-horizon two-proportion readout with purchase and refund gates.
- experiment-design.js: approximate equal-arm sizing, conservative joint power allocation and enrollment plus outcome maturation.
- live-report.js: Citi Bike GBFS ingestion and quality filters with two station-level availability metrics. This is live observational monitoring, not a randomized experiment or causal estimate.

The exported calculation functions are testable without running the UI. The test fixture for GBFS is synthetic; the website fetches the real public data. A visitor's browser polls while the live page is visible. There is no background job or scheduled report delivery.

Demo: https://www.ipgomes.com/experiment-lab
Live report: https://www.ipgomes.com/live-experiment-report
Citi Bike source: https://citibikenyc.com/system-data
