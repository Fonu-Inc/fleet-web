"use client";

import type {
  AnnualDiscount, BillingCycle, PlanInclusion,
} from "@truckmoov/app-core/apply/subscriptionPlan";
import { useQuery } from "@tanstack/react-query";
import { getOnboardingM2mPlansQueryOptions } from "@truckmoov/api/auth";
import {
  annualDiscount, BILLING_CYCLES, chosenPlan, FLEET_SUBSCRIPTION, offeredCycleFor, offeredCycles, planInclusions, sellablePlans, singleCycleLabel, subscriptionPrices,
} from "@truckmoov/app-core/apply/subscriptionPlan";
import {
  Car,
  ChartColumn,
  Check,
  ChevronDown,
  Info,
} from "lucide-react";
import {
  useEffect, useId, useState,
} from "react";
import { SectionHeading } from "@/features/get-started/components/StepParts";
import { formatCurrency } from "@/features/get-started/utils/formatCurrency";
import { CARD_CLASS } from "@/features/get-started/utils/getStartedContent";
import { cn } from "@/shared/utils";

function FeatureList({ items }: { items: PlanInclusion[] }) {
  return (
    <ul className="grid gap-y-3">
      {items.map(item => (
        <li
          key={item.name}
          className="flex items-start gap-3 text-sm leading-5 text-muted-foreground"
        >
          <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-deep">
            <Check
              className="size-3"
              aria-hidden="true"
            />
          </span>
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
          onClick={() => onChange(option.value)}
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
  name, description, prices, discount, cycle, inclusions, icon: Icon, selectable, selected, onSelect, pending,
}: {
  name: string;
  description: string;
  prices: Record<BillingCycle, number | null> | null;
  discount: AnnualDiscount | null;
  cycle: BillingCycle;
  inclusions: PlanInclusion[];
  icon: typeof Car;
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
  const price = prices?.[cycle] ?? null;
  const keyFeatures = inclusions.slice(
    0,
    FLEET_SUBSCRIPTION.keyFeatureCount,
  );
  const moreFeatures = inclusions.slice(FLEET_SUBSCRIPTION.keyFeatureCount);

  return (
    <div
      className={cn(
        CARD_CLASS,
        "relative self-start transition-colors",
        selected ? "border-brand ring-1 ring-brand/30" : "hover:border-brand/50",
      )}
    >
      <button
        type="button"
        role={selectable ? "radio" : undefined}
        aria-checked={selectable ? selected : undefined}
        aria-label={name}
        disabled={!selectable}
        onClick={onSelect}
        className="w-full cursor-pointer rounded-xl text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default"
      >
        <div className="flex items-start justify-between gap-4">
          <span className="flex size-9 items-center justify-center rounded-xl bg-brand-tint text-brand-deep">
            <Icon
              className="size-4"
              aria-hidden="true"
            />
          </span>
          <span className={cn(
            "flex size-5 shrink-0 items-center justify-center rounded-full border",
            selected ? "border-brand-deep bg-brand-deep text-field-soft" : "border-muted-foreground/40 bg-background",
          )}
          >
            {selected && (
              <Check
                className="size-3"
                aria-hidden="true"
              />
            )}
          </span>
        </div>
        <h4 className="mt-4 text-base font-semibold text-heading">{name}</h4>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        <p className="mt-4 text-2xl font-bold tracking-tight text-heading">
          {price != null
            ? `${formatCurrency(price)}/${cycle === "annual" ? "year" : "month"}`
            : offered.length === 1
              ? singleCycleLabel(offered[0])
              : pending}
        </p>
        {discount && cycle === "annual" && price != null && (
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <s>{formatCurrency(discount.fullNgn)}</s>
            <span className="rounded-full bg-brand-tint text-brand-deep px-2 py-0.5 text-xs font-semibold">
              {`Save ${discount.percent}%`}
            </span>
          </p>
        )}
      </button>
      <div className="mt-5 border-t border-border pt-5">
        <h4 className="mb-4 text-sm font-semibold text-heading">What’s included</h4>
        <FeatureList items={keyFeatures} />
        <div
          id={moreId}
          hidden={!expanded}
          className="mt-3"
        >
          <FeatureList items={moreFeatures} />
        </div>
        {moreFeatures.length > 0 && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={moreId}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-heading"
            onClick={() => setExpanded(open => !open)}
          >
            {expanded ? "View less" : "View all features"}
            <ChevronDown
              className={cn(
                "size-3.5 transition-transform",
                expanded && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * The Subscription Plan section of the details step: one Monthly / Annual switch for every
 * plan an applicant can buy, the plans side by side, and the note that the tracking device
 * is not part of the plan (main app: SubscriptionPlanCard).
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
  const devicePrice = plansQuery.data?.data.trackingDeviceNgn;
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

  // A plan sold on one cycle only: switching to the other cycle moves to a plan sold on it.
  function changeCycle(next: BillingCycle) {
    if (selected && subscriptionPrices(selected)?.[next] == null) {
      const other = plans.find(plan => subscriptionPrices(plan)?.[next] != null);
      if (!other)
        return;
      onPlanChange(other.code);
    }
    onCycleChange(next);
  }

  const visiblePlans = plans.filter(plan => subscriptionPrices(plan)?.[shown] != null);
  const pending = plansQuery.isError ? "Price unavailable" : "Loading price…";

  return (
    <section aria-label="Subscription Plan">
      <SectionHeading
        title="Subscription Plan"
        description="Choose your billing cycle and license plan."
        action={(
          <CycleSwitch
            value={shown}
            onChange={changeCycle}
          />
        )}
      />
      <div
        role={visiblePlans.length > 1 ? "radiogroup" : undefined}
        aria-label={visiblePlans.length > 1 ? "License plan" : undefined}
        className="grid gap-4 sm:grid-cols-2"
      >
        {plans.length === 0
          ? (
              <PlanOption
                name={FLEET_SUBSCRIPTION.name}
                description="Platform licence, data and SIM connectivity to track, secure and manage your vehicle."
                prices={null}
                discount={null}
                cycle={shown}
                inclusions={planInclusions(null)}
                icon={Car}
                selectable={false}
                selected
                onSelect={() => {}}
                pending={pending}
              />
            )
          : visiblePlans.map(plan => (
              <PlanOption
                key={plan.code}
                name={plan.name}
                description={plan.description}
                prices={subscriptionPrices(plan)}
                discount={annualDiscount(plan)}
                cycle={shown}
                inclusions={planInclusions(plan)}
                icon={plans.indexOf(plan) === 0 ? Car : ChartColumn}
                selectable={visiblePlans.length > 1}
                selected={plan.code === selected?.code}
                onSelect={() => onPlanChange(plan.code)}
                pending={pending}
              />
            ))}
      </div>
      <p className="mt-5 flex items-start gap-2.5 text-sm text-muted-foreground">
        <Info
          className="mt-0.5 size-4 shrink-0 text-brand-deep"
          aria-hidden="true"
        />
        <span>
          The license plan does not include the tracking device. Each device is a one-time purchase of
          {" "}
          <span className="font-semibold text-heading">{devicePrice != null ? formatCurrency(devicePrice) : "-"}</span>
          .
        </span>
      </p>
    </section>
  );
}
