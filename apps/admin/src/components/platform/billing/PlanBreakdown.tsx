import type { LucideIcon } from "lucide-react";
import type { PlanCharge } from "@/components/platform/billing/subscriptionPlans";
import {
  Cpu, Database, KeyRound,
} from "lucide-react";
import { formatNgn } from "@/components/platform/billing/billingFormat";

/** What the subscription bundles, in the design app's words. */
const PARTS: {
  icon: LucideIcon; name: string; description: string;
}[] = [
  {
    icon: Cpu, name: "Tracking device", description: "The tracking unit supplied for the vehicle.",
  },
  {
    icon: KeyRound, name: "Platform licence", description: "Access to the FleetPro platform for the vehicle.",
  },
  {
    icon: Database, name: "SIM", description: "Connectivity that keeps the tracker online.",
  },
  {
    icon: Database, name: "Data connectivity", description: "Connectivity that keeps the tracker online.",
  },
];

/** The design's "Devices requested" box and its plan breakdown, shared by the quotation, invoice and payment dialogs. */
export function PlanBreakdown({ charge }: { charge: PlanCharge }) {
  const price = charge.perDeviceNgn === null ? "-" : formatNgn(charge.perDeviceNgn);
  return (
    <>
      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Devices requested</p>
        <p className="mt-1 text-lg font-semibold">
          {charge.deviceCount > 1 ? `${charge.deviceCount} × ${price} = ` : "Subscription: "}
          <span className="text-primary">{charge.totalNgn === null ? "-" : formatNgn(charge.totalNgn)}</span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {`${charge.productName ?? "-"} covers the account for ${charge.validityDays ?? "-"} days.`}
        </p>
      </div>
      <div className="space-y-3">
        <div className="rounded-xl border border-border/60">
          <div className="border-b border-border/60 px-4 py-2.5">
            <p className="text-sm font-medium">What makes up this plan</p>
            <p className="text-xs text-muted-foreground">One price for the account. Devices come with their data plan and platform licence; these have no separate prices.</p>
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
            <p className="text-sm font-medium">{`Subscription price: ${price}`}</p>
            <p className="text-xs text-muted-foreground">Everything above is bundled into this one price.</p>
          </div>
        </div>
      </div>
    </>
  );
}
