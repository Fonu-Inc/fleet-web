import type { SystemAuditLogQuery } from "@truckmoov/api/auth";
import type {
  FilterDraft, FilterField,
} from "@/components/shadcn/platform-filter-popover";
import type {
  AuditView, UnifiedAuditEntry,
} from "@/features/audit/utils/unifiedAudit";
import {
  keepPreviousData, useQuery,
} from "@tanstack/react-query";
import {
  exportSystemAuditLog,
  getSystemAuditLogFiltersQueryOptions,
  getSystemAuditLogQueryOptions,
  getSystemAuditLogVerifyQueryOptions,
  getSystemSettingsQueryOptions,
} from "@truckmoov/api/auth";
import { downloadBlob } from "@truckmoov/app-core/utils/general-utils";
import {
  endOfDay, formatDateInTimezone, nowIso, startOfDay, toDateParam,
} from "@truckmoov/app-core/utils/time-utils";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  Archive, Download, Lock, Search, ShieldCheck,
} from "lucide-react";
import {
  useMemo, useRef, useState,
} from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import { PaginationBar } from "@/components/shadcn/data-table";
import { Input } from "@/components/shadcn/input";
import {
  buildEmptyDraft, PlatformFilterPopover,
} from "@/components/shadcn/platform-filter-popover";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { usePreferences } from "@/contexts/PreferencesContext";
import {
  outClass, sevClass,
} from "@/features/audit/components/ui/auditBadgeStyles";
import { AuditEntryDialog } from "@/features/audit/components/ui/AuditEntryDialog";
import { useHorizontalOverflow } from "@/features/audit/hooks/useHorizontalOverflow";
import {
  CATEGORY_LABELS,
  fromSystemAuditEntry,
  OUTCOME_LABELS,
  SEVERITY_LABELS,
  sourceLabel,
  VIEW_CATEGORIES,
  VIEW_HEADINGS,
  VIEW_LABELS,
  VIEWS,
} from "@/features/audit/utils/unifiedAudit";
import { useDebouncedValue } from "@/features/communications/useDebouncedValue";
import { cn } from "@/lib/utils";
import { KpiTile } from "@/shared/components/ui/KpiTile";

const PAGE_SIZE = 50;

function retentionLabel(days: number | undefined) {
  if (!days)
    return undefined;
  if (days % 365 === 0)
    return `${days / 365} year${days === 365 ? "" : "s"}`;
  return `${days} days`;
}

/**
 * One immutable cross-tenant audit log — security events, SIM activity and
 * platform operations — with saved views as tabs, kept in `?view=`. Replaces the old
 * Security section and Compliance & Audit page (both URLs redirect here).
 *
 * Search, filters, tabs and paging all go to GET /auth/system/audit-log, so
 * every view covers the whole trail.
 */
export default function AuditCompliancePage() {
  const [
    params,
    setParams,
  ] = useSearchParams();
  const { timezone } = usePreferences();

  const viewParam = params.get("view") as AuditView | null;
  const view: AuditView = viewParam && VIEWS.includes(viewParam) ? viewParam : "all";
  const setParam = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    Object.entries(patch).forEach(([
      k,
      v,
    ]) => (v === null ? p.delete(k) : p.set(
      k,
      v,
    )));
    setParams(
      p,
      { replace: true },
    );
  };

  const filtersQuery = useQuery(getSystemAuditLogFiltersQueryOptions());
  const options = filtersQuery.data?.data;
  const totalQuery = useQuery(getSystemAuditLogQueryOptions({ params: { limit: 1 } }));
  const verifyQuery = useQuery(getSystemAuditLogVerifyQueryOptions());
  const settingsQuery = useQuery(getSystemSettingsQueryOptions());
  const retention = retentionLabel(settingsQuery.data?.data?.retention?.auditLogRetentionDays);

  const fields: FilterField[] = useMemo(
    () => {
      const inView = VIEW_CATEGORIES[view];
      return [
        {
          key: "tenant", label: "Tenant", type: "select", options: (options?.tenants ?? []).map(t => ({
            value: t.tenantId, label: t.tenantName ?? t.tenantId,
          })),
        },
        {
          key: "actor", label: "Actor / user", type: "select", options: (options?.actors ?? []).map(a => ({
            value: a.email, label: a.name ? `${a.name} (${a.email})` : a.email,
          })),
        },
        {
          key: "eventType", label: "Event type", type: "select", options: (options?.actions ?? []).map(a => ({
            value: a, label: a,
          })),
        },
        {
          key: "category", label: "Category", type: "select", options: (options?.categories ?? [])
            .filter(c => !inView || inView.includes(c))
            .map(c => ({
              value: c, label: CATEGORY_LABELS[c],
            })),
        },
        {
          key: "outcome", label: "Outcome", type: "select", options: (options?.outcomes ?? []).map(o => ({
            value: o, label: OUTCOME_LABELS[o],
          })),
        },
        {
          key: "severity", label: "Severity", type: "select", options: (options?.severities ?? []).map(sv => ({
            value: sv, label: SEVERITY_LABELS[sv],
          })),
        },
        {
          key: "source", label: "Source", type: "select", options: (options?.services ?? []).map(sv => ({
            value: sv, label: sourceLabel(sv),
          })),
        },
        {
          key: "date", label: "Date range", type: "date",
        },
      ];
    },
    [
      options,
      view,
    ],
  );

  const [
    search,
    setSearch,
  ] = useState("");
  const debouncedSearch = useDebouncedValue(
    search.trim(),
    300,
  );
  const [
    draft,
    setDraft,
  ] = useState<FilterDraft>(() => {
    const d = buildEmptyDraft(fields);
    const t = params.get("tenant");
    if (t) {
      d.tenant = {
        enabled: true, value: t,
      };
    }
    return d;
  });

  const filterParams = useMemo(
    (): NonNullable<SystemAuditLogQuery["params"]> => {
      const pick = (k: string) => (draft[k]?.enabled ? draft[k]?.value || undefined : undefined);
      // Appending a time makes the yyyy-mm-dd parse as local midnight, not UTC.
      const from = draft.date?.enabled && draft.date.from ? startOfDay(`${draft.date.from}T00:00:00`) : null;
      const to = draft.date?.enabled && draft.date.to ? endOfDay(`${draft.date.to}T00:00:00`) : null;
      return {
        view,
        search: debouncedSearch || undefined,
        tenantId: pick("tenant"),
        actor: pick("actor"),
        action: pick("eventType"),
        category: pick("category") as NonNullable<SystemAuditLogQuery["params"]>["category"],
        outcome: pick("outcome") as NonNullable<SystemAuditLogQuery["params"]>["outcome"],
        severity: pick("severity") as NonNullable<SystemAuditLogQuery["params"]>["severity"],
        source: pick("source"),
        from: from?.toISOString(),
        to: to?.toISOString(),
      };
    },
    [
      draft,
      debouncedSearch,
      view,
    ],
  );
  const {
    page, pageSize, pagination,
  } = useServerPagination(
    [filterParams],
    PAGE_SIZE,
  );
  const liveQuery = useQuery({
    ...getSystemAuditLogQueryOptions({
      params: {
        ...filterParams,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      },
    }),
    placeholderData: keepPreviousData,
  });
  const isLoading = liveQuery.isLoading;
  const matching = liveQuery.data?.data?.total ?? 0;
  const rows: UnifiedAuditEntry[] = useMemo(
    () => liveQuery.data?.data?.items?.map(fromSystemAuditEntry) ?? [],
    [liveQuery.data],
  );

  const [
    isExporting,
    setIsExporting,
  ] = useState(false);
  const handleExport = async () => {
    setIsExporting(true);
    try {
      const blob = await exportSystemAuditLog({ params: filterParams });
      downloadBlob(
        blob,
        `platform_audit_log_${toDateParam(nowIso())}.csv`,
      );
    }
    catch {
      toast.error("Export failed");
    }
    finally {
      setIsExporting(false);
    }
  };

  // A row click picks an entry; otherwise `?event=<id>` (the notification deep link) does,
  // fetched on its own so it opens whatever page it sits on.
  const [
    picked,
    setPicked,
  ] = useState<UnifiedAuditEntry | null>(null);
  const eventParam = params.get("event");
  const eventQuery = useQuery({
    ...getSystemAuditLogQueryOptions({
      params: {
        id: eventParam ?? undefined, limit: 1,
      },
    }),
    enabled: Boolean(eventParam) && !picked,
  });
  const deepLinked = eventParam ? eventQuery.data?.data?.items?.[0] : undefined;
  const selected = picked ?? (deepLinked ? fromSystemAuditEntry(deepLinked) : null);
  const closeDetails = () => {
    setPicked(null);
    if (eventParam)
      setParam({ event: null });
  };

  const fmt = (ts: string) => formatDateInTimezone(
    ts,
    timezone,
    {
      day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    },
  );

  // Fleetflow hides its scroll hint at `xl`, so wide screens that still overflow
  // got no cue. Here the hint and the right-edge fade follow the real overflow.
  const tableRef = useRef<HTMLTableElement>(null);
  const {
    overflows, atEnd,
  } = useHorizontalOverflow(tableRef);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <KpiTile
          label="Total Entries"
          value={(totalQuery.data?.data?.total ?? 0).toLocaleString()}
          icon={Archive}
          loading={totalQuery.isLoading}
        />
        <KpiTile
          label="Immutability"
          value={verifyQuery.isError
            ? "Not checked"
            : verifyQuery.data?.data?.intact
              ? "Verified intact"
              : `Broken (${verifyQuery.data?.data?.brokenChains.length ?? 0} chains)`}
          tone={verifyQuery.data?.data && !verifyQuery.data.data.intact ? "warning" : "default"}
          icon={Lock}
          loading={verifyQuery.isLoading}
        />
        <KpiTile
          label="Retention (NCC)"
          value={retention ?? "-"}
          icon={ShieldCheck}
          loading={settingsQuery.isLoading}
        />
      </div>

      <Tabs
        value={view}
        onValueChange={(value) => {
          if (VIEWS.includes(value as AuditView)) {
            setParam({
              view: value, event: null,
            });
          }
        }}
        className="space-y-4"
      >
        <TabsList
          aria-label="Audit views"
          className="h-auto flex-wrap"
        >
          {VIEWS.map(v => (
            <TabsTrigger
              key={v}
              value={v}
            >
              {VIEW_LABELS[v]}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent
          value={view}
          className="mt-0"
        >
          <Card className="min-w-0">
            <CardHeader className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle>{VIEW_HEADINGS[view].title}</CardTitle>
                  <CardDescription>{VIEW_HEADINGS[view].description}</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleExport()}
                  loading={isExporting}
                  className="border-input bg-transparent"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Export Data
                </Button>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    aria-label="Search audit log"
                    placeholder="Search actor, event, resource, tenant, IP or service..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <PlatformFilterPopover
                  entity="audit entries"
                  fields={fields}
                  value={draft}
                  onApply={setDraft}
                  onReset={() => setDraft(buildEmptyDraft(fields))}
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {overflows && (
                <p
                  className={cn(
                    "text-xs text-muted-foreground",
                    atEnd && "invisible",
                  )}
                  aria-hidden={atEnd}
                >
                  Scroll sideways to see all columns →
                </p>
              )}
              <div className="relative">
                <div className="max-w-full overflow-x-auto rounded-xl border">
                  <Table
                    ref={tableRef}
                    className="min-w-[1180px]"
                  >
                    <TableHeader>
                      <TableRow>
                        <TableHead>Timestamp</TableHead>
                        <TableHead>Actor</TableHead>
                        <TableHead>Event</TableHead>
                        <TableHead>Outcome / Severity</TableHead>
                        <TableHead>Resource</TableHead>
                        <TableHead>Tenant</TableHead>
                        <TableHead>IP &amp; Location</TableHead>
                        <TableHead>Source</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {liveQuery.isError
                        ? (
                            <TableRow>
                              <TableCell
                                colSpan={9}
                                className="py-8 text-center text-muted-foreground"
                              >
                                Could not load the audit log.
                                {" "}
                                <Button
                                  variant="link"
                                  className="h-auto p-0"
                                  onClick={() => liveQuery.refetch()}
                                >
                                  Try again
                                </Button>
                              </TableCell>
                            </TableRow>
                          )
                        : isLoading && rows.length === 0
                          ? (
                              <TableRow>
                                <TableCell
                                  colSpan={9}
                                  className="py-8 text-center text-muted-foreground"
                                >
                                  Loading…
                                </TableCell>
                              </TableRow>
                            )
                          : rows.length === 0
                            ? (
                                <TableRow>
                                  <TableCell
                                    colSpan={9}
                                    className="py-8 text-center text-muted-foreground"
                                  >
                                    No audit entries match these filters.
                                  </TableCell>
                                </TableRow>
                              )
                            : rows.map(e => (
                                <TableRow
                                  key={e.id}
                                  className="cursor-pointer align-top"
                                  onClick={() => setPicked(e)}
                                >
                                  <TableCell className="whitespace-nowrap text-sm">{fmt(e.timestamp)}</TableCell>
                                  <TableCell>
                                    <div className="text-sm font-medium">{e.actorName}</div>
                                    {e.actorEmail && <div className="text-xs text-muted-foreground">{e.actorEmail}</div>}
                                  </TableCell>
                                  <TableCell>
                                    <div className="text-sm">{e.action}</div>
                                    <div className="text-xs text-muted-foreground">{CATEGORY_LABELS[e.category]}</div>
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex flex-wrap gap-1">
                                      <Badge
                                        variant="outline"
                                        className={cn(
                                          "rounded-full whitespace-nowrap",
                                          outClass[e.outcome],
                                        )}
                                      >
                                        {OUTCOME_LABELS[e.outcome]}
                                      </Badge>
                                      <Badge
                                        variant="outline"
                                        className={cn(
                                          "rounded-full whitespace-nowrap",
                                          sevClass[e.severity],
                                        )}
                                      >
                                        {SEVERITY_LABELS[e.severity]}
                                      </Badge>
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-sm">{e.resource}</TableCell>
                                  <TableCell className="text-sm">{e.tenantName}</TableCell>
                                  <TableCell>
                                    <div className="font-mono text-xs">{e.ipAddress ?? "-"}</div>
                                    <div className="text-xs text-muted-foreground">{e.location ?? "-"}</div>
                                    {e.device && <div className="text-xs text-muted-foreground">{e.device}</div>}
                                  </TableCell>
                                  <TableCell>
                                    <Badge
                                      variant="secondary"
                                      className="rounded-full"
                                    >
                                      {sourceLabel(e.source)}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={(ev) => {
                                        ev.stopPropagation();
                                        setPicked(e);
                                      }}
                                    >
                                      View
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              ))}
                    </TableBody>
                  </Table>
                </div>
                <div
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute inset-y-px right-px w-12 rounded-r-xl bg-gradient-to-l from-card to-transparent transition-opacity",
                    overflows && !atEnd ? "opacity-100" : "opacity-0",
                  )}
                />
              </div>
              <PaginationBar pagination={pagination(matching)} />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {`${matching.toLocaleString()} matching ${matching === 1 ? "entry" : "entries"} · ${VIEW_LABELS[view]}`}
                </span>
                <span className="flex items-center gap-1.5">
                  <Lock className="h-3 w-3" />
                  {retention ? `Entries are immutable. Retained for ${retention} per NCC regulatory requirement.` : "Entries are immutable."}
                </span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AuditEntryDialog
        entry={selected}
        onClose={closeDetails}
        formatTimestamp={fmt}
        retention={retention}
      />
    </div>
  );
}
