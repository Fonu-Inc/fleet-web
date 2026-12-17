import type { ColumnDef } from "@tanstack/react-table";
import type { PlanFeature } from "@truckmoov/api/billing";
import type {
  FilterDraft,
  FilterField,
} from "@/components/shadcn/platform-filter-popover";
import {
  useBillingPlans,
  usePlanFeatures,
  useUpdatePlanFeature,
} from "@truckmoov/api/billing";
import {
  CircleCheck,
  CircleOff,
  Eye,
  Layers,
  ListChecks,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import {
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import {
  ACTIVE_STATUS,
  formatIsoDate,
  INACTIVE_STATUS,
  NO_ENDPOINT,
  NONE,
} from "@/components/platform/billing/billingFormat";
import {
  BillingCard,
  BillingCardBody,
  BillingCardHeader,
  FILTER_TRIGGER,
  StatusBadge,
} from "@/components/platform/billing/billingUi";
import {
  FeatureDetailsDialog,
  FeatureFormDialog,
} from "@/components/platform/billing/FeatureDialogs";
import { StatusToggleDialog } from "@/components/platform/billing/StatusToggleDialog";
import {
  featureCategories,
  plansWithFeature,
} from "@/components/platform/billing/subscriptionPlans";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import { ExportButton } from "@/components/shadcn/export-button";
import { Input } from "@/components/shadcn/input";
import {
  buildEmptyDraft,
  PlatformFilterPopover,
} from "@/components/shadcn/platform-filter-popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { inDateWindow } from "@/features/tenants/utils/tenants";
import { KpiTile } from "@/shared/components/ui/KpiTile";

const PLAN_LIMIT = 100;

function filterFields(categories: string[]): FilterField[] {
  return [
    {
      key: "category", label: "Category", type: "select", options: categories.map(c => ({
        value: c, label: c,
      })),
    },
    {
      key: "createdAt", label: "Date Created", type: "date",
    },
  ];
}

const featureStatus = (f: PlanFeature) => (f.isActive ? ACTIVE_STATUS : INACTIVE_STATUS);

type FormState = { open: false } | {
  open: true; feature: PlanFeature | null;
};

/** The design's Feature Catalogue: the features a plan can include, from the plan-features endpoint. */
export function FeatureCatalogueTab() {
  const features = usePlanFeatures();
  const plans = useBillingPlans({
    params: {
      status: "all", page: 1, limit: PLAN_LIMIT,
    },
  });
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterDraft>(() => buildEmptyDraft(filterFields([])));
  const [
    form,
    setForm,
  ] = useState<FormState>({ open: false });
  const [
    viewing,
    setViewing,
  ] = useState<PlanFeature | null>(null);
  const [
    toggling,
    setToggling,
  ] = useState<PlanFeature | null>(null);
  const update = useUpdatePlanFeature();

  const catalogue = useMemo(
    () => [...(features.data?.data.features ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    [features.data],
  );
  const categories = useMemo(
    () => featureCategories(catalogue),
    [catalogue],
  );
  const fields = useMemo(
    () => filterFields(categories),
    [categories],
  );
  const activeCount = catalogue.filter(f => f.isActive).length;
  const planList = plans.data?.data.items;
  const usedBy = useMemo(
    () => new Map(catalogue.map(f => [
      f.id,
      plansWithFeature(
        f.name,
        planList ?? [],
      ),
    ])),
    [
      catalogue,
      planList,
    ],
  );

  const query = search.trim().toLowerCase();
  const rows = catalogue.filter((f) => {
    if (query && !f.name.toLowerCase().includes(query) && !f.category.toLowerCase().includes(query))
      return false;
    if (status !== "all" && f.isActive !== (status === "active"))
      return false;
    const category = filters.category;
    if (category?.enabled && category.value && f.category !== category.value)
      return false;
    const created = filters.createdAt;
    return !created?.enabled || inDateWindow(
      f.createdAt,
      created.from,
      created.to,
    );
  });

  const confirmToggle = async () => {
    if (!toggling)
      return;
    const next = !toggling.isActive;
    try {
      await update.mutateAsync({
        id: toggling.id, data: { isActive: next },
      });
      toast.success(`${toggling.name} ${next ? "activated" : "deactivated"}`);
      setToggling(null);
    }
    catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't change the feature status");
    }
  };
  const hasActiveFilters = !!query || status !== "all" || Object.values(filters).some(f => f.enabled);

  const columns: ColumnDef<PlanFeature>[] = [
    {
      id: "feature", header: "Feature", meta: { className: "min-w-[240px]" },
      cell: ({ row: { original: f } }) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <ListChecks className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="font-medium">{f.name}</p>
            {f.description && <p className="truncate text-xs text-muted-foreground">{f.description}</p>}
          </div>
        </div>
      ),
    },
    {
      id: "category", header: "Category",
      cell: ({ row: { original: f } }) => f.category || NONE,
    },
    {
      id: "plans", header: "Plans",
      cell: ({ row: { original: f } }) => (plans.isLoading ? NO_ENDPOINT : usedBy.get(f.id)?.length ?? 0),
    },
    {
      id: "status", header: "Status",
      cell: ({ row: { original: f } }) => <StatusBadge meta={featureStatus(f)} />,
    },
    {
      id: "createdAt", header: "Date Created",
      cell: ({ row: { original: f } }) => formatIsoDate(f.createdAt),
    },
    {
      id: "actions", header: "Actions", meta: { className: "text-right" },
      cell: ({ row: { original: f } }) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewing(f)}
            aria-label={`View ${f.name}`}
          >
            <Eye className="mr-1.5 h-3.5 w-3.5" />
            View
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setForm({
              open: true, feature: f,
            })}
            aria-label={`Edit ${f.name}`}
          >
            <Pencil className="mr-1.5 h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setToggling(f)}
            aria-label={`${f.isActive ? "Deactivate" : "Activate"} ${f.name}`}
            className={f.isActive ? "text-destructive hover:text-destructive" : "text-success hover:text-success"}
          >
            {f.isActive ? <CircleOff className="mr-1.5 h-3.5 w-3.5" /> : <CircleCheck className="mr-1.5 h-3.5 w-3.5" />}
            {f.isActive ? "Deactivate" : "Activate"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label="Total Features"
          value={catalogue.length}
          icon={ListChecks}
          loading={features.isLoading}
        />
        <KpiTile
          label="Active Features"
          value={activeCount}
          icon={CircleCheck}
          tone="success"
          loading={features.isLoading}
        />
        <KpiTile
          label="Inactive Features"
          value={catalogue.length - activeCount}
          icon={CircleOff}
          tone="warning"
          loading={features.isLoading}
        />
        <KpiTile
          label="Categories"
          value={categories.length}
          icon={Layers}
          loading={features.isLoading}
        />
      </div>
      <BillingCard>
        <BillingCardHeader
          icon={ListChecks}
          title="Feature Catalogue"
          description="The features a subscription plan can include. Add a feature here, then tick it on a plan."
          action={(
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <ExportButton
                rows={rows}
                filename="feature-catalogue"
                columns={[
                  {
                    header: "Feature", accessor: "name",
                  },
                  {
                    header: "Description", accessor: "description",
                  },
                  {
                    header: "Category", accessor: "category",
                  },
                  {
                    header: "Plans", accessor: f => (usedBy.get(f.id) ?? []).join("; "),
                  },
                  {
                    header: "Status", accessor: f => featureStatus(f).label,
                  },
                  {
                    header: "Date Created", accessor: f => formatIsoDate(f.createdAt),
                  },
                ]}
              />
              <Button
                className="rounded-xl"
                onClick={() => setForm({
                  open: true, feature: null,
                })}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Add Feature
              </Button>
            </div>
          )}
        />
        <BillingCardBody>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search by feature or category..."
                className="rounded-xl pl-9"
              />
            </div>
            <Select
              value={status}
              onValueChange={setStatus}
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
              </SelectContent>
            </Select>
            <PlatformFilterPopover
              entity="features"
              fields={fields}
              value={filters}
              onApply={setFilters}
              onReset={() => setFilters(buildEmptyDraft(fields))}
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-border/60">
            <DataTable
              columns={columns}
              data={rows}
              pagination={false}
              className="min-w-[900px]"
              isLoading={features.isLoading}
              isError={features.isError}
              errorMessage={features.error?.message ?? "Couldn't load the feature catalogue."}
              onRetry={() => void features.refetch()}
              hasActiveFilters={hasActiveFilters}
              emptyState="No features in the catalogue yet."
              filteredEmptyState="No features match your search."
            />
          </div>
          <p className="text-xs text-muted-foreground">{`Showing ${rows.length} of ${catalogue.length} features`}</p>
        </BillingCardBody>
      </BillingCard>

      <FeatureFormDialog
        open={form.open}
        feature={form.open ? form.feature : null}
        usedBy={form.open && form.feature ? usedBy.get(form.feature.id) ?? [] : []}
        catalogue={catalogue}
        categories={categories}
        onClose={() => setForm({ open: false })}
      />
      <FeatureDetailsDialog
        feature={viewing}
        plans={viewing ? usedBy.get(viewing.id) ?? [] : []}
        onClose={() => setViewing(null)}
      />
      <StatusToggleDialog
        target={toggling?.name ?? null}
        deactivating={!!toggling?.isActive}
        description={toggling?.isActive
          ? "It won't be offered when adding features to a plan. Plans that already list it keep it."
          : "It can be ticked onto any subscription plan again."}
        confirmLabel={toggling?.isActive ? "Deactivate feature" : "Activate feature"}
        onConfirm={() => void confirmToggle()}
        onClose={() => setToggling(null)}
      />
    </div>
  );
}
