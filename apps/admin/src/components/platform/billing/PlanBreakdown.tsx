import type { LucideIcon } from "lucide-react";
import type { PlanCharge } from "@/components/platform/billing/subscriptionPlans";
import {
  Cpu, Database, KeyRound,
} from "lucide-react";
import {
  formatNgn, NONE,
} from "@/components/platform/billing/billingFormat";
import { CYCLE_LABEL } from "@/components/platform/billing/subscriptionPlans";

/** What the subscription bundles, in the design app's words. */
const PARTS: {
  icon: LucideIcon; name: string; description: string;
}[] = [
  {
    icon: Cpu, name: "Tracking device", description: "The tracking unit supplied for the vehicle.",
  },
  {
    icon: KeyRound, name: "Platform licence", description: "Access to the Fleet Pro platform for the vehicle.",
  },
  {
    icon: Database, name: "SIM", description: "Connectivity that keeps the tracker online.",
  },
  {
    icon: Database, name: "Data connectivity", description: "Connectivity that keeps the tracker online.",
  },
];

const money = (ngn: number | null) => (ngn == null ? NONE : formatNgn(ngn));

function SummaryFact({
  label, children,
}: {
  label: string; children: string;
}) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-medium">{children}</dd>
    </div>
  );
}

/** The design's charge summary and plan breakdown, shared by the quotation, invoice and payment dialogs. */
export function PlanBreakdown({ charge }: { charge: PlanCharge }) {
  const price = money(charge.planPriceNgn);
  const plan = charge.planName
    ? `${charge.planName}${charge.cycle ? ` (${CYCLE_LABEL[charge.cycle]})` : ""} · ${price}`
    : NONE;
  return (
    <>
      <div
        className="rounded-xl border border-primary/30 bg-primary/5 p-4"
        data-testid="subscription-charge-summary"
      >
        <dl className="grid gap-3 sm:grid-cols-3">
          <SummaryFact label="Subscription plan">{plan}</SummaryFact>
          <SummaryFact label="Devices requested">{charge.deviceCount > 0 ? String(charge.deviceCount) : NONE}</SummaryFact>
          <SummaryFact label="Installation">{money(charge.installationNgn)}</SummaryFact>
        </dl>
        <div className="mt-3 flex items-end justify-between border-t border-primary/20 pt-3">
          <span className="text-sm font-medium">Total amount</span>
          <span className="text-lg font-semibold text-primary">{formatNgn(charge.totalNgn)}</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{`Paid in full for ${charge.validityDays ?? NONE} days of the subscription.`}</p>
      </div>
      <div className="space-y-3">
        <div className="rounded-xl border border-border/60">
          <div className="border-b border-border/60 px-4 py-2.5">
            <p className="text-sm font-medium">What makes up this plan</p>
            <p className="text-xs text-muted-foreground">
              {charge.renewal
                ? "A renewal covers the data plan and the platform license. No new device is supplied."
                : "One subscription price. The device comes with its data plan and platform license, these have no separate prices."}
            </p>
          </div>
          <div className="divide-y divide-border/60">
            {PARTS.map(part => (
              <div
                key={part.name}
                className="flex items-start gap-3 px-4 py-3"
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                  <part.icon className="h-4 w-4 text-primary" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{part.name}</p>
                  <p className="text-xs text-muted-foreground">{part.description}</p>
                </div>
                <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">Included</span>
              </div>
            ))}
          </div>
          <div className="border-t border-border/60 px-4 py-3">
            <p className="text-sm font-medium">{`${charge.renewal ? "Renewal" : "Subscription"} price: ${price}`}</p>
            <p className="text-xs text-muted-foreground">
              {charge.renewal
                ? "Charged for another period of data and platform license, no new device supplied."
                : "Everything above is bundled into this one subscription price."}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
