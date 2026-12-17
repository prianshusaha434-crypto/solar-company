import unittest

from backend.estimate import calculate_quote


class QuoteEstimateTests(unittest.TestCase):
    def test_builds_cost_breakdown_that_matches_total(self):
        estimate = calculate_quote({
            "propertyType": "Residential",
            "systemType": "On-Grid Solar",
            "monthlyBill": 4500,
            "roofArea": 500,
        })

        self.assertEqual(estimate["capacityKw"], 4.5)
        self.assertEqual(estimate["totalCost"], 247500)
        self.assertEqual(sum(estimate["costBreakdown"].values()), estimate["totalCost"])
        self.assertTrue(estimate["illustrativeOnly"])

    def test_cost_and_savings_depend_on_property_and_system(self):
        estimate = calculate_quote({
            "propertyType": "Commercial",
            "systemType": "Hybrid Solar",
            "monthlyBill": 9000,
            "roofArea": 900,
        })

        self.assertEqual(estimate["capacityKw"], 8.5)
        self.assertEqual(estimate["totalCost"], 637500)
        self.assertGreater(estimate["monthlySavings"], 0)
        self.assertEqual(estimate["remainingMonthlyBill"], 9000 - estimate["monthlySavings"])


if __name__ == "__main__":
    unittest.main()
