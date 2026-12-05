import unittest

from pricing import Scenario, evaluate, sweep


class PricingTest(unittest.TestCase):
    def test_capacity_binds(self):
        quote = evaluate(50, Scenario())
        self.assertGreater(quote["demand"], 150)
        self.assertEqual(quote["sales"], 150)
        self.assertEqual(quote["revenue"], 7500)

    def test_revenue_peaks_then_declines(self):
        rows = sweep(Scenario())
        optimum = max(rows, key=lambda row: row["revenue"])
        self.assertEqual(optimum["fare"], 108)
        self.assertLess(rows[-1]["revenue"], optimum["revenue"])

    def test_unconstrained_inelastic_demand(self):
        scenario = Scenario(capacity=1000, price_elasticity=0.8)
        self.assertGreater(evaluate(150, scenario)["revenue"], evaluate(100, scenario)["revenue"])

    def test_invalid_fare(self):
        with self.assertRaises(ValueError):
            evaluate(0, Scenario())

    def test_invalid_scenario(self):
        with self.assertRaises(ValueError):
            Scenario(capacity=0)
