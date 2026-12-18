import type {
  ViolationListItem, ViolationsQuery,
} from "@truckmoov/api/fleet";
import type { SeverityFilter } from "@/features/fleet/components/ui/violations/ViolationsSeverityFilter";
import type { TypeFilter } from "@/features/fleet/components/ui/violations/ViolationsTypeFilter";
import { useQueryClient } from "@tanstack/react-query";
import {
  getViolationsQueryOptions, useViolations,
} from "@truckmoov/api/fleet";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  Download, Eye, MapPin, Search, X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PaginationBar } from "@/components/shadcn/data-table";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { ViolationsSeverityFilter } from "@/features/fleet/components/ui/violations/ViolationsSeverityFilter";
import { ViolationsTableState } from "@/features/fleet/components/ui/violations/ViolationsTableState";
import { ViolationStatusSelect } from "@/features/fleet/components/ui/violations/ViolationStatusSelect";
import { ViolationsTypeFilter } from "@/features/fleet/components/ui/violations/ViolationsTypeFilter";
import {
  capitalize, CARD_CLASS, downloadViolationsCsv, EXPORT_BUTTON_CLASS, formatViolationDate, formatViolationDateCompact, GHOST_ROW_BUTTON_CLASS, INPUT_CLASS, PILL_SHADOW_CLASS, SEARCH_ICON_CLASS, SEVERITY_CLASS, TABLE_CLASS, TBODY_CLASS, TD_CLASS, TH_CLASS, TH_RIGHT_CLASS, THEAD_CLASS, TR_CLASS, VIOLATION_STATUS_LABEL, violationLocation, violationTypeLabel,
} from "@/features/fleet/components/ui/violations/violationsUi";
import { useDebouncedValue } from "@/features/fleet/utils/fleetFinancials";

/** The backend's page cap, used to pull every row for an export. */
const EXPORT_PAGE = 500;

const vehicleName = (e: ViolationListItem) => e.vehicleName || "-";
const vehiclePlate = (e: ViolationListItem) => e.vehiclePlate || "-";
const driverName = (e: ViolationListItem) => e.driverName || "-";

/**
 * Violation Events: one row per violation, searched, filtered and paged by `/fleet/violations`.
 * `query` sets the entity, the period and, inside a details dialog, the vehicle or driver
 * (`scope`), whose own column is then left out.
 */
export function ViolationEventsTab({
  query,
  scope,
  typeLabel = violationTypeLabel,
  description,
  typeFilter,
  filterChips = [],
}: {
  query: ViolationsQuery;
  scope?: "vehicle" | "driver";
  typeLabel?: (type: string) => string;
  description?: string;
  typeFilter?: {
    value: TypeFilter; onChange: (v: TypeFilter) => void;
  };
  filterChips?: {
    key: string; label: string; onClear: () => void;
  }[];
}) {
  const queryClient = useQueryClient();
  const individual = useIsOwnerOperatorAccount();
  const [
    selected,
    setSelected,
  ] = useState<ViolationListItem | null>(null);
  const [
    severity,
    setSeverity,
  ] = useState<SeverityFilter>("all");
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    exporting,
    setExporting,
  ] = useState(false);
  const debouncedSearch = useDebouncedValue(search.trim());

  const filters: ViolationsQuery = {
    ...query,
    severity: severity === "all" ? undefined : severity,
    search: debouncedSearch || undefined,
  };
  const {
    page, pageSize, pagination,
  } = useServerPagination([filters]);
  const eventsQuery = useViolations({
    ...filters,
    page,
    limit: pageSize,
  });
  const items = eventsQuery.data?.data.items ?? [];
  const total = eventsQuery.data?.data.itemsMeta.total ?? 0;

  const scoped = !!scope;
  const showVehicle = scope !== "vehicle";
  const showDriver = scope !== "driver" && !individual;
  const colSpan = 9 + (showVehicle ? 1 : 0) + (showDriver ? 1 : 0);

  const handleExport = async () => {
    setExporting(true);
    try {
      const rows: ViolationListItem[] = [];
      for (let p = 1; ; p++) {
        const res = await queryClient.fetchQuery(getViolationsQueryOptions({
          ...filters,
          page: p,
          limit: EXPORT_PAGE,
        }));
        rows.push(...res.data.items);
        if (p >= res.data.itemsMeta.totalPages)
          break;
      }
      downloadViolationsCsv(
        "violation_events",
        [
          "Event ID",
          ...(individual ? [] : ["Driver"]),
          "Vehicle",
          "Violation Type",
          "Triggered Rule",
          "Recorded",
          "Threshold",
          "Severity",
          "Status",
          "Location",
          "Date & Time",
        ],
        rows.map(e => [
          e.id,
          ...(individual ? [] : [driverName(e)]),
          e.vehicleName ? `${e.vehicleName} ${vehiclePlate(e)}` : vehiclePlate(e),
          typeLabel(e.type),
          e.ruleName,
          e.recordedValue,
          e.threshold,
          capitalize(e.severity),
          VIOLATION_STATUS_LABEL[e.status],
          violationLocation(e),
          formatViolationDate(e.occurredAt),
        ]),
      );
    }
    catch (error) {
      toast.error((error as Error).message);
    }
    finally {
      setExporting(false);
    }
  };

  const searchRow = (
    <div className={scoped ? "flex gap-2" : "flex flex-wrap items-center gap-2"}>
      <div className={scoped ? "relative flex-1" : "relative flex-1 min-w-[200px]"}>
        <Search className={SEARCH_ICON_CLASS} />
        <input
          className={INPUT_CLASS}
          placeholder={scope === "driver" ? "Search by vehicle, rule or event ID..." : individual ? (scope === "vehicle" ? "Search by rule or event ID..." : "Search by vehicle, rule or event ID...") : scope === "vehicle" ? "Search by driver, rule or event ID..." : "Search by driver, vehicle, rule or event ID..."}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>
      {typeFilter && (
        <ViolationsTypeFilter
          value={typeFilter.value}
          onChange={typeFilter.onChange}
        />
      )}
      <ViolationsSeverityFilter
        value={severity}
        onChange={setSeverity}
        large={scoped}
      />
    </div>
  );
  const chipsRow = filterChips.length > 0 && (
    <div className="flex flex-wrap items-center gap-2">
      {filterChips.map(c => (
        <span
          key={c.key}
          className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 pl-3 pr-1 py-0.5 text-xs font-medium text-foreground"
        >
          {c.label}
          <button
            type="button"
            className="rounded-full p-0.5 hover:bg-primary/20"
            aria-label={`Clear ${c.label}`}
            onClick={c.onClear}
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
    </div>
  );

  return (
    <div className={CARD_CLASS}>
      <div className={scoped ? "p-6 pb-4 flex flex-row items-start justify-between gap-4 space-y-0" : "flex flex-col p-6 pb-4 space-y-4"}>
        <div className={scoped ? "contents" : "flex items-start justify-between gap-3"}>
          <div>
            <h3 className={scoped ? "font-semibold tracking-tight text-foreground font-display text-base" : "text-base font-semibold leading-none tracking-tight text-foreground font-display"}>Violation Events</h3>
            <p className="text-sm text-muted-foreground">
              {description ?? "Individual incidents that met an active violation rule."}
            </p>
          </div>
          <button
            type="button"
            className={EXPORT_BUTTON_CLASS}
            disabled={exporting || total === 0}
            onClick={() => void handleExport()}
          >
            <Download className="h-4 w-4 mr-2" />
            {exporting ? "Exporting..." : "Export Data"}
          </button>
        </div>
        {!scoped && searchRow}
        {!scoped && chipsRow}
      </div>
      <div className={scoped ? "p-6 pt-0 space-y-3" : "p-6 pt-0"}>
        {scoped && searchRow}
        <div className={scoped ? "overflow-x-auto rounded-xl border" : "contents"}>
          <div className="relative w-full overflow-auto">
            <table className={scoped ? `${TABLE_CLASS} min-w-[1100px]` : TABLE_CLASS}>
              <thead className={THEAD_CLASS}>
                <tr className={TR_CLASS}>
                  {showVehicle && <th className={TH_CLASS}>Vehicle</th>}
                  {showDriver && <th className={TH_CLASS}>Driver</th>}
                  <th className={TH_CLASS}>Violation Type</th>
                  <th className={TH_CLASS}>Triggered Rule</th>
                  <th className={TH_CLASS}>Recorded</th>
                  <th className={TH_CLASS}>Threshold</th>
                  <th className={TH_CLASS}>Severity</th>
                  <th className={TH_CLASS}>Status</th>
                  <th className={TH_CLASS}>Location</th>
                  <th className={TH_CLASS}>Date & Time</th>
                  <th className={TH_RIGHT_CLASS}>Action</th>
                </tr>
              </thead>
              <tbody className={TBODY_CLASS}>
                <ViolationsTableState
                  colSpan={colSpan}
                  isLoading={eventsQuery.isLoading}
                  isError={eventsQuery.isError}
                  onRetry={() => void eventsQuery.refetch()}
                  isEmpty={items.length === 0}
                  emptyText={search.trim() || severity !== "all" || filterChips.length > 0 ? "No events match your filters." : "No violation events recorded."}
                />
                {!eventsQuery.isLoading && !eventsQuery.isError && items.map(e => (
                  <tr
                    key={e.id}
                    className={TR_CLASS}
                  >
                    {showVehicle && (
                      <td className={TD_CLASS}>
                        <div className="min-w-0">
                          <p className="font-medium truncate">{vehicleName(e)}</p>
                          <p className="text-xs text-muted-foreground truncate">{vehiclePlate(e)}</p>
                        </div>
                      </td>
                    )}
                    {showDriver && <td className={`${TD_CLASS} font-medium whitespace-nowrap`}>{driverName(e)}</td>}
                    <td className={TD_CLASS}>{typeLabel(e.type)}</td>
                    <td className={`${TD_CLASS} text-sm`}>{e.ruleName}</td>
                    <td className={TD_CLASS}>{e.recordedValue}</td>
                    <td className={TD_CLASS}>{e.threshold}</td>
                    <td className={TD_CLASS}>
                      <div className={`${PILL_SHADOW_CLASS} ${SEVERITY_CLASS[e.severity]}`}>{capitalize(e.severity)}</div>
                    </td>
                    <td className={TD_CLASS}>
                      <ViolationStatusSelect violation={e} />
                    </td>
                    <td className={`${TD_CLASS} whitespace-nowrap`}>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-destructive" />
                        {violationLocation(e)}
                      </span>
                    </td>
                    <td className={`${TD_CLASS} whitespace-nowrap`}>{scoped ? formatViolationDateCompact(e.occurredAt) : formatViolationDate(e.occurredAt)}</td>
                    <td className={`${TD_CLASS} text-right`}>
                      <button
                        type="button"
                        className={GHOST_ROW_BUTTON_CLASS}
                        onClick={() => setSelected(e)}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View Event
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <PaginationBar pagination={pagination(total)} />
      </div>
      <ViolationEventDialog
        event={selected && (items.find(i => i.id === selected.id) ?? selected)}
        onClose={() => setSelected(null)}
        typeLabel={typeLabel}
        description={scope === "driver" ? "Incident details and where the violation happened." : undefined}
      />
    </div>
  );
}

/** The "Violation Event Details" dialog a View Event row button opens. */
export function ViolationEventDialog({
  event,
  onClose,
  typeLabel = violationTypeLabel,
  description = "Incident details and the location at the time of the violation.",
}: {
  event: ViolationListItem | null;
  onClose: () => void;
  typeLabel?: (type: string) => string;
  description?: string;
}) {
  const individual = useIsOwnerOperatorAccount();
  return (
    <Dialog
      open={!!event}
      onOpenChange={open => !open && onClose()}
    >
      <DialogContent className="sm:max-w-[760px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Violation Event Details</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {event && (
          <div className="space-y-4 text-sm min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold">{typeLabel(event.type)}</h3>
              <div className={`${PILL_SHADOW_CLASS} ${SEVERITY_CLASS[event.severity]}`}>{capitalize(event.severity)}</div>
              <ViolationStatusSelect violation={event} />
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
              {[
                [
                  "Vehicle",
                  [
                    event.vehicleName,
                    event.vehiclePlate,
                  ].filter(Boolean).join(" · ") || "-",
                ],
                ...(individual
                  ? []
                  : [
                      [
                        "Driver at time of incident",
                        driverName(event),
                      ],
                    ]),
                [
                  "Date & Time",
                  formatViolationDate(event.occurredAt),
                ],
                [
                  "Triggered Rule",
                  event.ruleName,
                ],
                [
                  "Recorded Value",
                  event.recordedValue,
                ],
                [
                  "Rule Threshold",
                  event.threshold,
                ],
                [
                  "Location",
                  violationLocation(event),
                ],
              ].map(([
                label,
                value,
              ]) => (
                <div
                  key={label}
                  className="min-w-0"
                >
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="font-medium break-words mt-1">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
