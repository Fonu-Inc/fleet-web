import type {
  ViolationsQuery, ViolationSubject,
} from "@truckmoov/api/fleet";
import type { SeverityFilter } from "@/features/fleet/components/ui/violations/ViolationsSeverityFilter";
import {
  Download, Eye, Repeat, Search, ShieldAlert, SlidersHorizontal, TriangleAlert,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { ViolationEventsTab } from "@/features/fleet/components/ui/violations/ViolationEventsTab";
import { ViolationQuotaCell } from "@/features/fleet/components/ui/violations/ViolationQuotaCell";
import { ViolationsSeverityFilter } from "@/features/fleet/components/ui/violations/ViolationsSeverityFilter";
import { ViolationsTableState } from "@/features/fleet/components/ui/violations/ViolationsTableState";
import {
  CARD_CLASS, downloadViolationsCsv, EXPORT_BUTTON_CLASS, formatViolationDate, GHOST_ROW_BUTTON_CLASS, INPUT_CLASS, PILL_SHADOW_CLASS, quotaLabel, SEARCH_ICON_CLASS, SEVERITY_CLASS, TABLE_CLASS, TBODY_CLASS, TD_CLASS, TH_CLASS, TH_RIGHT_CLASS, THEAD_CLASS, TR_CLASS, violationTypeLabel,
} from "@/features/fleet/components/ui/violations/violationsUi";

/** Literal class names so Tailwind keeps them. */
const KPI_TONE: Record<string, {
  bg: string; text: string;
}> = {
  primary: {
    bg: "bg-primary/10", text: "text-primary",
  },
  destructive: {
    bg: "bg-destructive/10", text: "text-destructive",
  },
  warning: {
    bg: "bg-warning/10", text: "text-warning",
  },
  success: {
    bg: "bg-success/10", text: "text-success",
  },
};

/** Vehicle Violations sub-tab — one row per vehicle from the violations summary; View Details opens that vehicle's events dialog. */
export function VehicleViolationsTab({
  subjects,
  periodQuery,
  periodLabel,
  isLoading,
  isError,
  onRetry,
}: {
  subjects: ViolationSubject[];
  /** The page's period, applied to the dialog's events too. */
  periodQuery: ViolationsQuery;
  periodLabel: string;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const individual = useIsOwnerOperatorAccount();
  const [
    selectedId,
    setSelectedId,
  ] = useState<string | null>(null);
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    severity,
    setSeverity,
  ] = useState<SeverityFilter>("all");

  // Vehicles with at least one violation of the chosen severity; their totals stay all severities.
  const rows = useMemo(
    () => subjects
      .filter(s => severity === "all" || s.bySeverity[severity] > 0)
      .map(s => ({
        ...s,
        name: s.name || "-",
        plate: s.plate || "-",
        mostFrequent: violationTypeLabel(s.mostFrequent),
      })),
    [
      subjects,
      severity,
    ],
  );

  const selected = selectedId ? rows.find(r => r.subjectId === selectedId) ?? null : null;

  const q = search.trim().toLowerCase();
  const filtered = q
    ? rows.filter(r => r.name.toLowerCase().includes(q) || r.plate.toLowerCase().includes(q))
    : rows;

  const handleExport = () => downloadViolationsCsv(
    "vehicle_violations",
    [
      "Vehicle",
      "Plate",
      "Total Violations",
      "Critical",
      "Most Frequent",
      "Quota",
      "Last Violation",
    ],
    filtered.map(r => [
      r.name,
      r.plate,
      r.total,
      r.critical,
      r.mostFrequent,
      quotaLabel(r.quota),
      r.lastAt ? formatViolationDate(r.lastAt) : "-",
    ]),
  );

  return (
    <div className={CARD_CLASS}>
      <div className="flex flex-col p-6 pb-4 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display">Vehicle Violations</h3>
            <p className="text-sm text-muted-foreground">
              {severity === "all"
                ? `One row per vehicle: recorded violations and quotas · ${periodLabel}`
                : `Vehicles with at least one ${severity} violation · ${periodLabel}`}
            </p>
          </div>
          <button
            type="button"
            className={EXPORT_BUTTON_CLASS}
            onClick={handleExport}
          >
            <Download className="h-4 w-4 mr-2" />
            Export Data
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className={SEARCH_ICON_CLASS} />
            <input
              className={INPUT_CLASS}
              placeholder="Search vehicles..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <ViolationsSeverityFilter
            value={severity}
            onChange={setSeverity}
          />
        </div>
      </div>
      <div className="p-6 pt-0">
        <div className="relative w-full overflow-auto">
          <table className={TABLE_CLASS}>
            <thead className={THEAD_CLASS}>
              <tr className={TR_CLASS}>
                <th className={TH_CLASS}>Vehicle</th>
                <th className={TH_CLASS}>Total Violations</th>
                <th className={TH_CLASS}>Critical</th>
                <th className={TH_CLASS}>Most Frequent</th>
                <th className={TH_CLASS}>Quota</th>
                <th className={TH_CLASS}>Last Violation</th>
                <th className={TH_RIGHT_CLASS}>Action</th>
              </tr>
            </thead>
            <tbody className={TBODY_CLASS}>
              <ViolationsTableState
                colSpan={7}
                isLoading={isLoading}
                isError={isError}
                onRetry={onRetry}
                isEmpty={filtered.length === 0}
                emptyText={q || severity !== "all" ? "No vehicles match your filters." : "No vehicle violations recorded."}
              />
              {!isLoading && !isError && filtered.map(r => (
                <tr
                  key={r.subjectId}
                  className={TR_CLASS}
                >
                  <td className={`${TD_CLASS} whitespace-nowrap`}>
                    <div>
                      <p className="font-medium">{r.name}</p>
                      <p className="text-xs text-muted-foreground">{r.plate}</p>
                    </div>
                  </td>
                  <td className={TD_CLASS}>{r.total}</td>
                  <td className={TD_CLASS}>
                    {r.critical > 0
                      ? <div className={`${PILL_SHADOW_CLASS} ${SEVERITY_CLASS.critical}`}>{r.critical}</div>
                      : r.critical}
                  </td>
                  <td className={TD_CLASS}>{r.mostFrequent}</td>
                  <td className={TD_CLASS}>
                    <ViolationQuotaCell quota={r.quota} />
                  </td>
                  <td className={`${TD_CLASS} whitespace-nowrap`}>{r.lastAt ? formatViolationDate(r.lastAt) : "-"}</td>
                  <td className={`${TD_CLASS} text-right`}>
                    <button
                      type="button"
                      className={GHOST_ROW_BUTTON_CLASS}
                      onClick={() => setSelectedId(r.subjectId)}
                    >
                      <Eye className="h-4 w-4 mr-1" />
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Dialog
        open={!!selected}
        onOpenChange={open => !open && setSelectedId(null)}
      >
        <DialogContent className="sm:max-w-[960px] max-h-[85vh] overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.name}</DialogTitle>
                <DialogDescription>{`${selected.plate} · All violations recorded for this vehicle · ${periodLabel}`}</DialogDescription>
              </DialogHeader>
              <div className="space-y-5 text-sm min-w-0">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    {
                      label: "Total Violations", value: selected.total, Icon: TriangleAlert, tone: "primary",
                    },
                    {
                      label: "Critical", value: selected.critical, Icon: ShieldAlert, tone: "destructive",
                    },
                    {
                      label: "Most Frequent", value: selected.mostFrequent, Icon: Repeat, tone: "warning",
                    },
                    {
                      label: "Quota Used", value: quotaLabel(selected.quota), Icon: SlidersHorizontal, tone: "success",
                    },
                  ].map(({
                    label, value, Icon, tone,
                  }) => (
                    <div
                      key={label}
                      className="rounded-2xl border border-border p-3 flex items-center gap-3 min-w-0"
                    >
                      <div className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center ${KPI_TONE[tone].bg}`}>
                        <Icon className={`h-5 w-5 ${KPI_TONE[tone].text}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground truncate">{label}</p>
                        <p className="text-lg font-semibold truncate">{value}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="min-w-0">
                  <ViolationEventsTab
                    scope="vehicle"
                    query={{
                      ...periodQuery,
                      vehicleId: selected.subjectId,
                    }}
                    description={individual ? "Every violation this vehicle has been involved in." : "Every violation this vehicle has been involved in, with the driver at the time."}
                  />
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
