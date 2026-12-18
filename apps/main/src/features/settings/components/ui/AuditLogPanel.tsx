import type {
  AuditEvent, AuditEventsFilters, AuditRecordReference, AuditVerb,
} from "@truckmoov/api/auth";
import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import { useQuery } from "@tanstack/react-query";
import {
  getAuditEventsQueryOptions, getOrganizationUsersQueryOptions,
} from "@truckmoov/api/auth";
import { useVehicle } from "@truckmoov/api/fleet";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  endOfDay, formatDateInTimezone, startOfDay,
} from "@truckmoov/app-core/utils/time-utils";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  Activity, ChevronRight, FilePen, FilePlus2, FileX2, ListChecks, Shield,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { ExportButton } from "@/components/shadcn/export-button";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { usePreferences } from "@/contexts/PreferencesContext";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { getRoleLabel } from "@/features/auth/utils/role-label";
import { AlertDetailsDialog } from "@/features/dashboard/components/ui/AlertDetailsDialog";
import { FleetTablePager } from "@/features/fleet/components/ui/FleetTablePager";
import { VehicleDetailsDialog } from "@/features/fleet/components/ui/vehicle-details/VehicleDetailsDialog";
import { useDebouncedValue } from "@/features/fleet/utils/fleetFinancials";
import { cn } from "@/lib/utils";

/** The design app's three action badges, classified by the server. Anything else shows the raw action. */
type AuditLogEntry = {
  id: string;
  user: string;
  email: string;
  role: string;
  roleKey: string;
  verb: AuditVerb | null;
  action: string;
  activity: string;
  category: string;
  entity: string;
  entityId: string;
  rawEntityId: string;
  details: string;
  timestamp: string;
  ipAddress: string | null;
  device: string | null;
  metadata: Record<string, unknown>;
  references: Record<string, AuditRecordReference>;
  /** The record's own screen, when the app has one. */
  link: RecordLink | null;
};

type RecordLink = {
  kind: "alert" | "vehicle"; id: string;
};

const SYSTEM_ACTOR = "FleetPro (automatic)";

type FieldChange = {
  from: unknown; to: unknown;
};

/** Metadata the details view shows elsewhere or that only matters to the hash chain. */
const HIDDEN_METADATA = new Set([
  "changes",
  "ipAddress",
  "userAgent",
  "entityLabel",
]);

function titleCase(value: string): string {
  return value
    .replace(
      /([a-z0-9])([A-Z])/g,
      "$1 $2",
    )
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

const PAGE_SIZE = 10;
const EXPORT_BATCH = 100;

function isSystemEvent(log: AuditEvent) {
  return log.systemActor ?? (!log.actorId || log.actorId === "system" || log.actorRole === "system");
}

function personOf(log: AuditEvent, names: Map<string, string>, individual: boolean) {
  if (isSystemEvent(log))
    return SYSTEM_ACTOR;
  if (individual)
    return "You";
  return names.get(log.actorId) || log.actorName || log.actorEmail || "Unknown user";
}

function linkOf(log: AuditEvent): RecordLink | null {
  if (log.entityType === "alert" && log.entityId) {
    return {
      kind: "alert", id: log.entityId,
    };
  }
  if (log.entityType === "vehicle" && log.entityId) {
    return {
      kind: "vehicle", id: log.entityId,
    };
  }
  return null;
}

function toEntry(log: AuditEvent, names: Map<string, string>, individual: boolean): AuditLogEntry {
  const label = log.recordLabel || log.entityLabel;
  const person = !isSystemEvent(log) && !individual;
  return {
    id: log.id,
    user: personOf(
      log,
      names,
      individual,
    ),
    email: person ? log.actorEmail ?? "" : "",
    role: person && log.actorRole ? getRoleLabel(log.actorRole) : "-",
    roleKey: log.actorRole,
    verb: log.verb,
    action: log.action,
    activity: titleCase(log.action),
    category: log.entityType ? titleCase(log.entityType) : "-",
    entity: label || log.entityId || "-",
    entityId: label ? log.entityId : "",
    rawEntityId: log.entityId,
    details: log.summary || "-",
    timestamp: log.occurredAt,
    ipAddress: log.ipAddress ?? null,
    device: log.device ?? null,
    metadata: log.metadata ?? {},
    references: log.references ?? {},
    link: linkOf(log),
  };
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "")
    return "-";
  if (typeof value === "boolean")
    return value ? "Yes" : "No";
  if (typeof value === "object")
    return JSON.stringify(value);
  return String(value);
}

function changesOf(metadata: Record<string, unknown>): [string, FieldChange][] {
  const raw = metadata.changes;
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    return [];
  return Object.entries(raw as Record<string, FieldChange>).filter(([
    ,
    c,
  ]) => c && typeof c === "object" && "to" in c);
}

function recordedValues(metadata: Record<string, unknown>): [string, unknown][] {
  return Object.entries(metadata).filter(([
    k,
    v,
  ]) => !HIDDEN_METADATA.has(k) && v !== null && v !== undefined && v !== "");
}

const verbLabel = (e: AuditLogEntry) => (e.verb ? titleCase(e.verb) : "Activity");

/**
 * Settings → Audit Log. Routed directly from `shared/lib/route.tsx`.
 * Filtering, paging and the stat cards come from the server
 * (`GET /auth/activity-log/events`), so the counts cover every matching event,
 * not the loaded page. The design has no Role column for Owner-Operators.
 */
export function AuditLogPanel() {
  const usersQuery = useQuery(getOrganizationUsersQueryOptions());
  const individual = useIsOwnerOperatorAccount();
  const showPeople = !individual;
  const columnCount = showPeople ? 7 : 5;
  const { timezone } = usePreferences();
  const formatTimestamp = (at: string) => formatDateInTimezone(
    at,
    timezone,
    { hour12: false },
  );
  const [
    selected,
    setSelected,
  ] = useState<AuditLogEntry | null>(null);
  const [
    opened,
    setOpened,
  ] = useState<RecordLink | null>(null);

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
      individual,
    )),
    [
      result,
      names,
      individual,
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
      individual,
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
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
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
                  ...(showPeople
                    ? [
                        {
                          header: "User", accessor: "user" as const,
                        },
                        {
                          header: "Role", accessor: "role" as const,
                        },
                      ]
                    : []),
                  {
                    header: "Action", accessor: verbLabel,
                  },
                  {
                    header: "Activity", accessor: "activity",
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
                    header: "Date & Time", accessor: e => formatTimestamp(e.timestamp),
                  },
                  {
                    header: "IP Address", accessor: e => e.ipAddress ?? "",
                  },
                ]}
              />
            </div>
          </div>
          <div className="p-6 pt-0 space-y-4">
            <TableToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={individual ? "Search by record or details..." : "Search by user, record or details..."}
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
              <Table className="table-fixed min-w-[760px]">
                <TableHeader>
                  <TableRow className="border-border/50">
                    {showPeople && <TableHead className="w-[160px]">User</TableHead>}
                    {showPeople && <TableHead className="w-[170px]">Role</TableHead>}
                    <TableHead className="w-[120px]">Action</TableHead>
                    <TableHead className="w-[220px]">Record</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead className="w-[170px]">Date & Time</TableHead>
                    <TableHead className="w-10">
                      <span className="sr-only">Open</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activityQuery.isLoading
                    ? Array.from({ length: 5 }).map((_, i) => (
                        <TableRow
                          key={`skeleton-${i}`}
                          className="border-border/50"
                        >
                          {Array.from({ length: columnCount }).map((__, j) => (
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
                              colSpan={columnCount}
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
                                colSpan={columnCount}
                                className="text-center py-8 text-muted-foreground"
                              >
                                {hasActiveFilters ? "No audit events match your filters." : "No audit events recorded yet."}
                              </TableCell>
                            </TableRow>
                          )
                        : entries.map(e => (
                            <TableRow
                              key={e.id}
                              className="border-border/50 cursor-pointer"
                              tabIndex={0}
                              onClick={() => setSelected(e)}
                              onKeyDown={(ev) => {
                                if (ev.key === "Enter" || ev.key === " ") {
                                  ev.preventDefault();
                                  setSelected(e);
                                }
                              }}
                            >
                              {showPeople && <TableCell className="font-medium truncate">{e.user}</TableCell>}
                              {showPeople && (
                                <TableCell>
                                  <div className={`inline-flex max-w-full items-center rounded-full border px-2.5 py-0.5 text-xs gap-1 font-medium ${roleColors[e.roleKey] ?? DEFAULT_ROLE_COLOR}`}>
                                    <Shield className="h-3 w-3 shrink-0" />
                                    <span className="truncate">{e.role}</span>
                                  </div>
                                </TableCell>
                              )}
                              <TableCell>
                                <div
                                  className={`inline-flex max-w-full items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${e.verb ? actionColors[e.verb] : DEFAULT_ACTION_COLOR}`}
                                  title={e.activity}
                                >
                                  <span className="truncate">{verbLabel(e)}</span>
                                </div>
                              </TableCell>
                              <TableCell>
                                <p
                                  className="truncate font-medium"
                                  title={e.entity}
                                >
                                  {e.entity}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">{e.category}</p>
                              </TableCell>
                              <TableCell>
                                <p
                                  className="truncate text-sm"
                                  title={e.details}
                                >
                                  {e.details}
                                </p>
                                <p
                                  className="truncate text-xs text-muted-foreground"
                                  title={e.activity}
                                >
                                  {e.activity}
                                </p>
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{formatTimestamp(e.timestamp)}</TableCell>
                              <TableCell className="text-muted-foreground">
                                <ChevronRight className="h-4 w-4" />
                              </TableCell>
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
      <AuditEventDialog
        entry={selected}
        onClose={() => setSelected(null)}
        onOpen={(link) => {
          setSelected(null);
          setOpened(link);
        }}
        when={selected ? `${formatTimestamp(selected.timestamp)} (${timezone})` : ""}
      />
      <AlertDetailsDialog
        alertId={opened?.kind === "alert" ? opened.id : null}
        onClose={() => setOpened(null)}
      />
      <VehicleRecordDialog
        vehicleId={opened?.kind === "vehicle" ? opened.id : null}
        onClose={() => setOpened(null)}
      />
    </div>
  );
}

function DetailRow({
  label, children,
}: {
  label: string; children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium break-words">{children}</dd>
    </div>
  );
}

/** The vehicle's details dialog, loaded by id for an audit event that names it. */
function VehicleRecordDialog({
  vehicleId, onClose,
}: {
  vehicleId: string | null; onClose: () => void;
}) {
  const vehicleQuery = useVehicle(vehicleId ?? "");
  return (
    <VehicleDetailsDialog
      open={!!vehicleId && !!vehicleQuery.data?.data}
      onOpenChange={open => !open && onClose()}
      vehicle={vehicleId ? vehicleQuery.data?.data ?? null : null}
    />
  );
}

function OpenRecordButton({
  link, onOpen,
}: {
  link: RecordLink; onOpen: (link: RecordLink) => void;
}) {
  return (
    <Button
      variant="link"
      size="sm"
      className="h-auto p-0 text-xs"
      onClick={() => onOpen(link)}
    >
      {link.kind === "alert" ? "Open alert" : "Open vehicle"}
    </Button>
  );
}

function AuditEventDialog({
  entry, onClose, onOpen, when,
}: {
  entry: AuditLogEntry | null; onClose: () => void; onOpen: (link: RecordLink) => void; when: string;
}) {
  const changes = entry ? changesOf(entry.metadata) : [];
  const values = entry && changes.length === 0 ? recordedValues(entry.metadata) : [];
  return (
    <Dialog
      open={!!entry}
      onOpenChange={open => !open && onClose()}
    >
      <DialogContent className="sm:max-w-[640px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Activity details</DialogTitle>
          <DialogDescription>{entry?.details}</DialogDescription>
        </DialogHeader>
        {entry && (
          <div className="space-y-5 text-sm min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${entry.verb ? actionColors[entry.verb] : DEFAULT_ACTION_COLOR}`}>
                {verbLabel(entry)}
              </div>
              <span className="text-muted-foreground">{entry.activity}</span>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
              <DetailRow label="When">{when}</DetailRow>
              <DetailRow label="Who">
                {entry.user}
                {entry.email && entry.email !== entry.user && <span className="block text-xs font-normal text-muted-foreground">{entry.email}</span>}
                {entry.role !== "-" && <span className="block text-xs font-normal text-muted-foreground">{entry.role}</span>}
              </DetailRow>
              <DetailRow label="Record">
                {entry.entity}
                <span className="block text-xs font-normal text-muted-foreground">{entry.category}</span>
                {entry.link && (
                  <OpenRecordButton
                    link={entry.link}
                    onOpen={onOpen}
                  />
                )}
              </DetailRow>
              {!entry.entityId && (
                <DetailRow label="Record ID">
                  <span className="font-mono text-xs">{entry.rawEntityId || "-"}</span>
                </DetailRow>
              )}
              <DetailRow label="IP address">{entry.ipAddress ?? "Not recorded"}</DetailRow>
              <DetailRow label="Device">{entry.device ?? "Not recorded"}</DetailRow>
            </dl>
            {changes.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold">What changed</h4>
                <div className="rounded-lg border border-border/50 overflow-hidden">
                  <Table className="table-fixed">
                    <TableHeader>
                      <TableRow className="border-border/50">
                        <TableHead className="w-1/3">Field</TableHead>
                        <TableHead>Before</TableHead>
                        <TableHead>After</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {changes.map(([
                        field,
                        c,
                      ]) => (
                        <TableRow
                          key={field}
                          className="border-border/50"
                        >
                          <TableCell className="font-medium break-words">{titleCase(field)}</TableCell>
                          <TableCell className="text-muted-foreground break-words">{formatValue(c.from)}</TableCell>
                          <TableCell className="break-words">{formatValue(c.to)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
            {values.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold">Recorded values</h4>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3 rounded-lg border border-border/50 p-3">
                  {values.map(([
                    k,
                    v,
                  ]) => {
                    const reference = entry.references[k];
                    if (!reference) {
                      return (
                        <DetailRow
                          key={k}
                          label={titleCase(k)}
                        >
                          {formatValue(v)}
                        </DetailRow>
                      );
                    }
                    return (
                      <DetailRow
                        key={k}
                        label={titleCase(k.replace(
                          /Id$/,
                          "",
                        ))}
                      >
                        {reference.label ?? formatValue(v)}
                        {reference.type === "vehicle" && reference.label && (
                          <OpenRecordButton
                            link={{
                              kind: "vehicle", id: reference.id,
                            }}
                            onOpen={onOpen}
                          />
                        )}
                      </DetailRow>
                    );
                  })}
                </dl>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
