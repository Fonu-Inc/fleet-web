import type {
  BillingLine,
  PaymentBreakdown,
} from "@truckmoov/api/billing";
import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import {
  formatNgn,
  NONE,
} from "@/components/platform/billing/billingFormat";
import {
  CYCLE_LABEL,
  kindNgnOf,
  planLineOf,
  withoutCycle,
} from "@/components/platform/billing/subscriptionPlans";

function Row({
  label, value,
}: {
  label: string; value: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="min-w-0 text-muted-foreground">{label}</dt>
      <dd className="shrink-0 text-right font-medium text-foreground">{value}</dd>
    </div>
  );
}

/** What a quotation or invoice recorded, in the money the API stored. */
export type RecordedCharge = {
  lines: BillingLine[];
  productName: string | null;
  deviceCount: number;
  subtotalNgn: number;
  discountNgn: number;
  taxNgn: number;
  taxRateBp: number;
  totalNgn: number;
  /** A renewal charges the plan only. */
  renewal: boolean;
};

/**
 * The design's onboarding quotation summary (View Quotation and View Invoice):
 * the selected plan and cycle, then each recorded charge, discount, subtotal,
 * VAT and grand total.
 */
export function QuotationSummary({
  charge, title = "Quotation",
}: {
  charge: RecordedCharge; title?: string;
}) {
  const plan = planLineOf(
    charge.lines,
    charge.productName,
  );
  const installation = kindNgnOf(
    charge.lines,
    "installation",
  );
  const devices = kindNgnOf(
    charge.lines,
    "tracking_device",
  );
  const others = charge.lines.filter(l => l.kind === "telecom_master_sim");
  const renewal = !!plan && charge.renewal;
  return (
    <section
      className="rounded-2xl border border-border/70 bg-card/60 p-5 sm:p-6"
      data-testid="onboarding-quotation-summary"
    >
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <div className="mt-4 rounded-xl border border-border/60 bg-muted/20 p-4">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {plan ? "Selected Subscription Plan" : "Subscription Plan"}
        </p>
        {plan
          ? (
              <>
                <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
                  <p className="text-lg font-semibold text-foreground">{plan.name}</p>
                  <p className="text-sm text-muted-foreground">{`License plan price: ${formatNgn(plan.amountNgn)}`}</p>
                </div>
                <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  {renewal
                    ? "Subscription renewal: only the subscription plan is charged. Tracking devices and installation are not charged again."
                    : "The license plan covers the platform licence, SIM and data connectivity. Tracking devices and installation are listed separately below."}
                </p>
              </>
            )
          : (
              <>
                <p className="mt-1 text-lg font-semibold text-foreground">Not charged on this quotation</p>
                <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  The existing subscription plan is not charged again. Only the additional items below are included.
                </p>
              </>
            )}
      </div>
      <dl className="mt-4 space-y-2 text-sm">
        {charge.deviceCount > 0 && !renewal && (
          <Row
            label={`Tracking devices (${charge.deviceCount})`}
            value={devices !== undefined ? formatNgn(devices) : NONE}
          />
        )}
        {plan && (
          <Row
            label={`${withoutCycle(plan.name)} plan`}
            value={formatNgn(plan.amountNgn)}
          />
        )}
        {!renewal && (
          <Row
            label="Installation"
            value={installation !== undefined ? formatNgn(installation) : NONE}
          />
        )}
        {others.map(line => (
          <Row
            key={`${line.kind}-${line.name}`}
            label={`${line.name}${line.quantity > 1 ? ` (${line.quantity} × ${formatNgn(line.unitPriceNgn)})` : ""}`}
            value={formatNgn(line.lineTotalNgn)}
          />
        ))}
        {charge.discountNgn > 0 && (
          <Row
            label="Discount"
            value={`- ${formatNgn(charge.discountNgn)}`}
          />
        )}
        <Row
          label="Subtotal"
          value={formatNgn(charge.subtotalNgn)}
        />
        {charge.taxNgn > 0 && (
          <Row
            label={`VAT${charge.taxRateBp > 0 ? ` (${charge.taxRateBp / 100}%)` : ""}`}
            value={formatNgn(charge.taxNgn)}
          />
        )}
        <div className="flex items-center justify-between gap-4 border-t border-border/60 pt-3">
          <dt className="text-sm font-semibold text-foreground">Grand Total</dt>
          <dd className="text-lg font-bold text-foreground">{formatNgn(charge.totalNgn)}</dd>
        </div>
      </dl>
    </section>
  );
}

/** The design's charge summary in View Payment: plan, devices and installation, then the amount paid. */
export function PaymentChargeSummary({
  breakdown, totalNgn,
}: {
  breakdown: PaymentBreakdown; totalNgn: number;
}) {
  const planCharged = breakdown.devicesNgn > 0;
  const rows: [string, string, string][] = [
    [
      "Subscription plan",
      planCharged ? `${withoutCycle(breakdown.planName)} (${CYCLE_LABEL[breakdown.billingCycle]})` : "Not charged",
      planCharged ? formatNgn(breakdown.devicesNgn) : NONE,
    ],
    [
      "Tracking devices",
      breakdown.trackingDevicesNgn ? `${breakdown.deviceCount} × ${formatNgn(breakdown.trackingDevicePerDeviceNgn)}` : `${breakdown.deviceCount}`,
      breakdown.trackingDevicesNgn ? formatNgn(breakdown.trackingDevicesNgn) : NONE,
    ],
    [
      "Installation",
      breakdown.installationNgn ? "One fee" : "None",
      breakdown.installationNgn ? formatNgn(breakdown.installationNgn) : NONE,
    ],
  ];
  const days = breakdown.validityDays ?? (breakdown.billingCycle === "annual" ? 365 : 30);
  return (
    <div
      className="rounded-xl border border-primary/30 bg-primary/5 p-4"
      data-testid="subscription-charge-summary"
    >
      <dl className="divide-y divide-primary/15">
        {rows.map(([
          label,
          detail,
          amount,
        ]) => (
          <div
            key={label}
            className="flex items-center justify-between gap-3 py-2 first:pt-0"
          >
            <div className="min-w-0">
              <dt className="text-sm font-medium">{label}</dt>
              <dd className="text-xs text-muted-foreground">{detail}</dd>
            </div>
            <dd className="shrink-0 text-sm font-medium">{amount}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-1 flex items-end justify-between border-t border-primary/20 pt-3">
        <span className="text-sm font-medium">Total amount</span>
        <span className="text-lg font-semibold text-primary">{formatNgn(totalNgn)}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {planCharged
          ? `Paid in full. The plan runs for ${days} days and is priced separately from the devices.`
          : "Additional devices only. The customer's subscription plan is already paid and is not charged again."}
      </p>
    </div>
  );
}
