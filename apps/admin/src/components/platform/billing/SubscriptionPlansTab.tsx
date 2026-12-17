import type { ColumnDef } from "@tanstack/react-table";
import type {
  BillingPlanStatusFilter,
  PlanView,
} from "@truckmoov/api/billing";
import {
  useActivateBillingPlan,
  useBillingPlans,
  useDeactivateBillingPlan,
} from "@truckmoov/api/billing";
import {
  CircleCheck,
  CircleOff,
  Eye,
  FilePenLine,
  Package,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { formatNgn } from "@/components/platform/billing/billingFormat";
import {
  BillingCard,
  BillingCardBody,
  BillingCardHeader,
  FILTER_TRIGGER,
  PlanStatusBadge,
} from "@/components/platform/billing/billingUi";
import { DeviceServicePricingCard } from "@/components/platform/billing/DeviceServicePricingCard";
import { StatusToggleDialog } from "@/components/platform/billing/StatusToggleDialog";
import {
  SubscriptionPlanDetailsDialog,
  SubscriptionPlanEditorDialog,
} from "@/components/platform/billing/SubscriptionPlanDialogs";
import { discountedAnnualNgn } from "@/components/platform/billing/subscriptionPlans";
import { useBillingList } from "@/components/platform/billing/useBillingList";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import { Input } from "@/components/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { KpiTile } from "@/shared/components/ui/KpiTile";

const PLAN_LIMIT = 100;

type EditorState = { open: false } | {
  open: true; plan: PlanView | null;
};

const price = (ngn: number | null) => (ngn == null ? "-" : formatNgn(ngn));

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
  // KPIs and "of N" count every plan, whatever the search and status filter.
  const allPlans = useBillingPlans({
    params: {
      status: "all", page: 1, limit: PLAN_LIMIT,
    },
  });
  const activate = useActivateBillingPlan();
  const deactivate = useDeactivateBillingPlan();
  const [
    viewing,
    setViewing,
  ] = useState<PlanView | null>(null);
  const [
    editor,
    setEditor,
  ] = useState<EditorState>({ open: false });
  const [
    toggling,
    setToggling,
  ] = useState<PlanView | null>(null);

  const plans = data?.data.items ?? [];
  const everyPlan = allPlans.data?.data.items ?? [];
  const totalPlans = allPlans.data?.data.total ?? everyPlan.length;
  const hasActiveFilters = !!list.debouncedSearch || list.filters.status !== "all";

  const toggle = (plan: PlanView) =>
    (plan.isActive ? deactivate : activate).mutate(
      { code: plan.code },
      {
        onSuccess: () => toast.success(`${plan.name} ${plan.isActive ? "deactivated" : "activated"}`),
        onError: err => toast.error(err.message),
      },
    );

  const columns: ColumnDef<PlanView>[] = [
    {
      id: "name", header: "Plan Name", meta: { className: "min-w-[220px]" },
      cell: ({ row: { original: p } }) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Package className="h-4 w-4" />
          </div>
          <span className="font-medium">{p.name}</span>
        </div>
      ),
    },
    {
      id: "monthly", header: "Monthly", meta: { className: "font-medium" },
      cell: ({ row: { original: p } }) => price(p.perDeviceMonthlyNgn),
    },
    {
      id: "annual", header: "Annual", meta: { className: "font-medium" },
      cell: ({ row: { original: p } }) => (p.perDeviceYear1Ngn != null && p.annualDiscountPercent
        ? (
            <div>
              <span>
                {formatNgn(discountedAnnualNgn(
                  p.perDeviceYear1Ngn,
                  p.annualDiscountPercent,
                ))}
              </span>
              <span className="block text-xs font-normal text-muted-foreground">
                <s>{formatNgn(p.perDeviceYear1Ngn)}</s>
                {` · ${p.annualDiscountPercent}% off`}
              </span>
            </div>
          )
        : price(p.perDeviceYear1Ngn)),
    },
    {
      id: "status", header: "Status",
      cell: ({ row: { original: p } }) => <PlanStatusBadge plan={p} />,
    },
    {
      id: "actions", header: "Actions", meta: { className: "text-right" },
      cell: ({ row: { original: p } }) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewing(p)}
            aria-label={`View ${p.name}`}
          >
            <Eye className="mr-1.5 h-3.5 w-3.5" />
            View
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEditor({
              open: true, plan: p,
            })}
            aria-label={`Edit ${p.name}`}
          >
            <Pencil className="mr-1.5 h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setToggling(p)}
            aria-label={`${p.isActive ? "Deactivate" : "Activate"} ${p.name}`}
            className={p.isActive ? "text-destructive hover:text-destructive" : "text-success hover:text-success"}
          >
            {p.isActive
              ? (
                  <>
                    <CircleOff className="mr-1.5 h-3.5 w-3.5" />
                    Deactivate
                  </>
                )
              : (
                  <>
                    <CircleCheck className="mr-1.5 h-3.5 w-3.5" />
                    Activate
                  </>
                )}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <KpiTile
          label="Total Plans"
          value={totalPlans}
          icon={Package}
          loading={allPlans.isLoading}
        />
        <KpiTile
          label="Active Plans"
          value={everyPlan.filter(p => p.isActive).length}
          icon={CircleCheck}
          tone="success"
          loading={allPlans.isLoading}
        />
        <KpiTile
          label="Draft Plans"
          value={everyPlan.filter(p => p.isDraft).length}
          icon={FilePenLine}
          tone="warning"
          loading={allPlans.isLoading}
        />
      </div>
      <BillingCard>
        <BillingCardHeader
          icon={Package}
          title="Subscription Plans"
          description="The plans customers can subscribe to, with the monthly and annual price of each."
          action={(
            <Button
              className="shrink-0 rounded-xl"
              onClick={() => setEditor({
                open: true, plan: null,
              })}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Add Subscription Plan
            </Button>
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
              <SelectTrigger
                aria-label="Status"
                className={`${FILTER_TRIGGER} w-[160px] shrink-0`}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border/60">
            <DataTable
              columns={columns}
              data={plans}
              className="min-w-[860px]"
              isLoading={isLoading}
              isError={isError}
              errorMessage={error?.message ?? "Couldn't load subscription plans."}
              onRetry={() => void refetch()}
              hasActiveFilters={hasActiveFilters}
              emptyState="No subscription plans yet."
              filteredEmptyState="No subscription plans match your search."
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {`Showing ${plans.length} of ${totalPlans} subscription plans`}
          </p>
        </BillingCardBody>
      </BillingCard>

      <DeviceServicePricingCard />

      <StatusToggleDialog
        target={toggling?.name ?? null}
        deactivating={!!toggling?.isActive}
        description={toggling?.isActive
          ? "This plan will be marked Inactive. You can activate it again at any time."
          : "This plan will be marked Active."}
        confirmLabel={toggling?.isActive ? "Deactivate plan" : "Activate plan"}
        onConfirm={() => toggling && toggle(toggling)}
        onClose={() => setToggling(null)}
      />
      <SubscriptionPlanDetailsDialog
        plan={viewing}
        onClose={() => setViewing(null)}
      />
      <SubscriptionPlanEditorDialog
        open={editor.open}
        plan={editor.open ? editor.plan : null}
        onClose={() => setEditor({ open: false })}
      />
    </div>
  );
}
