import type { PlanView } from "@truckmoov/api/billing";
import {
  describe, expect, it,
} from "vitest";
import {
  annualFromMonthly, cyclePriceText, discountedAnnualNgn,
} from "@/components/platform/billing/subscriptionPlans";

describe(
  "annual pricing",
  () => {
    it(
      "is twelve monthly payments",
      () => {
        expect(annualFromMonthly(5_000)).toBe(60_000);
      },
    );

    it(
      "takes the discount off at payment and shows it",
      () => {
        expect(discountedAnnualNgn(
          60_000,
          10,
        )).toBe(54_000);
        expect(discountedAnnualNgn(
          60_000,
          null,
        )).toBe(60_000);
        const plan = {
          perDeviceMonthlyNgn: 5_000, perDeviceYear1Ngn: 60_000, annualDiscountPercent: 10,
        } as PlanView;
        expect(cyclePriceText(
          plan,
          "annual",
        )).toBe("₦54,000 per year (10% off ₦60,000)");
        expect(cyclePriceText(
          plan,
          "monthly",
        )).toBe("₦5,000 per month");
      },
    );
  },
);
