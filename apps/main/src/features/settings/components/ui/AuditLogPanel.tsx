import type {
  AuditEvent, AuditEventsFilters, AuditVerb,
} from "@truckmoov/api/auth";
import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import { useQuery } from "@tanstack/react-query";
import {
  getAuditEventsQueryOptions, getAuditReportQueryOptions, getOrganizationUsersQueryOptions,
} from "@truckmoov/api/auth";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  browserTimeZone, endOfDay, formatDateTime, startOfDay,
} from "@truckmoov/app-core/utils/time-utils";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  Activity, Download, FilePen, FilePlus2, FileX2, ListChecks, Shield,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { ExportButton } from "@/components/shadcn/export-button";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { getRoleLabel } from "@/features/auth/utils/role-label";
import { FleetTablePager } from "@/features/fleet/components/ui/FleetTablePager";
import { useDebouncedValue } from "@/features/fleet/utils/fleetFinancials";
import { cn } from "@/lib/utils";

/** The design app's three action badges, classified by the server. Anything else shows the raw action. */
type AuditLogEntry = {
  id: string;
  user: string;
  role: string;
  roleKey: string;
  verb: AuditVerb | null;
  action: string;
  category: string;
  entity: string;
  entityId: string;
  details: string;
  timestamp: string;
};

function titleCase(value: string): string {
  return value
    .replace(
      /[_.-]+/g,
      " ",
    )
    .replace(
      /\b\w/g,
      c => c.toUpperCase(),
    );
}

/** The design app's audit-log role tints (Tenant Admin → info, Operations Manager → accent, the rest → warning). */
const roleColors: Record<string, string> = {
  ENTERPRISE_ADMIN: "bg-info/15 text-info border-info/30",
  AGGREGATOR_ADMIN: "bg-info/15 text-info border-info/30",
  OWNER_OPERATOR: "bg-info/15 text-info border-info/30",
  OPERATIONS_MANAGER: "bg-accent/15 text-accent border-accent/30",
};
const DEFAULT_ROLE_COLOR = "bg-warning/15 text-warning border-warning/30";

const actionColors: Record<AuditVerb, string> = {
  create: "bg-success/20 text-success border-success/30",
  update: "bg-primary/20 text-primary border-primary/30",
  delete: "bg-destructive/20 text-destructive border-destructive/30",
};
const DEFAULT_ACTION_COLOR = "bg-muted text-muted-foreground border-border";

// The design app's card, verbatim. The shared shadcn `Card` adds a border and shadow it doesn't have.
const CARD = "rounded-2xl surface-sleek text-card-foreground bg-card/50 border-border/50";

const COLUMN_COUNT = 7;

const PAGE_SIZE = 10;
const EXPORT_BATCH = 100;
/** The server writes at most this many rows into a report, newest first. */
const REPORT_MAX_ROWS = 5000;

function toEntry(log: AuditEvent, names: Map<string, string>): AuditLogEntry {
  return {
    id: log.id,
    user: names.get(log.actorId) || log.actorName || log.actorEmail || (log.actorId ? "Unknown user" : "System"),
    role: log.actorRole ? getRoleLabel(log.actorRole) : "-",
    roleKey: log.actorRole,
    verb: log.verb,
    action: log.action,
    category: log.entityType ? titleCase(log.entityType) : "-",
    entity: log.entityLabel || log.entityId || "-",
    entityId: log.entityLabel ? log.entityId : "",
    details: log.summary || "-",
    timestamp: log.occurredAt,
  };
}

const formatTimestamp = (at: string) => formatDateTime(at);

/**
 * Settings → Audit Log. Routed directly from `shared/lib/route.tsx`.
 * Filtering, paging and the stat cards come from the server
 * (`GET /auth/activity-log/events`), so the counts cover every matching event,
 * not the loaded page. Generate Report downloads the same filters as a CSV.
 */
export function AuditLogPanel() {
  const usersQuery = useQuery(getOrganizationUsersQueryOptions());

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
  ] = useState<FilterValues>({});
  const [
    isGenerating,
    setIsGenerating,
  ] = useState(false);

  const debouncedSearch = useDebouncedValue(
    search.trim(),
    300,
  );
  const serverFilters = useMemo<AuditEventsFilters>(
    () => {
      const category = filters.category;
      const range = filters.timestamp;
      const from = range?.enabled && range.dateFrom ? startOfDay(`${range.dateFrom}T00:00:00`) : null;
      const to = range?.enabled && range.dateTo ? endOfDay(`${range.dateTo}T00:00:00`) : null;
      return {
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(status !== "all" ? { verb: status as AuditVerb } : {}),
        ...(category?.enabled && category.value ? { entityType: category.value as string } : {}),
        ...(from ? { from: from.toISOString() } : {}),
        ...(to ? { to: to.toISOString() } : {}),
      };
    },
    [
      debouncedSearch,
      status,
      filters,
    ],
  );

  const {
    page, setPage,
  } = useServerPagination(
    [serverFilters],
    PAGE_SIZE,
  );
  const activityQuery = useQuery(getAuditEventsQueryOptions({
    params: {
      ...serverFilters, page, limit: PAGE_SIZE,
    },
  }));
  const result = activityQuery.data?.data;

  const names = useMemo(
    () => new Map(
      (usersQuery.data?.data.users ?? []).map(u => [
        u.userId,
        u.profile?.fullName || u.email,
      ]),
    ),
    [usersQuery.data],
  );
  const entries = useMemo<AuditLogEntry[]>(
    () => (result?.items ?? []).map(log => toEntry(
      log,
      names,
    )),
    [
      result,
      names,
    ],
  );

  /** Every matching event, not just this page, for the Export menu. */
  const loadAllEntries = async () => {
    const all: AuditEvent[] = [];
    for (let next = 1; ; next++) {
      const res = await queryClient.fetchQuery(getAuditEventsQueryOptions({
        params: {
          ...serverFilters, page: next, limit: EXPORT_BATCH,
        },
      }));
      all.push(...res.data.items);
      if (res.data.items.length < EXPORT_BATCH || all.length >= res.data.total)
        break;
    }
    return all.map(log => toEntry(
      log,
      names,
    ));
  };

  const filterFields: FilterField[] = [
    {
      type: "select",
      key: "category",
      label: "Category",
      options: (result?.categories ?? []).map(c => ({
        value: c, label: titleCase(c),
      })),
    },
    {
      type: "daterange", key: "timestamp", label: "Date & Time Range",
    },
  ];

  const handleGenerateReport = async () => {
    setIsGenerating(true);
    try {
      const blob = await queryClient.fetchQuery(getAuditReportQueryOptions({
        params: {
          ...serverFilters, timezone: browserTimeZone(),
        },
      }));
      const url = URL.createObjectURL(blob as Blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "audit-report.csv";
      a.click();
      URL.revokeObjectURL(url);
      const total = result?.total ?? 0;
      const rows = Math.min(
        total,
        REPORT_MAX_ROWS,
      );
      toast.success(total > REPORT_MAX_ROWS
        ? `Report generated for the newest ${rows.toLocaleString()} of ${total.toLocaleString()} events`
        : `Report generated for ${rows.toLocaleString()} events`);
    }
    catch {
      toast.error("Couldn't generate the report. Try again.");
    }
    finally {
      setIsGenerating(false);
    }
  };

  const stats = [
    {
      label: "Total Events", value: result?.total ?? 0, icon: Activity, tint: "bg-primary/20", color: "text-primary",
    },
    {
      label: "Creates", value: result?.counts.create ?? 0, icon: FilePlus2, tint: "bg-success/20", color: "text-success",
    },
    {
      label: "Updates", value: result?.counts.update ?? 0, icon: FilePen, tint: "bg-primary/20", color: "text-primary",
    },
    {
      label: "Deletes", value: result?.counts.delete ?? 0, icon: FileX2, tint: "bg-destructive/20", color: "text-destructive",
    },
  ];

  const hasActiveFilters = !!search || status !== "all" || Object.values(filters).some(f => f?.enabled);

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {stats.map(s => (
            <div
              key={s.label}
              className={CARD}
            >
              <div className="p-4">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "h-10 w-10 rounded-lg flex items-center justify-center shrink-0",
                    s.tint,
                  )}
                  >
                    <s.icon className={cn(
                      "h-5 w-5",
                      s.color,
                    )}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">{s.label}</p>
                    {activityQuery.isLoading
                      ? <Skeleton className="h-7 w-10" />
                      : <p className="text-xl font-bold truncate">{s.value}</p>}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className={CARD}>
          <div className="space-y-1.5 p-6 pb-4 flex flex-row items-start justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
                <ListChecks className="h-5 w-5" />
                Activity Log
              </h3>
              <p className="text-sm text-muted-foreground mt-1.5">
                Your activity and changes on the platform, listed with their dates and details.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <ExportButton
                rows={entries}
                loadRows={loadAllEntries}
                filename="audit-log"
                columns={[
                  {
                    header: "User", accessor: "user",
                  },
                  {
                    header: "Role", accessor: "role",
                  },
                  {
                    header: "Action", accessor: e => titleCase(e.verb ?? e.action),
                  },
                  {
                    header: "Category", accessor: "category",
                  },
                  {
                    header: "Entity", accessor: "entity",
                  },
                  {
                    header: "Record ID", accessor: e => e.entityId || e.entity,
                  },
                  {
                    header: "Details", accessor: "details",
                  },
                  {
                    header: "Timestamp", accessor: e => formatTimestamp(e.timestamp),
                  },
                ]}
              />
              <Button
                variant="gradient"
                onClick={handleGenerateReport}
                loading={isGenerating}
              >
                <Download className="h-4 w-4 mr-2" />
                Generate Report
              </Button>
            </div>
          </div>
          <div className="p-6 pt-0 space-y-4">
            <TableToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search by user, entity or details..."
              status={status}
              onStatusChange={setStatus}
              statusOptions={[
                {
                  value: "all", label: "All actions",
                },
                {
                  value: "create", label: "Create",
                },
                {
                  value: "update", label: "Update",
                },
                {
                  value: "delete", label: "Delete",
                },
              ]}
              filterEntity="events"
              filterFields={filterFields}
              filterValues={filters}
              onFiltersApply={setFilters}
            />
            <div className="rounded-md border border-border/50 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border/50">
                    <TableHead>User</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Entity</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead>Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activityQuery.isLoading
                    ? Array.from({ length: 5 }).map((_, i) => (
                        <TableRow
                          key={`skeleton-${i}`}
                          className="border-border/50"
                        >
                          {Array.from({ length: COLUMN_COUNT }).map((__, j) => (
                            <TableCell key={j}>
                              <Skeleton className="h-4 w-full" />
                            </TableCell>
                          ))}
                        </TableRow>
                      ))
                    : activityQuery.isError
                      ? (
                          <TableRow>
                            <TableCell
                              colSpan={COLUMN_COUNT}
                              className="text-center py-8"
                            >
                              <p className="text-destructive">Unable to load the audit log.</p>
                              <Button
                                variant="link"
                                className="mt-1"
                                onClick={() => activityQuery.refetch()}
                              >
                                Retry
                              </Button>
                            </TableCell>
                          </TableRow>
                        )
                      : entries.length === 0
                        ? (
                            <TableRow>
                              <TableCell
                                colSpan={COLUMN_COUNT}
                                className="text-center py-8 text-muted-foreground"
                              >
                                {hasActiveFilters ? "No audit events match your filters." : "No audit events recorded yet."}
                              </TableCell>
                            </TableRow>
                          )
                        : entries.map(e => (
                            <TableRow
                              key={e.id}
                              className="border-border/50"
                            >
                              <TableCell className="font-medium">{e.user}</TableCell>
                              <TableCell>
                                <div className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 gap-1 font-medium ${roleColors[e.roleKey] ?? DEFAULT_ROLE_COLOR}`}>
                                  <Shield className="h-3 w-3" />
                                  {e.role}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 shadow-sm hover:bg-primary/90 ${e.verb ? actionColors[e.verb] : DEFAULT_ACTION_COLOR}`}>
                                  {titleCase(e.verb ?? e.action)}
                                </div>
                              </TableCell>
                              <TableCell>{e.category}</TableCell>
                              <TableCell>
                                <p>{e.entity}</p>
                                {e.entityId && <p className="text-xs text-muted-foreground">{e.entityId}</p>}
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground max-w-md truncate">{e.details}</TableCell>
                              <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{formatTimestamp(e.timestamp)}</TableCell>
                            </TableRow>
                          ))}
                </TableBody>
              </Table>
            </div>
            <FleetTablePager
              page={page}
              pageSize={PAGE_SIZE}
              total={result?.total ?? 0}
              onPageChange={setPage}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
