import type { OnboardingM2mPlan } from "@truckmoov/api/auth";

/**
 * Customer subscription plans from the onboarding plans API. Each plan sells on every
 * cycle an admin gives it a price for; the applicant picks a plan and a cycle.
 */

export type BillingCycle = "monthly" | "annual";

export const BILLING_CYCLES: Array<{
  value: BillingCycle;
  label: string;
}> = [
  {
    value: "monthly",
    label: "Monthly",
  },
  {
    value: "annual",
    label: "Annual",
  },
];

/** The plan an application falls back to before the plans list loads. */
export const SUBSCRIPTION_PLAN_CODE = "m2m_standard";

export const FLEET_SUBSCRIPTION = {
  name: "Fleet Management Subscription",
  description: "Everything you need to track, secure and manage your vehicle.",
  /** How many inclusions show before "View more". */
  keyFeatureCount: 5,
  /**
   * Shown when a plan lists no components. The tracking device is not part of the plan
   * (Billing final decisions, 16 Dec 2026): it is a one-time purchase.
   */
  features: [
    "Platform licence",
    "MTN SIM and data connectivity",
    "Mobile app and web access",
    "Real-time vehicle tracking",
    "Trip history and route playback",
    "Geofencing and location alerts",
    "Vehicle security and theft alerts",
    "Vehicle maintenance reminders",
    "Reports and analytics",
    "Customer support",
  ],
} as const;

/** The subscription's plan in the onboarding plans list. */
export function subscriptionPlanOf(plans: OnboardingM2mPlan[] | undefined) {
  return plans?.find(plan => plan.code === SUBSCRIPTION_PLAN_CODE) ?? null;
}

/** Active plans an applicant can buy: priced on at least one cycle, in the API's order. */
export function sellablePlans(plans: OnboardingM2mPlan[] | undefined): OnboardingM2mPlan[] {
  return (plans ?? []).filter(plan => offeredCycles(subscriptionPrices(plan)).length > 0);
}

/** The picked plan while it's still sellable, else the first sellable one. */
export function chosenPlan(plans: OnboardingM2mPlan[] | undefined, code: string | null | undefined): OnboardingM2mPlan | null {
  const sellable = sellablePlans(plans);
  return sellable.find(plan => plan.code === code) ?? sellable[0] ?? null;
}

/** First-period price on each cycle; null on a cycle the plan isn't sold on. */
export function subscriptionPrices(plan: OnboardingM2mPlan | null): Record<BillingCycle, number | null> | null {
  return plan
    ? {
        monthly: plan.perDeviceMonthlyNgn,
        annual: plan.annualPriceNgn ?? plan.perDeviceYear1Ngn,
      }
    : null;
}

export type AnnualDiscount = {
  fullNgn: number;
  percent: number;
};

/** The annual list price and discount, when admin set one. */
export function annualDiscount(plan: OnboardingM2mPlan | null): AnnualDiscount | null {
  if (!plan?.annualDiscountPercent || plan.perDeviceYear1Ngn == null)
    return null;
  return {
    fullNgn: plan.perDeviceYear1Ngn,
    percent: plan.annualDiscountPercent,
  };
}

export function offeredCycles(prices: Record<BillingCycle, number | null> | null): BillingCycle[] {
  return prices ? BILLING_CYCLES.map(c => c.value).filter(cycle => prices[cycle] != null) : [];
}

/** The cycle to show: the current one while it's offered, else annual, else monthly. */
export function offeredCycleFor(offered: BillingCycle[], current: BillingCycle): BillingCycle {
  if (offered.length === 0 || offered.includes(current))
    return current;
  return offered.includes("annual") ? "annual" : "monthly";
}

/** "Monthly only" / "Annual only" for a plan sold on one cycle. */
export function singleCycleLabel(cycle: BillingCycle) {
  return cycle === "monthly" ? "Monthly only" : "Annual only";
}

export type PlanInclusion = {
  name: string;
  upcoming: boolean;
};

/** The plan's listed features, upcoming ones flagged; the standard list until the plan has its own. */
export function planInclusions(plan: Pick<OnboardingM2mPlan, "components" | "upcomingComponents"> | null): PlanInclusion[] {
  const upcoming = new Set(plan?.upcomingComponents ?? []);
  const names = plan?.components?.length ? plan.components : [...FLEET_SUBSCRIPTION.features];
  return [
    ...names,
    ...[...upcoming].filter(name => !names.includes(name)),
  ].map(name => ({
    name,
    upcoming: upcoming.has(name),
  }));
}

/** "₦77,000 per month" / "₦128,000 per year". */
export function subscriptionAmountLabel(priceNgn: number, cycle: BillingCycle) {
  return `₦${priceNgn.toLocaleString("en-NG")} per ${cycle === "annual" ? "year" : "month"}`;
}

/** "M2M Standard License, billed monthly"; the subscription's name when the plan is unknown. */
export function subscriptionSummary(cycle: BillingCycle, planName?: string | null) {
  return `${planName || FLEET_SUBSCRIPTION.name}, ${cycle === "annual" ? "billed annually" : "billed monthly"}`;
}

/** A plan that runs a month or less is monthly; anything longer is annual. */
export function cycleOfValidity(validityDays: number | null | undefined): BillingCycle {
  return (validityDays ?? 365) <= 31 ? "monthly" : "annual";
}

/**
 * Old plan names ("M2M Standard License", "Advance M2M License", tier names) on saved
 * invoices and licences all read as the one subscription now; other line names pass through.
 */
export function subscriptionPlanName(name: string) {
  return /advanc|professional|enterprise|premium|standard|starter|basic|m2m|fleet.*subscription/i.test(name)
    ? FLEET_SUBSCRIPTION.name
    : name;
}
