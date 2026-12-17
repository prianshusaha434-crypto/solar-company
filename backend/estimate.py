import json
import math
import sys


TARIFFS = {
    "Residential": 8.0,
    "Commercial": 9.0,
    "Industrial": 8.5,
}

SYSTEM_COSTS = {
    "On-Grid Solar": 55_000,
    "Not Sure / Need Guidance": 55_000,
    "Off-Grid Solar": 68_000,
    "Hybrid Solar": 75_000,
}


def calculate_quote(data):
    property_type = data["propertyType"]
    system_type = data["systemType"]
    bill = float(data["monthlyBill"])
    area = float(data["roofArea"])
    if not all(math.isfinite(value) for value in (bill, area)):
        raise ValueError("Bill and roof area must be finite numbers.")

    tariff = TARIFFS[property_type]
    raw_capacity = min(bill / (tariff * 120), area / 90)
    capacity = max(1.0, round(raw_capacity * 2) / 2)
    total_cost = round(capacity * SYSTEM_COSTS[system_type])
    monthly_generation = round(capacity * 120)
    monthly_savings = min(bill, round(monthly_generation * tariff * 0.85))
    annual_savings = monthly_savings * 12
    payback = round(total_cost / annual_savings, 1) if annual_savings else 0

    panels = round(total_cost * 0.54)
    inverter = round(total_cost * 0.18)
    structure = round(total_cost * 0.10)
    electrical = round(total_cost * 0.08)
    installation = round(total_cost * 0.07)
    other = total_cost - panels - inverter - structure - electrical - installation

    return {
        "capacityKw": capacity,
        "totalCost": total_cost,
        "monthlyGenerationKwh": monthly_generation,
        "monthlySavings": monthly_savings,
        "annualSavings": annual_savings,
        "paybackYears": payback,
        "remainingMonthlyBill": max(0, round(bill - monthly_savings)),
        "costBreakdown": {
            "Solar panels": panels,
            "Inverter / system unit": inverter,
            "Mounting structure": structure,
            "Electrical and safety components": electrical,
            "Installation and commissioning": installation,
            "Other applicable charges": other,
        },
        "illustrativeOnly": True,
    }


def main():
    try:
        data = json.load(sys.stdin)
        print(json.dumps(calculate_quote(data), allow_nan=False))
    except (KeyError, TypeError, ValueError, json.JSONDecodeError) as error:
        print(str(error), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
