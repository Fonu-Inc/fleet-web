import type { PlanView } from "@truckmoov/api/billing";
import { formatNgn } from "@/components/platform/billing/billingFormat";

export type BillingCycle = "monthly" | "annual";

/** One row of the design's Subscription Plans table: a plan sold monthly or annually. */
export type SubscriptionProduct = {
  key: string;
  plan: PlanView;
  cycle: BillingCycle;
  name: string;
  priceNgn: number;
  validityDays: number;
};

/** A month of service. ponytail: the API has no monthly validity, so the design's 30 days is fixed here. */
export const MONTHLY_VALIDITY_DAYS = 30;

const CYCLE_LABEL: Record<BillingCycle, string> = {
  monthly: "Monthly",
  annual: "Annual",
};

/** Monthly rows first, then annual, as the design lists them. The renewal price has no row. */
export function toSubscriptionProducts(plans: PlanView[]): SubscriptionProduct[] {
  const monthly = plans.flatMap(plan => plan.perDeviceMonthlyNgn == null
    ? []
    : [
        {
          key: `${plan.code}:monthly`,
          plan,
          cycle: "monthly" as const,
          name: `${plan.name} (${CYCLE_LABEL.monthly})`,
          priceNgn: plan.perDeviceMonthlyNgn,
          validityDays: MONTHLY_VALIDITY_DAYS,
        },
      ]);
  const annual = plans.map(plan => ({
    key: `${plan.code}:annual`,
    plan,
    cycle: "annual" as const,
    name: `${plan.name} (${CYCLE_LABEL.annual})`,
    priceNgn: plan.perDeviceYear1Ngn,
    validityDays: plan.validityDays,
  }));
  return [
    ...monthly,
    ...annual,
  ];
}

export function productPrice(p: Pick<SubscriptionProduct, "priceNgn" | "cycle">) {
  return `${formatNgn(p.priceNgn)} per ${p.cycle === "monthly" ? "month" : "year"}`;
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
