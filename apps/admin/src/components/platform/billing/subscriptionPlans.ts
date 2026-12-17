import type {
  BillingLine,
  PlanFeature,
  PlanView,
} from "@truckmoov/api/billing";
import { formatNgn } from "@/components/platform/billing/billingFormat";

export type BillingCycle = "monthly" | "annual";

export const CYCLE_LABEL: Record<BillingCycle, string> = {
  monthly: "Monthly",
  annual: "Annual",
};

/** Null price: the plan isn't sold on that cycle. */
export function cyclePriceNgn(plan: PlanView, cycle: BillingCycle) {
  return cycle === "monthly" ? plan.perDeviceMonthlyNgn : plan.perDeviceYear1Ngn;
}

/** What a customer pays a year after the annual discount, to the kobo. */
export function discountedAnnualNgn(priceNgn: number, discountPercent: number | null | undefined) {
  return discountPercent ? Math.round(priceNgn * (100 - discountPercent)) / 100 : priceNgn;
}

/** Twelve monthly payments: the annual price when a plan is sold on both cycles. */
export function annualFromMonthly(monthlyNgn: number) {
  return monthlyNgn * 12;
}

/** "Monthly and Annual" / "Annual only" / "Monthly only", in the design's words. */
export function billingCyclesLabel(plan: PlanView) {
  const monthly = plan.perDeviceMonthlyNgn != null;
  const annual = plan.perDeviceYear1Ngn != null;
  if (monthly && annual)
    return "Monthly and Annual";
  return annual ? "Annual only" : "Monthly only";
}

/** "₦5,000 per month" / "₦54,000 per year", or "Not offered". */
export function cyclePriceText(plan: PlanView, cycle: BillingCycle) {
  const price = cyclePriceNgn(
    plan,
    cycle,
  );
  if (price == null)
    return "Not offered";
  if (cycle === "annual" && plan.annualDiscountPercent) {
    return `${formatNgn(discountedAnnualNgn(
      price,
      plan.annualDiscountPercent,
    ))} per year (${plan.annualDiscountPercent}% off ${formatNgn(price)})`;
  }
  return `${formatNgn(price)} per ${cycle === "monthly" ? "month" : "year"}`;
}

/** Names of the plans that list a feature, as the design's "Plans with this feature". */
export function plansWithFeature(name: string, plans: PlanView[]) {
  return plans
    .filter(p => p.components.includes(name) || (p.upcomingComponents ?? []).includes(name))
    .map(p => p.name);
}

/** A plan of 365 days or more is billed annually; anything shorter, monthly. */
export function cycleOfDays(days: number | null): BillingCycle | null {
  if (days == null)
    return null;
  return days >= 365 ? "annual" : "monthly";
}

/** "M2M Standard (Annual)" without the cycle, for the "M2M Standard plan" charge line. */
export function withoutCycle(name: string) {
  return name.replace(
    /\s*\((Monthly|Annual|Annually)\)/gi,
    "",
  );
}

/** "M2M Standard (Annual)": the plan wording the decision record asks for. */
export function planWithCycle(name: string, cycle: BillingCycle | null) {
  const base = withoutCycle(name);
  return cycle ? `${base} (${CYCLE_LABEL[cycle]})` : base;
}

/** A record's plan line, named with its cycle; undefined when the plan isn't charged. */
export function planLineOf(lines: BillingLine[], productName: string | null) {
  const plan = lines.filter(l => l.kind === "plan");
  if (plan.length === 0)
    return undefined;
  return {
    name: planWithCycle(
      productName ?? plan[0].name,
      cycleOfDays(plan[0].validityDays),
    ),
    amountNgn: plan.reduce(
      (sum, l) => sum + l.lineTotalNgn,
      0,
    ),
  };
}

export function kindNgnOf(lines: BillingLine[], kind: BillingLine["kind"]) {
  const matching = lines.filter(l => l.kind === kind);
  return matching.length > 0 ? matching.reduce(
    (sum, l) => sum + l.lineTotalNgn,
    0,
  ) : undefined;
}

/** Category names in the order they first appear in the catalogue. */
export function featureCategories(catalogue: Pick<PlanFeature, "category">[]) {
  return [...new Set(catalogue.map(f => f.category).filter(Boolean))];
}
