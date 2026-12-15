import type { PlanView } from "@truckmoov/api/billing";
import { formatNgn } from "@/components/platform/billing/billingFormat";

export type BillingCycle = "monthly" | "annual";

export const CYCLE_LABEL: Record<BillingCycle, string> = {
  monthly: "Monthly",
  annual: "Annual",
};

export function offeredCycles(plan: PlanView): BillingCycle[] {
  const cycles: BillingCycle[] = [];
  if (plan.perDeviceMonthlyNgn != null)
    cycles.push("monthly");
  if (plan.perDeviceYear1Ngn != null)
    cycles.push("annual");
  return cycles;
}

export function cyclePriceNgn(plan: PlanView, cycle: BillingCycle) {
  return cycle === "monthly" ? plan.perDeviceMonthlyNgn : plan.perDeviceYear1Ngn;
}

export function cycleValidityDays(plan: PlanView, cycle: BillingCycle) {
  return cycle === "monthly" ? plan.monthlyValidityDays : plan.validityDays;
}

/** "₦77,000 per month" / "₦77,000 per year"; "-" when the plan isn't sold on the cycle. */
export function cyclePriceLabel(plan: PlanView, cycle: BillingCycle) {
  const price = cyclePriceNgn(
    plan,
    cycle,
  );
  return price == null ? "-" : `${formatNgn(price)} per ${cycle === "monthly" ? "month" : "year"}`;
}

/** "Monthly and Annual" / "Monthly only" / "Annual only". */
export function cyclesLabel(plan: PlanView) {
  const cycles = offeredCycles(plan);
  if (cycles.length === 2)
    return "Monthly and Annual";
  return cycles.length === 1 ? `${CYCLE_LABEL[cycles[0]]} only` : "Not priced";
}

export function isUpcoming(plan: PlanView, feature: string) {
  return plan.upcomingComponents?.includes(feature) ?? false;
}

export type PlanCharge = {
  deviceCount: number;
  perDeviceNgn: number | null;
  totalNgn: number | null;
  productName: string | null;
  validityDays: number | null;
};

/** A record's charge from its plan line (quotations and invoices carry their lines). */
export function chargeFromLines(
  lines: {
    kind: string; name: string; quantity: number; unitPriceNgn: number; lineTotalNgn: number; validityDays: number | null;
  }[],
  fallback: {
    deviceCount: number; productName: string | null;
  },
): PlanCharge {
  const plan = lines.find(l => l.kind === "plan");
  return plan
    ? {
        deviceCount: plan.quantity,
        perDeviceNgn: plan.unitPriceNgn,
        totalNgn: plan.lineTotalNgn,
        productName: fallback.productName ?? plan.name,
        validityDays: plan.validityDays,
      }
    : {
        deviceCount: fallback.deviceCount,
        perDeviceNgn: null,
        totalNgn: null,
        productName: fallback.productName,
        validityDays: null,
      };
}
