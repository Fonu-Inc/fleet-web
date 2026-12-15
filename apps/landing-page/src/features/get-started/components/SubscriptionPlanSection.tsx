"use client";

import type {
  BillingCycle, PlanInclusion,
} from "@truckmoov/app-core/apply/subscriptionPlan";
import { useQuery } from "@tanstack/react-query";
import { getOnboardingM2mPlansQueryOptions } from "@truckmoov/api/auth";
import {
  BILLING_CYCLES,
  chosenPlan,
  FLEET_SUBSCRIPTION,
  offeredCycleFor,
  offeredCycles,
  planInclusions,
  sellablePlans,
  singleCycleLabel,
  subscriptionAmountLabel,
  subscriptionPrices,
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
            className="mt-2.5 size-1.5 shrink-0 rounded-full bg-muted-foreground"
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

function CycleSwitch({
  value, onChange,
}: {
  value: BillingCycle; onChange: (cycle: BillingCycle) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Billing cycle"
      className="relative grid w-fit shrink-0 grid-cols-2 rounded-full border-[0.5px] border-border bg-surface p-0.5"
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full bg-brand-deep transition-transform duration-300 ease-out motion-reduce:transition-none",
          value === "annual" && "translate-x-full",
        )}
      />
      {BILLING_CYCLES.map(option => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={(event) => {
            event.stopPropagation();
            onChange(option.value);
          }}
          className={cn(
            "relative z-10 h-7 cursor-pointer rounded-full px-3 text-xs font-semibold transition-colors",
            value === option.value ? "text-field-soft" : "text-muted-foreground hover:text-heading",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function PlanOption({
  name, description, prices, cycle, onCycleChange, inclusions, selectable, selected, onSelect, pending,
}: {
  name: string;
  description: string;
  prices: Record<BillingCycle, number | null> | null;
  cycle: BillingCycle;
  onCycleChange: (cycle: BillingCycle) => void;
  inclusions: PlanInclusion[];
  selectable: boolean;
  selected: boolean;
  onSelect: () => void;
  pending: string;
}) {
  const [
    expanded,
    setExpanded,
  ] = useState(false);
  const moreId = useId();
  const offered = offeredCycles(prices);
  const shown = offeredCycleFor(
    offered,
    cycle,
  );
  const price = prices?.[shown] ?? null;
  const keyFeatures = inclusions.slice(
    0,
    FLEET_SUBSCRIPTION.keyFeatureCount,
  );
  const moreFeatures = inclusions.slice(FLEET_SUBSCRIPTION.keyFeatureCount);

  return (
    <div
      role={selectable ? "radio" : undefined}
      aria-checked={selectable ? selected : undefined}
      tabIndex={selectable ? 0 : undefined}
      onClick={selectable ? onSelect : undefined}
      onKeyDown={selectable
        ? (event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onSelect();
            }
          }
        : undefined}
      className={cn(
        CARD_CLASS,
        selectable && "cursor-pointer transition-colors",
        selectable && selected && "border-brand ring-2 ring-brand/20",
      )}
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
        <div className="min-w-0">
          <h4 className="text-base font-semibold text-heading">{name}</h4>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          <p className="mt-2 text-2xl font-bold text-heading">
            {price == null
              ? pending
              : subscriptionAmountLabel(
                  price,
                  shown,
                )}
          </p>
        </div>
        {offered.length === 1 && (
          <span className="w-fit shrink-0 rounded-full border-[0.5px] border-border px-3 py-1 text-xs font-semibold text-muted-foreground">{singleCycleLabel(offered[0])}</span>
        )}
        {offered.length > 1 && (
          <CycleSwitch
            value={shown}
            onChange={onCycleChange}
          />
        )}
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
        {moreFeatures.length > 0 && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={moreId}
            className={cn(
              LINK_CLASS,
              "mt-3 inline-flex items-center gap-1.5 text-sm",
            )}
            onClick={(event) => {
              event.stopPropagation();
              setExpanded(open => !open);
            }}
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
        )}
      </div>
    </div>
  );
}

/**
 * The Subscription Plan section of the details step: every plan an applicant can buy, each
 * with its own Monthly / Annual switch and inclusions (main app: SubscriptionPlanCard).
 */
export function SubscriptionPlanSection({
  cycle, onCycleChange, planCode, onPlanChange,
}: {
  cycle: BillingCycle;
  onCycleChange: (cycle: BillingCycle) => void;
  /** The picked plan; the first sellable plan when empty or no longer sold. */
  planCode: string;
  onPlanChange: (code: string) => void;
}) {
  const plansQuery = useQuery(getOnboardingM2mPlansQueryOptions());
  const plans = sellablePlans(plansQuery.data?.data.plans);
  const selected = chosenPlan(
    plans,
    planCode,
  );
  const selectedPrices = subscriptionPrices(selected);
  const shown = offeredCycleFor(
    offeredCycles(selectedPrices),
    cycle,
  );

  useEffect(
    () => {
      if (selectedPrices && shown !== cycle)
        onCycleChange(shown);
    },
    [
      selectedPrices,
      shown,
      cycle,
      onCycleChange,
    ],
  );
  useEffect(
    () => {
      if (selected && selected.code !== planCode)
        onPlanChange(selected.code);
    },
    [
      selected,
      planCode,
      onPlanChange,
    ],
  );

  const pending = plansQuery.isError ? "Price unavailable" : "Loading price…";

  return (
    <section aria-label="Subscription Plan">
      <SectionHeading
        title="Subscription Plan"
        description={plans.length > 1 ? "Choose a plan and the billing cycle you want to be billed on." : "Select the billing cycle you want to be billed on."}
      />
      {plans.length === 0
        ? (
            <PlanOption
              name={FLEET_SUBSCRIPTION.name}
              description="Tracking device, MTN connectivity and platform access to track, secure and manage your vehicle."
              prices={null}
              cycle={cycle}
              onCycleChange={onCycleChange}
              inclusions={planInclusions(null)}
              selectable={false}
              selected
              onSelect={() => {}}
              pending={pending}
            />
          )
        : (
            <div
              role={plans.length > 1 ? "radiogroup" : undefined}
              aria-label={plans.length > 1 ? "Subscription plans" : undefined}
              className="space-y-4"
            >
              {plans.map(plan => (
                <PlanOption
                  key={plan.code}
                  name={plan.name}
                  description={plan.description}
                  prices={subscriptionPrices(plan)}
                  cycle={cycle}
                  onCycleChange={(next) => {
                    onPlanChange(plan.code);
                    onCycleChange(next);
                  }}
                  inclusions={planInclusions(plan)}
                  selectable={plans.length > 1}
                  selected={plan.code === selected?.code}
                  onSelect={() => onPlanChange(plan.code)}
                  pending={pending}
                />
              ))}
            </div>
          )}
    </section>
  );
}
