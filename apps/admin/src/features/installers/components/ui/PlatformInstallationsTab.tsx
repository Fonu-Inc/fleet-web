import type { ColumnDef } from "@tanstack/react-table";
import type {
  InstallerJobStatus, SystemInstallationJobsQuery,
} from "@truckmoov/api/auth";
import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import type { InstallationRecord } from "@/features/installers/utils/platformInstallations";
import { useAssignSystemInstallationOrder } from "@truckmoov/api/auth";
import { debounce } from "@truckmoov/app-core/utils/general-utils";
import {
  formatDateInTimezone, formatDateOnlyInTimezone,
} from "@truckmoov/app-core/utils/time-utils";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  Ban, Calendar, CheckCircle2, ClipboardList, Clock, Eye, HardHat,
} from "lucide-react";
import {
  useEffect, useMemo, useState,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { ExportButton } from "@/components/shadcn/export-button";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import {
  Tabs, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { usePreferences } from "@/contexts/PreferencesContext";
import { usePlatformInstallations } from "@/features/installers/hooks/usePlatformInstallations";
import { installerName } from "@/features/installers/installerOptions";
import {
  canChangeInstallationAssignment,
  eligibleInstallers,
  INSTALLATION_STATUS_LABEL,
  JOB_STATUSES_BY_INSTALLATION_STATUS,
} from "@/features/installers/utils/platformInstallations";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { InstallationStatusBadge } from "./InstallationStatusBadge";
import { InstallerAssignmentList } from "./InstallerAssignmentList";
import { PlatformInstallationDetails } from "./PlatformInstallationDetails";

const PAGE_SIZE = 8;
const HISTORY_STATUSES: InstallationRecord["status"][] = [
  "completed",
  "cancelled",
];
const VIEW_JOB_STATUSES: Record<"active" | "history", InstallerJobStatus[]> = {
  active: [
    "unassigned",
    "assigned",
    "scheduled",
    "in_progress",
    "overdue",
    "issue_reported",
  ],
  history: [
    "completed",
    "cancelled",
  ],
};

/**
 * Fleetflow's `PlatformInstallationsTab`, live-wired to the installation orders
 * API. The "Installation Assignment" dialog opens from the details dialog's
 * Assigned Installer section and persists through the platform assign route.
 */
export function PlatformInstallationsTab() {
  const assignOrder = useAssignSystemInstallationOrder();
  // Installer occupancy for the assignment dialog, from the shared first page of every job.
  const { allRecords } = usePlatformInstallations({ withInstallers: false });
  const { timezone } = usePreferences();
  const [
    view,
    setView,
  ] = useState<"active" | "history">("active");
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
    status,
    setStatus,
  ] = useState("all");
  const filterFields = useMemo<FilterField[]>(
    () => [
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
        key: "assignment", label: "Installer assignment", type: "select", options: [
          {
            value: "assigned", label: "Assigned",
          },
          {
            value: "unassigned", label: "Unassigned",
          },
        ],
      },
      ...(view === "history"
        ? [
            {
              key: "startedDate", label: "Date started", type: "daterange",
            },
            {
              key: "completedDate", label: "Date completed", type: "daterange",
            },
            {
              key: "createdDate", label: "Date created", type: "daterange",
            },
          ] as FilterField[]
        : [
            {
              key: "scheduledDate", label: "Scheduled date", type: "daterange",
            } as FilterField,
          ]),
    ],
    [view],
  );
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const {
    page, pageSize, setPage,
  } = useServerPagination(
    [
      view,
      searchTerm,
      status,
      filters,
    ],
    PAGE_SIZE,
  );
  const dateRange = (key: string, from: keyof SystemInstallationJobsQuery, to: keyof SystemInstallationJobsQuery) => filters[key]?.enabled
    ? {
        [from]: filters[key].dateFrom || undefined, [to]: filters[key].dateTo || undefined,
      }
    : {};
  const query: SystemInstallationJobsQuery = {
    status: (status === "all" ? VIEW_JOB_STATUSES[view] : JOB_STATUSES_BY_INSTALLATION_STATUS[status as InstallationRecord["status"]] ?? []).join(","),
    search: searchTerm || undefined,
    tenantType: filters.tenantType?.enabled ? filters.tenantType.value as SystemInstallationJobsQuery["tenantType"] || undefined : undefined,
    assignment: filters.assignment?.enabled ? filters.assignment.value as SystemInstallationJobsQuery["assignment"] || undefined : undefined,
    ...dateRange(
      "scheduledDate",
      "scheduledFrom",
      "scheduledTo",
    ),
    ...dateRange(
      "startedDate",
      "startedFrom",
      "startedTo",
    ),
    ...dateRange(
      "completedDate",
      "completedFrom",
      "completedTo",
    ),
    ...dateRange(
      "createdDate",
      "createdFrom",
      "createdTo",
    ),
    page,
    limit: pageSize,
  };
  const {
    records, total, countsByStatus, loading, error, liveInstallers: installers, refresh,
  } = usePlatformInstallations({ query });
  const countOf = (statuses: InstallerJobStatus[]) => statuses.reduce(
    (sum, s) => sum + (countsByStatus?.[s] ?? 0),
    0,
  );
  const [
    detailKey,
    setDetailKey,
  ] = useState<string | null>(null);
  const [
    profileOnly,
    setProfileOnly,
  ] = useState(false);
  const [
    assignmentKey,
    setAssignmentKey,
  ] = useState<string | null>(null);
  const [
    installerId,
    setInstallerId,
  ] = useState("");
  const [
    assignmentError,
    setAssignmentError,
  ] = useState("");
  const enriched = useMemo(
    () => records.map((r) => {
      const installer = installers.find(i => i.id === r.installerId);
      return {
        ...r, installerName: installer ? installerName(installer) : r.installerName,
      };
    }),
    [
      records,
      installers,
    ],
  );
  const totals = {
    total: countOf([
      ...VIEW_JOB_STATUSES.active,
      ...VIEW_JOB_STATUSES.history,
    ]),
    scheduled: countOf(["scheduled"]),
    completed: countOf(["completed"]),
    inProgress: countOf(["in_progress"]),
    cancelled: countOf(["cancelled"]),
  };
  const viewStatusOptions = useMemo(
    () => Object.entries(INSTALLATION_STATUS_LABEL).filter(([value]) => JOB_STATUSES_BY_INSTALLATION_STATUS[value as InstallationRecord["status"]]
      && (view === "history" ? HISTORY_STATUSES.includes(value as InstallationRecord["status"]) : !HISTORY_STATUSES.includes(value as InstallationRecord["status"]))),
    [view],
  );
  const visible = enriched;
  const detail = enriched.find(r => r.key === detailKey) || null;
  const assignment = enriched.find(r => r.key === assignmentKey) || null;
  const candidates = assignment ? eligibleInstallers(
    assignment,
    installers,
  ) : [];
  const candidate = candidates.find(i => i.id === installerId);
  const openAssignment = (r: InstallationRecord) => {
    setDetailKey(null);
    setAssignmentKey(r.key);
    setInstallerId(r.installerId || "");
    setAssignmentError("");
  };
  const save = () => {
    if (!assignment)
      return;
    setAssignmentError("");
    if (!canChangeInstallationAssignment(assignment.status)) {
      setAssignmentError("Assignment is locked after installation work begins.");
      return;
    }
    if (!candidate) {
      setAssignmentError("Choose an active installer with matching location and capabilities.");
      return;
    }
    assignOrder.mutate(
      {
        id: assignment.id, data: { installerId: candidate.id },
      },
      {
        onSuccess: () => {
          toast.success("Installation assigned");
          setAssignmentKey(null);
          refresh();
        },
        onError: error => setAssignmentError(error.message),
      },
    );
  };
  /** Shows the recorded time when the value carries one; date-only values stay date-only. */
  const dateTime = (value: string) => !value ? "-" : value.includes("T") ? formatDateInTimezone(
    value,
    timezone,
  ) : formatDateOnlyInTimezone(
    value,
    timezone,
  );
  const dateColumns = view === "history"
    ? [
        {
          header: "Date Started", accessor: (r: InstallationRecord) => dateTime(r.startedAt || ""),
        },
        {
          header: "Date Completed", accessor: (r: InstallationRecord) => dateTime(r.completedAt || ""),
        },
        {
          header: "Date Created", accessor: (r: InstallationRecord) => dateTime(r.createdAt),
        },
      ]
    : [
        {
          header: "Scheduled Date", accessor: (r: InstallationRecord) => dateTime(r.scheduledDate),
        },
        {
          header: "Date Created", accessor: (r: InstallationRecord) => dateTime(r.createdAt),
        },
      ];
  const assignedName = (r: InstallationRecord) => {
    const assigned = installers.find(i => i.id === r.installerId);
    return r.installerName || (assigned ? `${assigned.firstName} ${assigned.lastName}`.trim() : "") || "Not assigned";
  };
  const columns: ColumnDef<InstallationRecord>[] = [
    {
      id: "tenant",
      header: "Tenant ",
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
      // ponytail: older orders carry no tenant type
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
      cell: ({ row: { original: r } }) => (
        <span title={r.deviceCount == null ? "No device count recorded" : undefined}>{r.deviceCount ?? 0}</span>
      ),
    },
    {
      id: "installer",
      header: "Assigned Installer",
      cell: ({ row: { original: r } }) => assignedName(r),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row: { original: r } }) => <InstallationStatusBadge status={r.status} />,
    },
    ...dateColumns.map((c): ColumnDef<InstallationRecord> => ({
      id: c.header,
      header: c.header,
      meta: { className: "whitespace-nowrap text-xs" },
      cell: ({ row: { original: r } }) => c.accessor(r),
    })),
    {
      id: "actions",
      header: "Actions",
      meta: { className: "text-right" },
      cell: ({ row: { original: r } }) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setDetailKey(r.key);
            setProfileOnly(false);
          }}
        >
          <Eye className="mr-2 h-4 w-4" />
          View
        </Button>
      ),
    },
  ];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <KpiTile
          label="Total Installations"
          value={totals.total}
          icon={ClipboardList}
          loading={loading}
        />
        <KpiTile
          label="Scheduled"
          value={totals.scheduled}
          icon={Calendar}
          loading={loading}
        />
        <KpiTile
          label="In Progress"
          value={totals.inProgress}
          icon={Clock}
          tone="warning"
          loading={loading}
        />
        <KpiTile
          label="Completed"
          value={totals.completed}
          icon={CheckCircle2}
          tone="success"
          loading={loading}
        />
        <KpiTile
          label="Cancelled"
          value={totals.cancelled}
          icon={Ban}
          tone="warning"
          loading={loading}
        />
      </div>
      <Tabs
        value={view}
        onValueChange={(v) => {
          setView(v as "active" | "history");
          setStatus("all");
          setFilters({});
        }}
      >
        <TabsList>
          <TabsTrigger value="active">Active Installations</TabsTrigger>
          <TabsTrigger value="history">Installation History</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="rounded-2xl surface-sleek text-card-foreground min-w-0">
        <div className="flex flex-col space-y-1.5 p-6 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display">{view === "history" ? "Installation History" : "Active Installations"}</h3>
              <p className="text-sm text-muted-foreground">{view === "history" ? "Completed and cancelled installations." : "Customer bookings, installation assignments and field progress."}</p>
            </div>
            <div className="flex items-center gap-2">
              <ExportButton
                rows={visible}
                filename="installations"
                columns={[
                  {
                    header: "Tenant ", accessor: r => r.customer,
                  },
                  {
                    header: "Tenant Type", accessor: r => r.tenantType || "-",
                  },
                  {
                    header: "Vehicles", accessor: r => r.vehicleCount ?? "-",
                  },
                  {
                    header: "Devices", accessor: r => r.deviceCount ?? 0,
                  },
                  {
                    header: "Assigned Installer", accessor: assignedName,
                  },
                  {
                    header: "Status", accessor: r => INSTALLATION_STATUS_LABEL[r.status],
                  },
                  ...dateColumns,
                ]}
              />
            </div>
          </div>
          <TableToolbar
            search={search}
            onSearchChange={(v) => {
              setSearch(v);
              debouncedSearch(v);
            }}
            searchPlaceholder="Search installation, customer, fleet or installer…"
            status={status}
            onStatusChange={setStatus}
            statusOptions={viewStatusOptions.map(([
              value,
              label,
            ]) => ({
              value, label,
            }))}
            filterEntity="installations"
            filterFields={filterFields}
            filterValues={filters}
            onFiltersApply={setFilters}
          />
        </div>
        <div className="p-6 pt-0 space-y-4">
          <div className="overflow-x-auto rounded-xl border">
            <DataTable
              columns={columns}
              data={visible}
              className="min-w-[1000px]"
              isLoading={loading && !records.length}
              isError={!!error}
              errorMessage={error || undefined}
              onRetry={refresh}
              emptyState="No recorded installations yet."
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
        profileOnly={profileOnly}
        installers={installers}
        onAssign={detail && canChangeInstallationAssignment(detail.status) ? () => openAssignment(detail) : undefined}
      />
      <Dialog
        open={!!assignment}
        onOpenChange={open => !open && setAssignmentKey(null)}
      >
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Installation Assignment</DialogTitle>
            <DialogDescription>
              {assignment?.reference}
              {" · "}
              {assignment?.customer}
            </DialogDescription>
          </DialogHeader>
          {assignment && (
            <InstallerAssignmentList
              key={assignment.key}
              record={assignment}
              installers={installers}
              eligibleIds={candidates.map(i => i.id)}
              records={allRecords}
              selectedId={installerId}
              onSelect={setInstallerId}
              disabled={assignOrder.isPending}
            />
          )}
          {assignmentError && (
            <p
              role="alert"
              className="text-sm text-destructive"
            >
              {assignmentError}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAssignmentKey(null)}
            >
              Cancel
            </Button>
            <Button
              onClick={save}
              disabled={!candidate || assignOrder.isPending}
            >
              {assignOrder.isPending ? "Assigning…" : "Confirm Assignment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
