import type { ColumnDef } from "@tanstack/react-table";
import type { BillingPlanStatusFilter } from "@truckmoov/api/billing";
import type { SubscriptionProduct } from "@/components/platform/billing/subscriptionPlans";
import {
  useActivateBillingPlan, useBillingPlans, useDeactivateBillingPlan,
} from "@truckmoov/api/billing";
import {
  Eye, Package, Pencil, Power, Search,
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
  RowIcon,
} from "@/components/platform/billing/billingUi";
import { InstallationPriceCard } from "@/components/platform/billing/InstallationPriceCard";
import {
  SubscriptionPlanDetailsDialog, SubscriptionPlanEditDialog,
} from "@/components/platform/billing/SubscriptionPlanDialogs";
import {
  productPrice, toSubscriptionProducts,
} from "@/components/platform/billing/subscriptionPlans";
import { useBillingList } from "@/components/platform/billing/useBillingList";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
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
import { TooltipWrapper } from "@/components/shadcn/tooltip-wrapper";

// Every plan fits on one page, so the table has no pager, as in the design app.
const PLAN_LIMIT = 100;

const EXPORT_COLUMNS = [
  {
    header: "Subscription Plan", accessor: "name" as const,
  },
  {
    header: "Price", accessor: (r: SubscriptionProduct) => productPrice(r),
  },
  {
    header: "Validity (days)", accessor: "validityDays" as const,
  },
  {
    header: "Status", accessor: (r: SubscriptionProduct) => (r.plan.isActive ? "Active" : "Inactive"),
  },
  {
    header: "Last Updated", accessor: (r: SubscriptionProduct) => formatIsoDate(r.plan.updatedAt),
  },
];

function IconAction({
  label, onClick, children,
}: {
  label: string; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <TooltipWrapper content={label}>
      <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9 rounded-xl"
        aria-label={label}
        onClick={onClick}
      >
        {children}
      </Button>
    </TooltipWrapper>
  );
}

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
  ] = useState<SubscriptionProduct | null>(null);
  const [
    editing,
    setEditing,
  ] = useState<SubscriptionProduct | null>(null);

  const products = toSubscriptionProducts(data?.data.items ?? []);

  // The design app toggles straight away, with no confirmation. A plan's monthly and annual rows share one active flag.
  const toggle = ({ plan }: SubscriptionProduct) =>
    (plan.isActive ? deactivate : activate).mutate(
      { code: plan.code },
      {
        onSuccess: () => toast.success(`${plan.name} ${plan.isActive ? "deactivated" : "activated"}`),
        onError: err => toast.error(err.message),
      },
    );

  const columns: ColumnDef<SubscriptionProduct>[] = [
    {
      id: "name",
      header: "Subscription Plan",
      meta: { className: "font-medium" },
      cell: ({ row: { original: p } }) => (
        <RowIcon>{p.name}</RowIcon>
      ),
    },
    {
      id: "price",
      header: "Price",
      meta: { className: "font-medium" },
      cell: ({ row: { original: p } }) => productPrice(p),
    },
    {
      id: "validity",
      header: "Validity",
      cell: ({ row: { original: p } }) => `${p.validityDays} days`,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row: { original: p } }) => <PlanStatusBadge isActive={p.plan.isActive} />,
    },
    {
      id: "updated",
      header: "Last Updated",
      meta: { className: "text-sm text-muted-foreground" },
      cell: ({ row: { original: p } }) => formatIsoDate(p.plan.updatedAt),
    },
    {
      id: "actions",
      header: "Actions",
      meta: { className: "text-right" },
      cell: ({ row: { original: p } }) => (
        <div className="flex justify-end gap-1">
          <IconAction
            label="View details"
            onClick={() => setViewing(p)}
          >
            <Eye className="h-4 w-4" />
          </IconAction>
          <IconAction
            label="Edit subscription plan"
            onClick={() => setEditing(p)}
          >
            <Pencil className="h-4 w-4" />
          </IconAction>
          <IconAction
            label={p.plan.isActive ? "Deactivate product" : "Activate product"}
            onClick={() => toggle(p)}
          >
            <Power className={p.plan.isActive ? "h-4 w-4 text-success" : "h-4 w-4 text-destructive"} />
          </IconAction>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <BillingCard>
        <BillingCardHeader
          icon={Package}
          title="Subscription Plans"
          subtitle="Details and current information for subscription plans."
          description="Monthly and annual billing for the Fleet Management Subscription."
          action={(
            <div className="flex shrink-0 items-center gap-2">
              <ExportButton
                rows={products}
                filename="subscription-plans"
                columns={EXPORT_COLUMNS}
              />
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

          <div className="overflow-x-auto rounded-xl border border-border/60">
            <DataTable
              columns={columns}
              data={products}
              className="w-max min-w-full"
              pagination={false}
              isLoading={isLoading}
              isError={isError}
              errorMessage={error?.message ?? "Couldn't load subscription plans."}
              onRetry={() => void refetch()}
              hasActiveFilters={!!list.debouncedSearch || list.filters.status !== "all"}
              emptyState="No subscription plans yet."
              filteredEmptyState="No subscription plans match your search."
            />
          </div>
          {!isLoading && products.length > 0 && (
            <Label className="text-xs text-muted-foreground">
              {`Showing ${products.length} of ${products.length} subscription plans`}
            </Label>
          )}
        </BillingCardBody>
      </BillingCard>

      <InstallationPriceCard />

      <SubscriptionPlanDetailsDialog
        product={viewing}
        onClose={() => setViewing(null)}
        onEdit={(p) => {
          setViewing(null);
          setEditing(p);
        }}
      />
      <SubscriptionPlanEditDialog
        product={editing}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}
