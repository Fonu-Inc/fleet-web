import type { OnboardingM2mPlan } from "@truckmoov/api/auth";
import {
  describe, expect, it,
} from "vitest";
import {
  annualDiscount, chosenPlan, offeredCycleFor, offeredCycles, sellablePlans, subscriptionPrices,
} from "./subscriptionPlan";

function plan(code: string, prices: {
  monthly?: number; annual?: number;
}): OnboardingM2mPlan {
  return {
    code,
    name: code,
    description: "",
    perDeviceMonthlyNgn: prices.monthly ?? null,
    perDeviceYear1Ngn: prices.annual ?? null,
    perDeviceRenewalNgn: prices.annual ?? null,
    validityDays: 365,
    monthlyValidityDays: 30,
    components: [],
    upcomingComponents: [],
  };
}

const standard = plan(
  "m2m_standard",
  { monthly: 77000 },
);
const advance = plan(
  "m2m_advance",
  { annual: 124000 },
);
const unpriced = plan(
  "m2m_draft",
  {},
);

describe("sellablePlans", () => {
  it("keeps every active plan priced on a cycle, in order", () => {
    expect(sellablePlans([
      standard,
      unpriced,
      advance,
    ]).map(p => p.code)).toEqual([
      "m2m_standard",
      "m2m_advance",
    ]);
  });

  it("is empty before the plans load", () => {
    expect(sellablePlans(undefined)).toEqual([]);
  });
});

describe("chosenPlan", () => {
  const plans = [
    standard,
    advance,
  ];

  it("keeps the picked plan", () => {
    expect(chosenPlan(
      plans,
      "m2m_advance",
    )?.code).toBe("m2m_advance");
  });

  it("falls back to the first sellable plan when nothing or an unsellable plan is picked", () => {
    expect(chosenPlan(
      plans,
      "",
    )?.code).toBe("m2m_standard");
    expect(chosenPlan(
      [
        unpriced,
        advance,
      ],
      "m2m_draft",
    )?.code).toBe("m2m_advance");
  });

  it("is null when no plan is sellable", () => {
    expect(chosenPlan(
      [unpriced],
      "m2m_draft",
    )).toBeNull();
  });
});

describe("cycles per plan", () => {
  it("offers only the cycles a plan is priced on", () => {
    expect(offeredCycles(subscriptionPrices(standard))).toEqual(["monthly"]);
    expect(offeredCycles(subscriptionPrices(advance))).toEqual(["annual"]);
    expect(offeredCycles(subscriptionPrices(plan(
      "both",
      {
        monthly: 1, annual: 2,
      },
    )))).toEqual([
      "monthly",
      "annual",
    ]);
  });

  it("moves to a cycle the plan sells", () => {
    expect(offeredCycleFor(
      ["annual"],
      "monthly",
    )).toBe("annual");
    expect(offeredCycleFor(
      ["monthly"],
      "annual",
    )).toBe("monthly");
    expect(offeredCycleFor(
      [
        "monthly",
        "annual",
      ],
      "monthly",
    )).toBe("monthly");
  });
});

describe("annual discount", () => {
  it("prices the annual cycle after the admin discount and keeps the list price", () => {
    const discounted = {
      ...plan("std", { monthly: 7_000, annual: 60_000 }), annualDiscountPercent: 10, annualPriceNgn: 54_000,
    };
    expect(subscriptionPrices(discounted)).toEqual({ monthly: 7_000, annual: 54_000 });
    expect(annualDiscount(discounted)).toEqual({ fullNgn: 60_000, percent: 10 });
    expect(annualDiscount(plan("std", { annual: 60_000 }))).toBeNull();
  });
});
