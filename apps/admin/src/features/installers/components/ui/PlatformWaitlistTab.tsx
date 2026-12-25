import type { ColumnDef } from "@tanstack/react-table";
import type { SystemInstallationJobsQuery } from "@truckmoov/api/auth";
import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import type { InstallationRecord } from "@/features/installers/utils/platformInstallations";
import { debounce } from "@truckmoov/app-core/utils/general-utils";
import {
  formatDateInTimezone, formatDateOnlyInTimezone,
} from "@truckmoov/app-core/utils/time-utils";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  CalendarX, ClipboardList, Clock, Eye, HardHat, Hourglass, TriangleAlert,
} from "lucide-react";
import {
  useEffect, useMemo, useState,
} from "react";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import { ExportButton } from "@/components/shadcn/export-button";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { usePreferences } from "@/contexts/PreferencesContext";
import {
  usePlatformInstallations, usePlatformInstallationTotals,
} from "@/features/installers/hooks/usePlatformInstallations";
import {
  ATTENTION_REASON_LABEL,
  INSTALLATION_STATUS_LABEL,
  waitlistRecords,
} from "@/features/installers/utils/platformInstallations";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { useAccountTypes } from "@/shared/hooks/useAccountTypes";
import { InstallationStatusBadge } from "./InstallationStatusBadge";
import { NoMapPinBadge } from "./NoMapPinBadge";
import { PlatformInstallationDetails } from "./PlatformInstallationDetails";

const PAGE_SIZE = 8;

const FILTER_FIELDS: FilterField[] = [
  {
    key: "tenantType", label: "Tenant type", type: "select", options: [
      {
        value: "enterprise", label: "Enterprise",
      },
      {
        value: "owner_operator", label: "Owner-Operator",
      },
    ],
  },
  {
    key: "wstatus", label: "Status", type: "select", options: [
      {
        value: "awaiting_assignment", label: INSTALLATION_STATUS_LABEL.awaiting_assignment,
      },
      {
        value: "requires_attention", label: INSTALLATION_STATUS_LABEL.requires_attention,
      },
    ],
  },
  {
    key: "createdDate", label: "Date created", type: "daterange",
  },
];

/**
 * Every unassigned installation order is on the waitlist. The API flags the
 * ones nobody can take now and counts the tiles over the whole waitlist.
 */
export function PlatformWaitlistTab() {
  const { timezone } = usePreferences();
  const { withoutHiddenTypes } = useAccountTypes();
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    searchTerm,
    setSearchTerm,
  ] = useState("");
  const debouncedSearch = useMemo(
    () => debounce(
      (v: string) => setSearchTerm(v.trim()),
      300,
    ),
    [],
  );
  useEffect(
    () => () => debouncedSearch.cancel(),
    [debouncedSearch],
  );
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const [
    detailKey,
    setDetailKey,
  ] = useState<string | null>(null);
  const {
    page, pageSize, setPage,
  } = useServerPagination(
    [
      searchTerm,
      filters,
    ],
    PAGE_SIZE,
  );
  const wstatus = filters.wstatus?.enabled ? filters.wstatus.value : undefined;
  const created = filters.createdDate?.enabled ? filters.createdDate : undefined;
  const query: SystemInstallationJobsQuery = {
    status: "unassigned",
    search: searchTerm || undefined,
    tenantType: filters.tenantType?.enabled ? filters.tenantType.value as SystemInstallationJobsQuery["tenantType"] || undefined : undefined,
    requiresAttention: wstatus === "requires_attention" ? true : wstatus === "awaiting_assignment" ? false : undefined,
    createdFrom: created?.dateFrom || undefined,
    createdTo: created?.dateTo || undefined,
    page,
    limit: pageSize,
  };
  const {
    records, total, loading, error, refresh, loadAll,
  } = usePlatformInstallations({ query });
  const platform = usePlatformInstallationTotals({ status: "unassigned" });
  const visible = useMemo(
    () => waitlistRecords(records),
    [records],
  );
  const counts = platform.waitlist;
  const totals = {
    total: counts?.total ?? 0,
    awaiting: counts ? counts.total - counts.requiresAttention : 0,
    attention: counts?.requiresAttention ?? 0,
    overdue: counts?.overdue ?? 0,
    soon: counts?.dueWithin7Days ?? 0,
  };

  /** Shows the booked time when the order has one; otherwise just the day. */
  const scheduled = (r: InstallationRecord) => {
    const at = r.liveDetails?.scheduledAt;
    if (typeof at === "string" && at) {
      return formatDateInTimezone(
        at,
        timezone,
      );
    }
    return r.scheduledDate
      ? formatDateOnlyInTimezone(
          r.scheduledDate,
          timezone,
        )
      : "-";
  };
  const createdAt = (r: InstallationRecord) => formatDateInTimezone(
    r.createdAt,
    timezone,
  );
  const detail = visible.find(r => r.key === detailKey) || null;
  const columns: ColumnDef<InstallationRecord>[] = [
    {
      id: "tenant",
      header: "Tenant",
      meta: { className: "font-medium" },
      cell: ({ row: { original: r } }) => (
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <HardHat className="h-5 w-5" />
          </span>
          {r.customer}
        </div>
      ),
    },
    {
      id: "tenantType",
      header: "Tenant Type",
      cell: ({ row: { original: r } }) => r.tenantType || "-",
    },
    {
      id: "vehicles",
      header: "Vehicles",
      cell: ({ row: { original: r } }) => r.vehicleCount ?? "-",
    },
    {
      id: "devices",
      header: "Devices",
      cell: ({ row: { original: r } }) => r.deviceCount ?? "-",
    },
    {
      id: "partner",
      header: "Device Partner",
      cell: ({ row: { original: r } }) => r.partnerName || "-",
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row: { original: r } }) => (
        <div className="space-y-1">
          <InstallationStatusBadge status={r.status} />
          {r.needsPin && <div><NoMapPinBadge /></div>}
          {r.attentionReason && <div className="text-xs text-muted-foreground">{ATTENTION_REASON_LABEL[r.attentionReason]}</div>}
        </div>
      ),
    },
    {
      id: "scheduled",
      header: "Scheduled Date",
      meta: { className: "whitespace-nowrap text-xs" },
      cell: ({ row: { original: r } }) => scheduled(r),
    },
    {
      id: "created",
      header: "Date Created",
      meta: { className: "whitespace-nowrap text-xs" },
      cell: ({ row: { original: r } }) => createdAt(r),
    },
    {
      id: "actions",
      header: "Actions",
      meta: { className: "text-right" },
      cell: ({ row: { original: r } }) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setDetailKey(r.key)}
        >
          <Eye className="mr-2 h-4 w-4" />
          View
        </Button>
      ),
    },
  ];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <KpiTile
          label="Total on Waitlist"
          value={totals.total}
          icon={ClipboardList}
          loading={platform.loading}
        />
        <KpiTile
          label="Awaiting Assignment"
          value={totals.awaiting}
          icon={Hourglass}
          tone="warning"
          loading={platform.loading}
        />
        <KpiTile
          label="Requires Attention"
          value={totals.attention}
          icon={TriangleAlert}
          tone="warning"
          loading={platform.loading}
        />
        <KpiTile
          label="Overdue"
          value={totals.overdue}
          icon={CalendarX}
          tone="warning"
          loading={platform.loading}
        />
        <KpiTile
          label="Due Within 7 Days"
          value={totals.soon}
          icon={Clock}
          loading={platform.loading}
        />
      </div>
      <div className="rounded-2xl surface-sleek text-card-foreground min-w-0">
        <div className="flex flex-col space-y-1.5 p-6 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display">Installation Waitlist</h3>
              <p className="text-sm text-muted-foreground">Installations awaiting assignment, and those that require attention because no installer at the routed device partner can take them.</p>
            </div>
            <ExportButton
              rows={visible}
              loadRows={async () => waitlistRecords(await loadAll())}
              filename="installation-waitlist"
              columns={[
                {
                  header: "Tenant", accessor: r => r.customer,
                },
                {
                  header: "Tenant Type", accessor: r => r.tenantType || "-",
                },
                {
                  header: "Vehicles", accessor: r => r.vehicleCount ?? "-",
                },
                {
                  header: "Devices", accessor: r => r.deviceCount ?? "-",
                },
                {
                  header: "Device Partner", accessor: r => r.partnerName || "-",
                },
                {
                  header: "Status", accessor: r => INSTALLATION_STATUS_LABEL[r.status],
                },
                {
                  header: "Attention Reason", accessor: r => (r.attentionReason ? ATTENTION_REASON_LABEL[r.attentionReason] : "-"),
                },
                {
                  header: "Scheduled Date", accessor: scheduled,
                },
                {
                  header: "Date Created", accessor: createdAt,
                },
              ]}
            />
          </div>
          <TableToolbar
            search={search}
            onSearchChange={(v) => {
              setSearch(v);
              debouncedSearch(v);
            }}
            searchPlaceholder="Search tenant or installation…"
            filterEntity="installations"
            filterFields={withoutHiddenTypes(FILTER_FIELDS)}
            filterValues={filters}
            onFiltersApply={setFilters}
          />
        </div>
        <div className="p-6 pt-0 space-y-4">
          <div className="overflow-x-auto rounded-xl border">
            <DataTable
              columns={columns}
              data={visible}
              className="min-w-[960px]"
              isLoading={loading && !records.length}
              isError={!!error}
              errorMessage={error || undefined}
              onRetry={refresh}
              emptyState="No installations are waiting for an installer."
              filteredEmptyState="No installations match your search or filters."
              hasActiveFilters={totals.total > 0}
              pagination={{
                page,
                pageSize,
                total,
                onPageChange: setPage,
              }}
            />
          </div>
        </div>
      </div>
      <PlatformInstallationDetails
        record={detail}
        onClose={() => setDetailKey(null)}
      />
    </>
  );
}
