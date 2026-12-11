# Experiment Decision Lab

Synthetic examples from https://www.ipgomes.com/experiment-lab.html.

- `experiment-selector.js`: assignment choice and sample-ratio check.
- `experiment-monitoring.js`: fixed, naive daily peeking, four planned looks, a paired-data e-process, and a Bayesian threshold with two priors.
- `experiment-design.js`: sample sizing and planning for the separate 50/50 user-level example.
- `experiment.js`: synthetic effect estimates, practical thresholds and refund guardrail.
- `live-report.js`: separate reporting automation example.

Run `node --test toolkit.test.js decision.test.cjs` (Node 18+, no dependencies).

The monitoring demo uses normal approximations and a conservative Bonferroni allocation for four planned looks. The e-process supports continuous monitoring under its stated conditional-mean null; it does not automatically extend to clustered or time-varying data. Its Bayesian posterior threshold is illustrative, not a frequentist guarantee. Use a design-specific method and validate operating characteristics before deploying.

## Separate live reporting example

 are testable without running the UI. The test fixture for GBFS is synthetic; the website fetches the real public data. A visitor's browser polls while the live page is visible. There is no background job or scheduled report delivery.

Live report: https://www.ipgomes.com/live-experiment-report
Citi Bike source: https://citibikenyc.com/system-data
