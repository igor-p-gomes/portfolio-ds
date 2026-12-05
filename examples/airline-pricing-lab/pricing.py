"""Synthetic airline pricing experiment. No employer data or production model."""
from __future__ import annotations

import argparse
import csv
import math
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Scenario:
    demand_at_reference: float = 170
    price_elasticity: float = 1.6
    capacity: int = 150
    reference_fare: float = 100

    def __post_init__(self):
        if not all(math.isfinite(x) and x > 0 for x in (
            self.demand_at_reference, self.price_elasticity, self.capacity, self.reference_fare
        )):
            raise ValueError("Scenario parameters must be finite and positive")


def evaluate(fare: float, scenario: Scenario) -> dict[str, float]:
    if not math.isfinite(fare) or fare <= 0:
        raise ValueError("Fare must be finite and positive")
    demand = scenario.demand_at_reference * (fare / scenario.reference_fare) ** -scenario.price_elasticity
    sales = min(demand, scenario.capacity)
    return dict(fare=fare, demand=demand, sales=sales,
                load_factor=sales / scenario.capacity, revenue=fare * sales)


def sweep(scenario: Scenario) -> list[dict[str, float]]:
    return [evaluate(price, scenario) for price in range(50, 201)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--elasticity", type=float, default=1.6)
    parser.add_argument("--capacity", type=int, default=150)
    parser.add_argument("--output", type=Path, default=Path("scenario.csv"))
    args = parser.parse_args()
    scenario = Scenario(capacity=args.capacity, price_elasticity=args.elasticity)
    points = sweep(scenario)
    best = max(points, key=lambda row: row["revenue"])
    with args.output.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=list(best))
        writer.writeheader()
        writer.writerows(points)
    print(f'Grid optimum: €{best["fare"]:.0f}; gross revenue €{best["revenue"]:,.2f}.')
    print(f'Baseline (€100): €{evaluate(100, scenario)["revenue"]:,.2f}.')


if __name__ == "__main__":
    main()
