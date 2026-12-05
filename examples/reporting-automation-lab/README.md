# Reporting Automation Lab

A synthetic monthly energy reporting demo. The calculation uses fictional meters, facilities, electricity readings and emission factors. It is not a production greenhouse gas inventory or employer code.

    node --test reporting.test.js

The pipeline validates the month/facility/meter key and configured factors, standardizes kWh, MWh and GWh, and aggregates electricity use and illustrative emissions. Neither totals nor CSV are emitted if a check fails. The standard and mixed-unit presets reproduce the same 560 MWh and 186.40 tCO2e result.

The demo does not perform source reconciliation, completeness checks against a meter register, or handle regulatory approval. The case page separates the public portfolio outcome from these synthetic tests.

Interactive demo: https://www.ipgomes.com/reporting-lab
