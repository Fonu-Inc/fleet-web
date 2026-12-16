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

/** What the design's charge summary shows for a quotation, invoice or payment. */
export type PlanCharge = {
  planName: string | null;
  cycle: BillingCycle | null;
  planPriceNgn: number | null;
  deviceCount: number;
  installationNgn: number | null;
  totalNgn: number;
  validityDays: number | null;
  renewal: boolean;
};

type ChargeLine = {
  kind: string; name: string; lineTotalNgn: number; validityDays: number | null;
};

/** A plan of 365 days or more is billed annually; anything shorter, monthly. */
export function cycleOfDays(days: number | null): BillingCycle | null {
  if (days == null)
    return null;
  return days >= 365 ? "annual" : "monthly";
}

/** A record's charge from its lines (quotations and invoices carry their lines). */
export function chargeFromLines(
  lines: ChargeLine[],
  record: {
    deviceCount: number; productName: string | null; totalNgn: number;
  },
  renewal = false,
): PlanCharge {
  const plan = lines.find(l => l.kind === "plan");
  const installation = lines.filter(l => l.kind === "installation");
  return {
    planName: record.productName ?? plan?.name ?? null,
    cycle: cycleOfDays(plan?.validityDays ?? null),
    planPriceNgn: plan?.lineTotalNgn ?? null,
    deviceCount: record.deviceCount,
    installationNgn: installation.length > 0 ? installation.reduce(
      (sum, l) => sum + l.lineTotalNgn,
      0,
    ) : null,
    totalNgn: record.totalNgn,
    validityDays: plan?.validityDays ?? null,
    renewal,
  };
}
