import type { PlanView } from "@truckmoov/api/billing";
import type { BillingCycle } from "@/components/platform/billing/subscriptionPlans";
import {
  Eye, Pencil, Power,
} from "lucide-react";
import { useState } from "react";
import { formatIsoDateTime } from "@/components/platform/billing/billingFormat";
import { PlanStatusBadge } from "@/components/platform/billing/billingUi";
import {
  CYCLE_LABEL,
  cyclePriceLabel,
  offeredCycles,
} from "@/components/platform/billing/subscriptionPlans";
import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/utils";

const CYCLES: BillingCycle[] = [
  "monthly",
  "annual",
];

function cycleLine(plan: PlanView, cycle: BillingCycle) {
  return cycle === "monthly"
    ? `Monthly (${plan.monthlyValidityDays} days)`
    : `Annually (${plan.validityDays} days)`;
}

/** The design's plan card: price for the chosen cycle, what's included, and the plan's actions. */
export function SubscriptionPlanCard({
  plan, onView, onEdit, onToggle,
}: {
  plan: PlanView;
  onView: () => void;
  onEdit: () => void;
  onToggle: () => void;
}) {
  const offered = offeredCycles(plan);
  const [
    cycle,
    setCycle,
  ] = useState<BillingCycle>(offered[0] ?? "monthly");

  return (
    <article
      data-testid="subscription-plan-card"
      className="flex flex-col rounded-2xl border border-border bg-card p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-base font-semibold text-foreground">{plan.name}</h4>
            <PlanStatusBadge isActive={plan.isActive} />
          </div>
          {plan.description && <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>}
          <p
            className="mt-2 truncate text-2xl font-bold text-foreground"
            data-testid="subscription-plan-price"
          >
            {cyclePriceLabel(
              plan,
              cycle,
            )}
          </p>
          <p className="mt-0.5 text-sm font-medium text-muted-foreground">
            {cycleLine(
              plan,
              cycle,
            )}
          </p>
        </div>
        <div
          role="radiogroup"
          aria-label="Billing cycle"
          className="relative grid w-fit shrink-0 grid-cols-2 rounded-full border border-border bg-background p-0.5"
        >
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full border border-primary/30 bg-primary/20 transition-transform duration-300 ease-out motion-reduce:transition-none",
              cycle === "annual" && "translate-x-full",
            )}
          />
          {CYCLES.map(c => (
            <Button
              key={c}
              type="button"
              role="radio"
              variant="ghost"
              aria-checked={cycle === c}
              // A plan not sold on a cycle can't switch to it.
              disabled={!offered.includes(c)}
              onClick={() => setCycle(c)}
              className={cn(
                "py-2 relative z-10 h-7 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                cycle === c ? "text-foreground dark:text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {CYCLE_LABEL[c]}
            </Button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex-1">
        <h5 className="mb-2 text-sm font-semibold text-foreground">What’s included</h5>
        <ul className="grid gap-x-8 gap-y-1.5 sm:grid-cols-2">
          {plan.components.map(feature => (
            <li
              key={feature}
              className="flex items-start gap-3 text-sm leading-6 text-muted-foreground"
            >
              <span
                aria-hidden="true"
                className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground"
              />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
        <p className="text-xs text-muted-foreground">{`Last updated ${formatIsoDateTime(plan.updatedAt)}`}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={onView}
          >
            <Eye className="mr-1.5 h-4 w-4" />
            View
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={onEdit}
          >
            <Pencil className="mr-1.5 h-4 w-4" />
            Edit
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={onToggle}
          >
            <Power className={cn(
              "mr-1.5 h-4 w-4",
              plan.isActive ? "text-destructive" : "text-success",
            )}
            />
            {plan.isActive ? "Deactivate" : "Activate"}
          </Button>
        </div>
      </div>
    </article>
  );
}
