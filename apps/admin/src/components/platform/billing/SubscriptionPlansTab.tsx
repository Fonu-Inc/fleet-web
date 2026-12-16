import type {
  BillingPlanStatusFilter, PlanView,
} from "@truckmoov/api/billing";
import {
  useActivateBillingPlan, useBillingPlans, useDeactivateBillingPlan, useInstallationPrice,
} from "@truckmoov/api/billing";
import {
  CircleCheck, Package, Plus, Search, Wrench,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  formatIsoDate, formatNgn, NO_ENDPOINT,
} from "@/components/platform/billing/billingFormat";
import {
  BillingCard,
  BillingCardBody,
  BillingCardHeader,
  FILTER_TRIGGER,
} from "@/components/platform/billing/billingUi";
import { InstallationPriceCard } from "@/components/platform/billing/InstallationPriceCard";
import { SubscriptionPlanCard } from "@/components/platform/billing/SubscriptionPlanCard";
import {
  SubscriptionPlanDetailsDialog, SubscriptionPlanFormDialog,
} from "@/components/platform/billing/SubscriptionPlanDialogs";
import {
  cyclePriceLabel,
  cyclesLabel,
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
import { KpiTile } from "@/shared/components/ui/KpiTile";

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

  // KPIs count every plan, whatever the search and status filter.
  const allPlans = useBillingPlans({
    params: {
      status: "all", page: 1, limit: PLAN_LIMIT,
    },
  });
  const installation = useInstallationPrice();
  const everyPlan = allPlans.data?.data.items ?? [];
  const cycleCount = (list: PlanView[]) => list.reduce(
    (n, p) => n + offeredCycles(p).length,
    0,
  );
  const priceTile = (ngn: number | null | undefined) => (ngn == null ? NO_ENDPOINT : formatNgn(ngn));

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
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label="Subscription Billing Options"
          value={cycleCount(everyPlan)}
          icon={Package}
          loading={allPlans.isLoading}
        />
        <KpiTile
          label="Active Billing Options"
          value={cycleCount(everyPlan.filter(p => p.isActive))}
          icon={CircleCheck}
          tone="success"
          loading={allPlans.isLoading}
        />
        <KpiTile
          label="Enterprise Installation Price"
          value={priceTile(installation.data?.data.enterpriseNgn)}
          icon={Wrench}
          loading={installation.isLoading}
        />
        <KpiTile
          label="Owner-Operator Installation Price"
          value={priceTile(installation.data?.data.ownerOperatorNgn)}
          icon={Wrench}
          loading={installation.isLoading}
        />
      </div>
      <BillingCard>
        <BillingCardHeader
          icon={Package}
          title="Subscription Plans"
          subtitle="Details and current information for subscription plans."
          description="Each card is one plan. Switch between Monthly and Annual to see its price for each billing cycle."
          action={(
            <div className="flex flex-wrap items-center gap-2">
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
          {!isLoading && !isError && (plans.length > 0
            ? (
                <div
                  className="grid gap-4"
                  data-testid="subscription-plan-cards"
                >
                  {plans.map(plan => (
                    <SubscriptionPlanCard
                      key={plan.code}
                      plan={plan}
                      onView={() => setViewing(plan)}
                      onEdit={() => setForm({
                        open: true, plan,
                      })}
                      onToggle={() => setToggling(plan)}
                    />
                  ))}
                </div>
              )
            : (
                <div className="rounded-2xl border border-border py-10 text-center text-sm text-muted-foreground">
                  {list.debouncedSearch || list.filters.status !== "all" ? "No subscription plans match your search." : "No subscription plans yet."}
                </div>
              ))}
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
                ? `Are you sure you want to deactivate ${toggling.name}? Customers will no longer be able to select it until it is activated again.`
                : `Are you sure you want to activate ${toggling?.name ?? "this plan"}? Customers will be able to select it again.`}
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
