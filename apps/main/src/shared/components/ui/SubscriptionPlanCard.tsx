import type {
  BillingCycle, PlanInclusion,
} from "@truckmoov/app-core/apply/subscriptionPlan";
import { useQuery } from "@tanstack/react-query";
import { getOnboardingM2mPlansQueryOptions } from "@truckmoov/api/auth";
import {
  BILLING_CYCLES,
  FLEET_SUBSCRIPTION,
  offeredCycleFor,
  offeredCycles,
  planInclusions,
  singleCycleLabel,
  subscriptionAmountLabel,
  subscriptionPlanOf,
  subscriptionPrices,
} from "@truckmoov/app-core/apply/subscriptionPlan";
import { Play } from "lucide-react";
import {
  useEffect, useId, useState,
} from "react";
import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/utils";

function FeatureList({ items }: { items: PlanInclusion[] }) {
  return (
    <ul className="grid gap-x-8 gap-y-1.5 sm:grid-cols-2">
      {items.map(item => (
        <li
          key={item.name}
          className="flex items-start gap-3 text-sm leading-6 text-muted-foreground"
        >
          <span
            aria-hidden="true"
            className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground"
          />
          <span>
            {item.name}
            {item.upcoming && <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-[11px] font-medium">Coming soon</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The Subscription Plan section (the design app's `ufe`): the one plan, its amount for the
 * chosen billing cycle, the Monthly / Annual switch, and the inclusions with View more.
 */
export function SubscriptionPlanCard({
  cycle, onCycleChange, prices, className,
}: {
  cycle: BillingCycle;
  onCycleChange: (cycle: BillingCycle) => void;
  /** Per-device prices to show instead of the onboarding M2M plan's (null: not sold on that cycle). */
  prices?: Record<BillingCycle, number | null>;
  className?: string;
}) {
  const [
    expanded,
    setExpanded,
  ] = useState(false);
  const moreId = useId();
  const plansQuery = useQuery({
    ...getOnboardingM2mPlansQueryOptions(),
    enabled: !prices,
  });
  const plan = subscriptionPlanOf(plansQuery.data?.data.plans);
  const cyclePrices = prices ?? subscriptionPrices(plan);
  const offered = offeredCycles(cyclePrices);
  const shown = offeredCycleFor(
    offered,
    cycle,
  );
  const price = cyclePrices?.[shown] ?? null;

  useEffect(
    () => {
      if (shown !== cycle)
        onCycleChange(shown);
    },
    [
      shown,
      cycle,
      onCycleChange,
    ],
  );
  const inclusions = planInclusions(plan);
  const keyFeatures = inclusions.slice(
    0,
    FLEET_SUBSCRIPTION.keyFeatureCount,
  );
  const moreFeatures = inclusions.slice(FLEET_SUBSCRIPTION.keyFeatureCount);

  return (
    <section
      aria-label="Subscription Plan"
      className={cn(
        "space-y-5 border-b border-border/60 pb-8",
        className,
      )}
    >
      <div>
        <h3 className="text-base font-semibold text-foreground">Subscription Plan</h3>
        <p className="mt-1 text-sm text-muted-foreground">Select the billing cycle you want to be billed on.</p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
          <div className="min-w-0">
            <h4 className="text-base font-semibold text-foreground">Fleet subscription plan</h4>
            <p className="mt-1 text-sm text-muted-foreground">
              Tracking device, MTN connectivity and platform access to track, secure and manage your vehicle.
            </p>
            <p className="mt-2 text-2xl font-bold text-foreground">
              {price == null
                ? (plansQuery.isError ? "Price unavailable" : "Loading price…")
                : subscriptionAmountLabel(
                    price,
                    shown,
                  )}
            </p>
          </div>
          {offered.length === 1 && (
            <span className="w-fit shrink-0 rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground">{singleCycleLabel(offered[0])}</span>
          )}
          {offered.length > 1 && (
            <div
              role="radiogroup"
              aria-label="Billing cycle"
              className="relative grid w-fit shrink-0 grid-cols-2 rounded-full border border-border bg-background p-0.5"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full border border-primary/30 bg-primary/20 transition-transform duration-300 ease-out motion-reduce:transition-none",
                  shown === "annual" && "translate-x-full",
                )}
              />
              {BILLING_CYCLES.map(option => (
                <Button
                  key={option.value}
                  type="button"
                  role="radio"
                  variant="ghost"
                  aria-checked={shown === option.value}
                  onClick={() => onCycleChange(option.value)}
                  className={cn(
                    "relative z-10 h-7 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    shown === option.value ? "text-foreground dark:text-primary" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          )}
        </div>
        <div className="mt-4">
          <h5 className="mb-2 text-sm font-semibold text-foreground">What’s included</h5>
          <FeatureList items={keyFeatures} />
          <div
            id={moreId}
            hidden={!expanded}
            className="mt-1.5"
          >
            <FeatureList items={moreFeatures} />
          </div>
          <Button
            type="button"
            variant="ghost"
            aria-expanded={expanded}
            aria-controls={moreId}
            className="mt-3 h-auto justify-start gap-1.5 p-0 text-sm font-semibold hover:bg-transparent"
            onClick={() => setExpanded(open => !open)}
          >
            <Play
              className={cn(
                "h-3 w-3 shrink-0 fill-current transition-transform",
                expanded && "rotate-90",
              )}
              aria-hidden="true"
            />
            {expanded ? "View less" : "View more"}
          </Button>
        </div>
      </div>
    </section>
  );
}
