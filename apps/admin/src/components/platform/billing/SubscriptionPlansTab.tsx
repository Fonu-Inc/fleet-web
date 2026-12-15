import type {
  BillingPlanStatusFilter, PlanView,
} from "@truckmoov/api/billing";
import type { BillingCycle } from "@/components/platform/billing/subscriptionPlans";
import {
  useActivateBillingPlan, useBillingPlans, useDeactivateBillingPlan,
} from "@truckmoov/api/billing";
import {
  Eye, Package, Pencil, Plus, Power, Search,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { formatIsoDate } from "@/components/platform/billing/billingFormat";
import {
  BillingCard,
  BillingCardBody,
  BillingCardHeader,
  FILTER_TRIGGER,
  PlanStatusBadge,
} from "@/components/platform/billing/billingUi";
import { InstallationPriceCard } from "@/components/platform/billing/InstallationPriceCard";
import {
  SubscriptionPlanDetailsDialog, SubscriptionPlanFormDialog,
} from "@/components/platform/billing/SubscriptionPlanDialogs";
import {
  CYCLE_LABEL,
  cyclePriceLabel,
  cyclesLabel,
  cycleValidityDays,
  isUpcoming,
  offeredCycles,
} from "@/components/platform/billing/subscriptionPlans";
import { useBillingList } from "@/components/platform/billing/useBillingList";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/shadcn/alert-dialog";
import { Button } from "@/components/shadcn/button";
import { ExportButton } from "@/components/shadcn/export-button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import { cn } from "@/lib/utils";

const PLAN_LIMIT = 100;

const EXPORT_COLUMNS = [
  {
    header: "Subscription Plan", accessor: "name" as const,
  },
  {
    header: "Billing Cycles", accessor: (p: PlanView) => cyclesLabel(p),
  },
  {
    header: "Monthly Price", accessor: (p: PlanView) => cyclePriceLabel(
      p,
      "monthly",
    ),
  },
  {
    header: "Annual Price", accessor: (p: PlanView) => cyclePriceLabel(
      p,
      "annual",
    ),
  },
  {
    header: "Status", accessor: (p: PlanView) => (p.isActive ? "Active" : "Inactive"),
  },
  {
    header: "Last Updated", accessor: (p: PlanView) => formatIsoDate(p.updatedAt),
  },
];

function CycleToggle({
  value, onChange,
}: {
  value: BillingCycle; onChange: (cycle: BillingCycle) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Billing cycle"
      className="relative grid w-fit shrink-0 grid-cols-2 rounded-full border border-border bg-background p-0.5"
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full border border-primary/30 bg-primary/20 transition-transform duration-300 ease-out motion-reduce:transition-none",
          value === "annual" && "translate-x-full",
        )}
      />
      {([
        "monthly",
        "annual",
      ] as const).map(cycle => (
        <Button
          key={cycle}
          type="button"
          role="radio"
          variant="ghost"
          aria-checked={value === cycle}
          onClick={() => onChange(cycle)}
          className={cn(
            "relative z-10 h-7 rounded-full px-3 text-xs font-semibold transition-colors",
            value === cycle ? "text-foreground dark:text-primary" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {CYCLE_LABEL[cycle]}
        </Button>
      ))}
    </div>
  );
}

function PlanCard({
  plan, onView, onEdit, onToggle,
}: {
  plan: PlanView;
  onView: () => void;
  onEdit: () => void;
  onToggle: () => void;
}) {
  const offered = offeredCycles(plan);
  const [
    picked,
    setPicked,
  ] = useState<BillingCycle>("monthly");
  const cycle = offered.includes(picked) ? picked : (offered[0] ?? "annual");

  return (
    <article className="flex flex-col rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-base font-semibold text-foreground">{plan.name}</h4>
            <PlanStatusBadge isActive={plan.isActive} />
          </div>
          {plan.description && <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>}
          <p className="mt-2 truncate text-2xl font-bold text-foreground">
            {cyclePriceLabel(
              plan,
              cycle,
            )}
          </p>
          <p className="mt-0.5 text-sm font-medium text-muted-foreground">
            {`${CYCLE_LABEL[cycle]} (${cycleValidityDays(
              plan,
              cycle,
            )} days)`}
          </p>
        </div>
        {offered.length === 2
          ? (
              <CycleToggle
                value={cycle}
                onChange={setPicked}
              />
            )
          : <span className="w-fit shrink-0 rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground">{cyclesLabel(plan)}</span>}
      </div>

      <div className="mt-4 flex-1">
        <h5 className="mb-2 text-sm font-semibold text-foreground">What’s included</h5>
        {plan.components.length === 0
          ? <p className="text-sm text-muted-foreground">No features listed yet.</p>
          : (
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
                    <span>
                      {feature}
                      {isUpcoming(
                        plan,
                        feature,
                      ) && <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-[11px] font-medium">Coming soon</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
        <p className="text-xs text-muted-foreground">{`Last updated ${formatIsoDate(plan.updatedAt)}`}</p>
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
            <Power className={plan.isActive ? "mr-1.5 h-4 w-4 text-destructive" : "mr-1.5 h-4 w-4 text-success"} />
            {plan.isActive ? "Deactivate" : "Activate"}
          </Button>
        </div>
      </div>
    </article>
  );
}

type FormState = { open: false } | {
  open: true; plan: PlanView | null;
};

export function SubscriptionPlansTab() {
  const list = useBillingList<{ status: BillingPlanStatusFilter }>({ status: "all" });
  const {
    data, isLoading, isError, error, refetch,
  } = useBillingPlans({
    params: {
      q: list.debouncedSearch || undefined,
      status: list.filters.status,
      page: 1,
      limit: PLAN_LIMIT,
    },
  });
  const activate = useActivateBillingPlan();
  const deactivate = useDeactivateBillingPlan();
  const [
    viewing,
    setViewing,
  ] = useState<PlanView | null>(null);
  const [
    form,
    setForm,
  ] = useState<FormState>({ open: false });
  const [
    toggling,
    setToggling,
  ] = useState<PlanView | null>(null);

  const plans = data?.data.items ?? [];
  const total = data?.data.total ?? plans.length;

  const toggle = (plan: PlanView) =>
    (plan.isActive ? deactivate : activate).mutate(
      { code: plan.code },
      {
        onSuccess: () => toast.success(`${plan.name} ${plan.isActive ? "deactivated" : "activated"}`),
        onError: err => toast.error(err.message),
      },
    );

  return (
    <div className="space-y-4">
      <BillingCard>
        <BillingCardHeader
          icon={Package}
          title="Subscription Plans"
          subtitle="Details and current information for subscription plans."
          description="Each card is one plan. Switch between Monthly and Annual to see its price for each billing cycle."
          action={(
            <div className="flex shrink-0 items-center gap-2">
              <ExportButton
                rows={plans}
                filename="subscription-plans"
                columns={EXPORT_COLUMNS}
              />
              <Button
                className="rounded-xl"
                onClick={() => setForm({
                  open: true, plan: null,
                })}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Add Subscription Plan
              </Button>
            </div>
          )}
        />
        <BillingCardBody>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={list.search}
                onChange={e => list.setSearch(e.target.value)}
                placeholder="Search subscription plans..."
                className="rounded-xl pl-9"
              />
            </div>
            <Select
              value={list.filters.status}
              onValueChange={v => list.setFilter(
                "status",
                v as BillingPlanStatusFilter,
              )}
            >
              <SelectTrigger className={`${FILTER_TRIGGER} w-[160px]`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isLoading && <Skeleton className="h-64 w-full rounded-2xl" />}
          {isError && (
            <div className="flex flex-col items-center gap-3 py-10 text-center text-sm text-muted-foreground">
              <p>{error?.message ?? "Couldn't load subscription plans."}</p>
              <Button
                variant="outline"
                className="rounded-xl"
                onClick={() => void refetch()}
              >
                Try again
              </Button>
            </div>
          )}
          {!isLoading && !isError && (
            <div className={cn(
              "grid gap-4",
              plans.length > 1 && "lg:grid-cols-2",
            )}
            >
              {plans.map(plan => (
                <PlanCard
                  key={plan.code}
                  plan={plan}
                  onView={() => setViewing(plan)}
                  onEdit={() => setForm({
                    open: true, plan,
                  })}
                  onToggle={() => setToggling(plan)}
                />
              ))}
              {plans.length === 0 && (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  {list.debouncedSearch || list.filters.status !== "all" ? "No subscription plans match your search." : "No subscription plans yet."}
                </p>
              )}
            </div>
          )}
          {!isLoading && plans.length > 0 && (
            <Label className="text-xs text-muted-foreground">
              {`Showing ${plans.length} of ${total} subscription plans`}
            </Label>
          )}
        </BillingCardBody>
      </BillingCard>

      <InstallationPriceCard />

      <AlertDialog
        open={!!toggling}
        onOpenChange={o => !o && setToggling(null)}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{toggling?.isActive ? "Deactivate this plan?" : "Activate this plan?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {toggling?.isActive
                ? `Customers won't be able to select ${toggling.name} until it's activated again.`
                : `${toggling?.name ?? "This plan"} will be available for customers to select again.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={toggling?.isActive ? "rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90" : "rounded-xl"}
              onClick={() => toggling && toggle(toggling)}
            >
              {toggling?.isActive ? "Yes, deactivate" : "Yes, activate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <SubscriptionPlanDetailsDialog
        plan={viewing}
        onClose={() => setViewing(null)}
        onEdit={(plan) => {
          setViewing(null);
          setForm({
            open: true, plan,
          });
        }}
      />
      <SubscriptionPlanFormDialog
        open={form.open}
        plan={form.open ? form.plan : null}
        onClose={() => setForm({ open: false })}
      />
    </div>
  );
}
