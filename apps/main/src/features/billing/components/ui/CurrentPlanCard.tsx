import type { TenantLicence } from "@truckmoov/api/billing";
import { useTenantLicence } from "@truckmoov/api/billing";
import {
  cycleOfValidity, FLEET_SUBSCRIPTION, SUBSCRIPTION_COVERS, subscriptionAmountLabel,
} from "@truckmoov/app-core/apply/subscriptionPlan";
import { subscriptionPeriodState } from "@truckmoov/app-core/utils/time-utils";
import {
  BadgeCheck, CalendarCheck, CalendarClock, Cpu, Package, RefreshCw, Repeat,
} from "lucide-react";
import { Skeleton } from "@/components/shadcn/skeleton";
import { PayLicenceButton } from "@/features/billing/components/ui/PayLicenceDialog";
import { useLicencePurchase } from "@/features/billing/hooks/useLicencePurchase";
import { useAutoRenew } from "@/features/billing/hooks/useSubscriptionLifecycle";
import { formatLongDate } from "@/features/billing/utils/billingHelpers";
import { SectionError } from "@/features/billing/utils/billingShared";

const STATUS_LABEL = {
  active: "Active",
  renewal_open: "Due for renewal",
  expired: "Expired",
} as const;

function Fact({
  icon: Icon, label, value, hint, warn,
}: {
  icon: typeof Cpu; label: string; value: React.ReactNode; hint?: string; warn?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-background/60 p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {" "}
        {label}
      </p>
      <p className="mt-1 text-sm font-medium tabular-nums truncate">{value}</p>
      {hint && <p className={`text-xs mt-0.5 ${warn ? "text-warning" : "text-muted-foreground"}`}>{hint}</p>}
    </div>
  );
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/**
 * The Billing page's current subscription (the design app's `K5s`): SUBSCRIPTION PLAN, the
 * one plan's name, status and amount, then billing cycle, devices, dates, renewal and what
 * it covers. No inclusions block, no cycle badge, no per-device caption (4 December report).
 * Renewal invoices are paid from the Invoices tab.
 */
function PlanBody({ plan }: { plan: TenantLicence }) {
  const autoRenew = useAutoRenew();
  // Matches the switch in SubscriptionLifecycleCard, which treats a missing setting as on.
  const autoRenewOn = autoRenew.data?.data.autoRenew ?? true;
  const cycle = cycleOfValidity(plan.validityDays);
  const annual = cycle === "annual";
  const period = subscriptionPeriodState(
    plan.periodEnd,
    annual ? 30 : 7,
  );
  const daysLeft = period?.daysRemaining ?? plan.daysLeft;
  // Both prices come from the server: what was invoiced, and the admin-set price the next period renews at.
  const renewal = plan.renewalPricePerDeviceNgn;
  const paid = plan.pricePerDeviceNgn;
  const uncovered = plan.devicesInUse != null && plan.devicesInUse > plan.deviceCount ? plan.devicesInUse - plan.deviceCount : 0;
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
              <h3 className="text-2xl font-semibold leading-tight">{FLEET_SUBSCRIPTION.name}</h3>
              {period && plan.paidAt && (
                <div className="inline-flex items-center rounded-full border border-transparent bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground shadow-sm transition-colors">
                  <BadgeCheck className="mr-1 h-3.5 w-3.5" />
                  {STATUS_LABEL[period.status]}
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
          {(renewal ?? paid) != null && (
            <div className="text-right shrink-0 space-y-0.5">
              <p className="text-lg font-semibold tabular-nums tracking-tight text-primary truncate">
                {`${renewal != null ? "Renews at " : ""}${subscriptionAmountLabel(
                  (renewal ?? paid)!,
                  cycle,
                )}`}
              </p>
              <p className="text-xs text-muted-foreground">
                {renewal != null && plan.deviceCount > 1 ? `per device · ${subscriptionAmountLabel(
                  renewal * plan.deviceCount,
                  cycle,
                )} for ${plural(
                  plan.deviceCount,
                  "device",
                )}` : "per device"}
              </p>
              {paid != null && renewal != null && paid !== renewal && (
                <p className="text-xs text-muted-foreground">
                  {`First period paid at ₦${paid.toLocaleString("en-NG")} per device${plan.invoiceNumber ? ` (${plan.invoiceNumber})` : ""}`}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Fact
            icon={Repeat}
            label="Billing cycle"
            value={annual ? "Annual" : "Monthly"}
            hint={annual ? "Billed once a year" : "Billed every month"}
          />
          <Fact
            icon={Cpu}
            label="Devices covered"
            value={plural(
              plan.deviceCount,
              "device",
            )}
            hint={uncovered > 0
              ? `${plan.devicesInUse!.toLocaleString()} on your account · ${uncovered.toLocaleString()} not covered`
              : plan.devicesInUse != null ? `${plan.devicesInUse.toLocaleString()} on your account` : undefined}
            warn={uncovered > 0}
          />
          <Fact
            icon={CalendarCheck}
            label="Started on"
            value={formatLongDate(plan.periodStart)}
            hint={plan.paidAt ? `Paid on ${formatLongDate(plan.paidAt)}` : undefined}
          />
          <Fact
            icon={CalendarClock}
            label={daysLeft < 0 ? "Expired on" : "Expires on"}
            value={formatLongDate(plan.periodEnd)}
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
            value={autoRenewOn ? "Enabled" : "Disabled"}
            hint={autoRenewOn ? "Paid from your wallet when the renewal invoice falls due" : "Automatically renew subscription to keep your devices connected"}
          />
        </div>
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
