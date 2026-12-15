"use client";

import type { BillingCycle } from "@truckmoov/app-core/apply/subscriptionPlan";
import { useQuery } from "@tanstack/react-query";
import { getOnboardingM2mPlansQueryOptions } from "@truckmoov/api/auth";
import {
  BILLING_CYCLES, FLEET_SUBSCRIPTION, sellsMonthly, subscriptionAmountLabel, subscriptionPlanOf, subscriptionPriceNgn,
} from "@truckmoov/app-core/apply/subscriptionPlan";
import { Play } from "lucide-react";
import {
  useEffect, useId, useState,
} from "react";
import { SectionHeading } from "@/features/get-started/components/StepParts";
import {
  CARD_CLASS, LINK_CLASS,
} from "@/features/get-started/utils/getStartedContent";
import { cn } from "@/shared/utils";

function FeatureList({ items }: { items: readonly string[] }) {
  return (
    <ul className="grid gap-x-8 gap-y-1.5 sm:grid-cols-2">
      {items.map(item => (
        <li
          key={item}
          className="flex items-start gap-3 text-sm leading-6 text-muted-foreground"
        >
          <span
            aria-hidden="true"
            className="mt-2.5 size-1.5 shrink-0 rounded-full bg-muted-foreground"
          />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The Subscription Plan section of the details step: the one Fleet Management Subscription,
 * its amount, the Monthly / Annual switch and the inclusions with View more (the design
 * app's `ufe`, in the landing page's styling).
 */
export function SubscriptionPlanSection({
  cycle, onCycleChange,
}: {
  cycle: BillingCycle;
  onCycleChange: (cycle: BillingCycle) => void;
}) {
  const [
    expanded,
    setExpanded,
  ] = useState(false);
  const moreId = useId();
  const plansQuery = useQuery(getOnboardingM2mPlansQueryOptions());
  const plan = subscriptionPlanOf(plansQuery.data?.data.plans);
  const monthly = sellsMonthly(plan);
  const price = subscriptionPriceNgn(
    plan,
    cycle,
  );

  // Monthly is selectable only once the plan has a monthly price; the server refuses it otherwise.
  useEffect(
    () => {
      if (plan && !monthly && cycle === "monthly")
        onCycleChange("annual");
    },
    [
      plan,
      monthly,
      cycle,
      onCycleChange,
    ],
  );
  const keyFeatures = FLEET_SUBSCRIPTION.features.slice(
    0,
    FLEET_SUBSCRIPTION.keyFeatureCount,
  );
  const moreFeatures = FLEET_SUBSCRIPTION.features.slice(FLEET_SUBSCRIPTION.keyFeatureCount);

  return (
    <section aria-label="Subscription Plan">
      <SectionHeading
        title="Subscription Plan"
        description="Select the billing cycle you want to be billed on."
      />
      <div className={CARD_CLASS}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
          <div className="min-w-0">
            <h4 className="text-base font-semibold text-heading">Fleet subscription plan</h4>
            <p className="mt-1 text-sm text-muted-foreground">
              Tracking device, MTN connectivity and platform access to track, secure and manage your vehicle.
            </p>
            <p className="mt-2 text-2xl font-bold text-heading">
              {price == null
                ? (plansQuery.isError ? "Price unavailable" : "Loading price…")
                : subscriptionAmountLabel(
                    price,
                    cycle,
                  )}
            </p>
            {plan && !monthly && (
              <p className="mt-1 text-xs text-muted-foreground">Monthly billing isn't available yet. You'll be billed annually.</p>
            )}
          </div>
          {/* The design always shows the switch; Monthly waits for a monthly price. */}
          <div
            role="radiogroup"
            aria-label="Billing cycle"
            className="relative grid w-fit shrink-0 grid-cols-2 rounded-full border-[0.5px] border-border bg-surface p-0.5"
          >
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full bg-brand-deep transition-transform duration-300 ease-out motion-reduce:transition-none",
                cycle === "annual" && "translate-x-full",
              )}
            />
            {BILLING_CYCLES.map(option => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={cycle === option.value}
                disabled={option.value === "monthly" && !monthly}
                title={option.value === "monthly" && !monthly ? "Monthly billing isn't available yet" : undefined}
                onClick={() => onCycleChange(option.value)}
                className={cn(
                  "relative z-10 h-7 cursor-pointer rounded-full px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                  cycle === option.value ? "text-field-soft" : "text-muted-foreground hover:text-heading",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4">
          <h5 className="mb-2 text-sm font-semibold text-heading">What’s included</h5>
          <FeatureList items={keyFeatures} />
          <div
            id={moreId}
            hidden={!expanded}
            className="mt-1.5"
          >
            <FeatureList items={moreFeatures} />
          </div>
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={moreId}
            className={cn(
              LINK_CLASS,
              "mt-3 inline-flex items-center gap-1.5 text-sm",
            )}
            onClick={() => setExpanded(open => !open)}
          >
            <Play
              className={cn(
                "size-3 shrink-0 fill-current transition-transform",
                expanded && "rotate-90",
              )}
              aria-hidden="true"
            />
            {expanded ? "View less" : "View more"}
          </button>
        </div>
      </div>
    </section>
  );
}
