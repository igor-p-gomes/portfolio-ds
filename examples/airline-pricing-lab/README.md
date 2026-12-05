# Airline Pricing Lab

A reproducible, synthetic decision case by Igor Gomes. This is an educational example, not an airline's data, model, or pricing policy.

## Run

Python 3.10+; no dependencies.

    python -m unittest -v
    python pricing.py --capacity 150 --elasticity 1.6 --output scenario.csv

The script sweeps fares from €50 to €200 in €1 increments and compares maximum modeled gross revenue with a €100 baseline. The CSV includes unconstrained demand, expected sales, load factor and gross revenue.

## Decision logic

Expected demand is 170 × (fare / 100) raised to the negative price elasticity. Expected sales are capped at the seat capacity. Gross revenue is fare times expected sales. This makes the trade-off explicit: a low fare may fill the plane while leaving revenue on the table; a high fare may lose too much demand.

With the default scenario, €108 is optimal on the discrete grid. Try a less price-sensitive scenario with `--elasticity 0.8`; the best grid point can hit the upper bound. That means the bound matters, not that the recommended fare is safe to deploy.

A real decision would require estimating price response, accounting for price endogeneity, censored demand, booking windows, competition, uncertainty, operational constraints and costs, and evaluating out of sample before a controlled rollout. The demo has no such claim.

Interactive version: https://www.ipgomes.com/pricing-lab.html
