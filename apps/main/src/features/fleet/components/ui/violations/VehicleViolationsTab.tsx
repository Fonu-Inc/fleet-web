import type {
  ViolationSubject, ViolationType,
} from "@truckmoov/api/fleet";
import type { SeverityFilter } from "@/features/fleet/components/ui/violations/ViolationsSeverityFilter";
import {
  ArrowRight, Download, Search,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { ViolationQuotaCell } from "@/features/fleet/components/ui/violations/ViolationQuotaCell";
import { ViolationsSeverityFilter } from "@/features/fleet/components/ui/violations/ViolationsSeverityFilter";
import { ViolationsTableState } from "@/features/fleet/components/ui/violations/ViolationsTableState";
import {
  CARD_CLASS, downloadViolationsCsv, EXPORT_BUTTON_CLASS, formatViolationDate, GHOST_ROW_BUTTON_CLASS, INPUT_CLASS, PILL_SHADOW_CLASS, quotaLabel, SEARCH_ICON_CLASS, severeCount, SEVERITY_CLASS, TABLE_CLASS, TBODY_CLASS, TD_CLASS, TH_CLASS, TH_RIGHT_CLASS, THEAD_CLASS, TR_CLASS, violationTypeLabel,
} from "@/features/fleet/components/ui/violations/violationsUi";

/** One row per vehicle from the violations summary; View Events opens the Violation Events tab filtered to that vehicle. */
export function VehicleViolationsTab({
  subjects,
  periodLabel,
  isLoading,
  isError,
  onRetry,
  onViewEvents,
}: {
  subjects: ViolationSubject[];
  periodLabel: string;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onViewEvents: (vehicleId: string, type?: ViolationType) => void;
}) {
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
        severe: severeCount(s.bySeverity),
        mostFrequentType: s.mostFrequent,
        mostFrequent: violationTypeLabel(s.mostFrequent),
      })),
    [
      subjects,
      severity,
    ],
  );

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
      "High / Critical",
      "Most Frequent",
      "Quota",
      "Last Violation",
    ],
    filtered.map(r => [
      r.name,
      r.plate,
      r.total,
      r.severe,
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
                <th className={TH_CLASS}>High / Critical</th>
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
                    {r.severe > 0
                      ? (
                          <div
                            className={`${PILL_SHADOW_CLASS} ${SEVERITY_CLASS[r.bySeverity.critical > 0 ? "critical" : "high"]}`}
                            title={`${r.bySeverity.critical} critical · ${r.bySeverity.high} high`}
                          >
                            {r.severe}
                          </div>
                        )
                      : 0}
                  </td>
                  <td className={TD_CLASS}>
                    <button
                      type="button"
                      className="text-left hover:text-primary hover:underline underline-offset-4"
                      title={`View ${r.mostFrequent} events for this vehicle`}
                      onClick={() => onViewEvents(
                        r.subjectId,
                        r.mostFrequentType,
                      )}
                    >
                      {r.mostFrequent}
                    </button>
                  </td>
                  <td className={TD_CLASS}>
                    <ViolationQuotaCell quota={r.quota} />
                  </td>
                  <td className={`${TD_CLASS} whitespace-nowrap`}>{r.lastAt ? formatViolationDate(r.lastAt) : "-"}</td>
                  <td className={`${TD_CLASS} text-right`}>
                    <button
                      type="button"
                      className={GHOST_ROW_BUTTON_CLASS}
                      onClick={() => onViewEvents(r.subjectId)}
                    >
                      View Events
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
