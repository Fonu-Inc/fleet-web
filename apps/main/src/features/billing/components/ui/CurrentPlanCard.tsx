import type { TenantLicence } from "@truckmoov/api/billing";
import {
  useTenantInvoice, useTenantLicence,
} from "@truckmoov/api/billing";
import {
  cycleOfValidity, subscriptionAmountLabel,
} from "@truckmoov/app-core/apply/subscriptionPlan";
import { subscriptionPeriodState } from "@truckmoov/app-core/utils/time-utils";
import {
  BadgeCheck, BadgeX, CalendarCheck, CalendarClock, Package, RefreshCw, Repeat,
} from "lucide-react";
import { Skeleton } from "@/components/shadcn/skeleton";
import { PayLicenceButton } from "@/features/billing/components/ui/PayLicenceDialog";
import { useLicencePurchase } from "@/features/billing/hooks/useLicencePurchase";
import { useAutoRenewOn } from "@/features/billing/hooks/useSubscriptionLifecycle";
import {
  formatPeriodDate, planBaseName, SUBSCRIPTION_COVERS,
} from "@/features/billing/utils/billingHelpers";
import { SectionError } from "@/features/billing/utils/billingShared";
import {
  RENEWAL_WINDOW_DAYS, renewalNotice,
} from "@/features/billing/utils/renewalNotice";
import {
  AutoRenewalCard, BillingCycleCard, RenewalNotice, RenewSubscriptionCard,
} from "./SubscriptionPlanActions";

function Fact({
  icon: Icon, label, value, hint,
}: {
  icon: typeof Package; label: string; value: React.ReactNode; hint?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-background/60 p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {" "}
        {label}
      </p>
      <p className="mt-1 text-sm font-medium tabular-nums truncate">{value}</p>
      {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
    </div>
  );
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/**
 * The Billing page's current subscription (the design app's `u6r`): SUBSCRIPTION PLAN, the
 * plan's name, Active / Expired badge and price, the renewal notice, five facts, then the
 * Billing Cycle, Renew Subscription and Auto-Renewal rows.
 */
function PlanBody({ plan }: { plan: TenantLicence }) {
  const autoRenew = useAutoRenewOn();
  // Server-issued renewal invoice: plan only, payable inside the renewal window.
  const renewal = useTenantInvoice(plan.renewalInvoiceId ?? "").data?.data;
  const annual = cycleOfValidity(plan.validityDays) === "annual";
  const cycle = annual ? "Annual" : "Monthly";
  const daysLeft = subscriptionPeriodState(
    plan.periodEnd,
    RENEWAL_WINDOW_DAYS,
  )?.daysRemaining ?? plan.daysLeft;
  const tier = planBaseName(plan.planName);
  // ponytail: the licence names these prices per device; under the final model they are the
  // plan's price for the cycle (renewal price first, else what was invoiced).
  const price = plan.renewalPricePerDeviceNgn ?? plan.pricePerDeviceNgn;
  const notice = renewalNotice({
    daysLeft,
    periodEnd: plan.periodEnd,
    autoRenewOn: autoRenew.on,
    graceEndsOn: renewal?.graceEndsOn ?? null,
  });

  return (
    <div
      className="surface-sleek text-card-foreground rounded-2xl border-primary/40 bg-primary/5 overflow-hidden"
      data-testid="current-subscription"
    >
      <div className="h-1.5 w-full bg-primary" />
      <div className="p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">SUBSCRIPTION PLAN</p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <Package className="h-5 w-5" />
              </span>
              <h3 className="text-2xl font-semibold leading-tight">{tier}</h3>
              {plan.paidAt && (
                <div className="inline-flex items-center rounded-full border border-transparent bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground shadow-sm transition-colors">
                  {daysLeft < 0
                    ? <BadgeX className="mr-1 h-3.5 w-3.5" />
                    : <BadgeCheck className="mr-1 h-3.5 w-3.5" />}
                  {daysLeft < 0 ? "Expired" : "Active"}
                </div>
              )}
              {!plan.paidAt && (
                <div className="inline-flex items-center rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-xs font-semibold text-warning">
                  No payment recorded
                </div>
              )}
            </div>
            {!plan.paidAt && <PayLicenceButton />}
          </div>
          <div className="text-right shrink-0">
            <p className="text-lg font-semibold tabular-nums tracking-tight text-primary truncate">
              {price != null ? subscriptionAmountLabel(
                price,
                annual ? "annual" : "monthly",
              ) : "-"}
            </p>
          </div>
        </div>

        {notice && <RenewalNotice notice={notice} />}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Fact
            icon={Repeat}
            label="Billing cycle"
            value={cycle}
            hint={annual ? "Billed once a year" : "Billed every month"}
          />
          <Fact
            icon={CalendarCheck}
            label="Started on"
            value={formatPeriodDate(plan.periodStart)}
            hint={plan.paidAt ? `Paid on ${formatPeriodDate(plan.paidAt)}` : undefined}
          />
          <Fact
            icon={CalendarClock}
            label={daysLeft < 0 ? "Expired on" : "Expires on"}
            value={formatPeriodDate(plan.periodEnd)}
            hint={daysLeft < 0
              ? `${plural(
                Math.abs(daysLeft),
                "day",
              )} ago`
              : `${plural(
                daysLeft,
                "day",
              )} remaining`}
          />
          <Fact
            icon={Package}
            label="Subscription covers"
            value={`${SUBSCRIPTION_COVERS.length} services`}
            hint={SUBSCRIPTION_COVERS.join(", ")}
          />
          <Fact
            icon={RefreshCw}
            label="Auto-Renewal"
            value={autoRenew.on ? "Enabled" : "Disabled"}
            hint="Automatically renew subscription to keep your devices connected"
          />
        </div>

        {daysLeft >= 0 && <BillingCycleCard cycle={cycle} />}
        {!autoRenew.on && (
          <RenewSubscriptionCard
            invoice={renewal}
            planLabel={`${tier} (${cycle})`}
            periodEnd={plan.periodEnd}
          />
        )}
        <AutoRenewalCard />
      </div>
    </div>
  );
}

export function CurrentPlanCard() {
  const licence = useTenantLicence();
  if (licence.isLoading)
    return <Skeleton className="h-56 w-full rounded-2xl" />;
  if (licence.isError) {
    return (
      <SectionError
        message="Could not load your current plan."
        onRetry={() => licence.refetch()}
      />
    );
  }
  const plan = licence.data?.data;
  if (plan)
    return <PlanBody plan={plan} />;
  return <NoLicence />;
}

// The design hides the card until there is a subscription; an account that can buy its first licence still gets the way to pay it.
function NoLicence() {
  const quote = useLicencePurchase();
  if (!quote.data?.data)
    return null;
  return (
    <div
      className="surface-sleek rounded-2xl border border-warning/40 bg-warning/5 p-6 flex flex-wrap items-center justify-between gap-4"
      data-testid="no-licence"
    >
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">SUBSCRIPTION PLAN</p>
        <p className="font-medium">No payment recorded</p>
        <p className="text-sm text-muted-foreground">Pay your licence to activate the account.</p>
      </div>
      <PayLicenceButton />
    </div>
  );
}
