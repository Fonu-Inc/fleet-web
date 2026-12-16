import type {
  BillingPlanStatusFilter, PlanView,
} from "@truckmoov/api/billing";
import {
  useActivateBillingPlan, useBillingPlans, useDeactivateBillingPlan,
} from "@truckmoov/api/billing";
import {
  Eye, Package, Pencil, Plus, Power, Search,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  formatIsoDate, formatNgn,
} from "@/components/platform/billing/billingFormat";
import {
  BillingCard,
  BillingCardBody,
  BillingCardHeader,
  FILTER_TRIGGER,
  PlanStatusBadge,
} from "@/components/platform/billing/billingUi";
import { InstallationPriceCard } from "@/components/platform/billing/InstallationPriceCard";
import { MessageRatesCard } from "@/components/platform/billing/MessageRatesCard";
import {
  SubscriptionPlanDetailsDialog, SubscriptionPlanFormDialog,
} from "@/components/platform/billing/SubscriptionPlanDialogs";
import {
  cyclePriceLabel,
  cyclesLabel,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shadcn/table";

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
          description="One price per account for each billing cycle. Annual plans renew at the renewal price from year 2."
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
            <div className="overflow-x-auto rounded-xl border border-border/60">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subscription Plan</TableHead>
                    <TableHead>Billing Cycles</TableHead>
                    <TableHead>Monthly Price</TableHead>
                    <TableHead>Annual Price</TableHead>
                    <TableHead>Renewal Price</TableHead>
                    <TableHead>Features</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Updated</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plans.map(plan => (
                    <TableRow key={plan.code}>
                      <TableCell className="max-w-[280px]">
                        <p className="font-medium text-foreground">{plan.name}</p>
                        {plan.description && <p className="truncate text-xs text-muted-foreground">{plan.description}</p>}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{cyclesLabel(plan)}</TableCell>
                      <TableCell className="whitespace-nowrap">{plan.perDeviceMonthlyNgn == null ? "-" : formatNgn(plan.perDeviceMonthlyNgn)}</TableCell>
                      <TableCell className="whitespace-nowrap">{plan.perDeviceYear1Ngn == null ? "-" : formatNgn(plan.perDeviceYear1Ngn)}</TableCell>
                      <TableCell className="whitespace-nowrap">{plan.perDeviceRenewalNgn == null ? "-" : formatNgn(plan.perDeviceRenewalNgn)}</TableCell>
                      <TableCell>{plan.components.length}</TableCell>
                      <TableCell><PlanStatusBadge isActive={plan.isActive} /></TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{formatIsoDate(plan.updatedAt)}</TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`View ${plan.name}`}
                            onClick={() => setViewing(plan)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${plan.name}`}
                            onClick={() => setForm({
                              open: true, plan,
                            })}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`${plan.isActive ? "Deactivate" : "Activate"} ${plan.name}`}
                            onClick={() => setToggling(plan)}
                          >
                            <Power className={plan.isActive ? "h-4 w-4 text-destructive" : "h-4 w-4 text-success"} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {plans.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={9}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        {list.debouncedSearch || list.filters.status !== "all" ? "No subscription plans match your search." : "No subscription plans yet."}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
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

      <MessageRatesCard />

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
