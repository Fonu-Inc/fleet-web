import type { ColumnDef } from "@tanstack/react-table";
import type { PlanFeature } from "@truckmoov/api/billing";
import type {
  FilterDraft,
  FilterField,
} from "@/components/shadcn/platform-filter-popover";
import {
  useBillingPlans,
  usePlanFeatures,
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
import {
  ACTIVE_STATUS,
  NO_ENDPOINT,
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
import { plansWithFeature } from "@/components/platform/billing/subscriptionPlans";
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
import { KpiTile } from "@/shared/components/ui/KpiTile";

const PLAN_LIMIT = 100;

// ponytail: PlanFeature has no category, so the Category filter has no options.
const FILTER_FIELDS: FilterField[] = [
  {
    key: "category", label: "Category", type: "select", options: [],
  },
  {
    key: "createdAt", label: "Date Created", type: "date",
  },
];

type FormState = { open: false } | {
  open: true; feature: PlanFeature | null;
};

/**
 * The design's Feature Catalogue: the features a plan can include, from the plan-features endpoint.
 * Every catalogue feature can be ticked onto a plan, which is what the design calls Active; the API
 * has no inactive state, category, description or creation date yet.
 */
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
  ] = useState<FilterDraft>(() => buildEmptyDraft(FILTER_FIELDS));
  const [
    form,
    setForm,
  ] = useState<FormState>({ open: false });
  const [
    viewing,
    setViewing,
  ] = useState<PlanFeature | null>(null);

  const catalogue = useMemo(
    () => [...(features.data?.data.features ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    [features.data],
  );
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
    if (query && !f.name.toLowerCase().includes(query))
      return false;
    // Every catalogue feature is offered, so "Inactive" matches nothing.
    if (status === "inactive")
      return false;
    // No feature carries a category or a creation date, so either filter, once set, matches nothing.
    const category = filters.category;
    if (category?.enabled && category.value)
      return false;
    const created = filters.createdAt;
    return !(created?.enabled && (created.from || created.to));
  });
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
          </div>
        </div>
      ),
    },
    {
      // ponytail: needs a category on PlanFeature.
      id: "category", header: "Category",
      cell: () => NO_ENDPOINT,
    },
    {
      id: "plans", header: "Plans",
      cell: ({ row: { original: f } }) => (plans.isLoading ? NO_ENDPOINT : usedBy.get(f.id)?.length ?? 0),
    },
    {
      id: "status", header: "Status",
      cell: () => <StatusBadge meta={ACTIVE_STATUS} />,
    },
    {
      // ponytail: needs createdAt on PlanFeature.
      id: "createdAt", header: "Date Created",
      cell: () => NO_ENDPOINT,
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
          {/* ponytail: needs an active / inactive feature status (PATCH /billing/plan-features/:id only takes current / upcoming). */}
          <Button
            variant="ghost"
            size="sm"
            disabled
            aria-label={`Deactivate ${f.name}`}
            className="text-destructive hover:text-destructive"
          >
            <CircleOff className="mr-1.5 h-3.5 w-3.5" />
            Deactivate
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
          value={catalogue.length}
          icon={CircleCheck}
          tone="success"
          loading={features.isLoading}
        />
        {/* ponytail: PlanFeature has no inactive state or category. */}
        <KpiTile
          label="Inactive Features"
          value={NO_ENDPOINT}
          icon={CircleOff}
          tone="warning"
        />
        <KpiTile
          label="Categories"
          value={NO_ENDPOINT}
          icon={Layers}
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
                    header: "Description", accessor: () => NO_ENDPOINT,
                  },
                  {
                    header: "Category", accessor: () => NO_ENDPOINT,
                  },
                  {
                    header: "Plans", accessor: f => (usedBy.get(f.id) ?? []).join("; "),
                  },
                  {
                    header: "Status", accessor: () => "Active",
                  },
                  {
                    header: "Date Created", accessor: () => NO_ENDPOINT,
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
              fields={FILTER_FIELDS}
              value={filters}
              onApply={setFilters}
              onReset={() => setFilters(buildEmptyDraft(FILTER_FIELDS))}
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
        onClose={() => setForm({ open: false })}
      />
      <FeatureDetailsDialog
        feature={viewing}
        plans={viewing ? usedBy.get(viewing.id) ?? [] : []}
        onClose={() => setViewing(null)}
      />
    </div>
  );
}
