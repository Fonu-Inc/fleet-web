import type { FilterValues } from "@/components/shadcn/table-toolbar";
import type { InsightSummary } from "@/features/fleet/utils/vehicleInsights";
import {
  Eye, Truck,
} from "lucide-react";
import { useState } from "react";
import { ExportButton } from "@/components/shadcn/export-button";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import {
  CARD_DESCRIPTION_CLASS,
  CARD_TITLE_CLASS,
} from "@/features/fleet/components/ui/insights/insightsUi";
import {
  CARD_CLASS,
  GHOST_ROW_BUTTON_CLASS,
  TBODY_CLASS,
  TD_CLASS,
  TH_CLASS,
  TH_RIGHT_CLASS,
  THEAD_CLASS,
  TR_CLASS,
} from "@/features/fleet/components/ui/violations/violationsUi";
import {
  formatKm,
  formatMinutes,
  formatPct,
} from "@/features/fleet/utils/vehicleInsights";

export type VehicleInsightRow = {
  id: string;
  name: string;
  registration: string;
  summary: InsightSummary | null;
  usage: {
    engineMinutes: number;
    idlePct: number | null;
    avgSpeedKmh: number | null;
    utilisationPct: number;
  } | null;
  focus: string;
};

const COLUMNS = [
  "Vehicle",
  "Distance",
  "Engine Hours",
  "Utilisation",
  "Engine Idling",
  "Average Speed",
  "Trips",
  "Focus",
];

/** The design app's per-vehicle table under the insights, with its own search and filter. */
export function VehiclePerformanceTable({
  rows, phrase, period, onView,
}: {
  rows: VehicleInsightRow[];
  /** "this week" etc. */
  phrase: string;
  period: string;
  onView: (id: string) => void;
}) {
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});

  const shown = rows.filter((row) => {
    const q = search.trim().toLowerCase();
    if (q && !`${row.name} ${row.registration}`.toLowerCase().includes(q))
      return false;
    const distance = filters.distance;
    if (distance?.enabled) {
      const km = row.summary?.current.distanceKm ?? 0;
      if ((distance.from && km < Number(distance.from)) || (distance.to && km > Number(distance.to)))
        return false;
    }
    return true;
  });

  return (
    <div className={CARD_CLASS}>
      <div className="flex flex-col p-6 pb-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className={CARD_TITLE_CLASS}>
              Vehicle Performance (
              {shown.length}
              )
            </h3>
            <p className={`${CARD_DESCRIPTION_CLASS} mt-1`}>
              Usage for each vehicle
              {" "}
              {phrase}
              .
            </p>
          </div>
          <ExportButton
            filename={`vehicle-insights-${period}`}
            rows={shown}
            columns={[
              {
                header: "Vehicle", accessor: r => r.name,
              },
              {
                header: "Registration", accessor: r => r.registration,
              },
              {
                header: "Distance (km)", accessor: r => (r.summary ? Math.round(r.summary.current.distanceKm) : ""),
              },
              {
                header: "Engine Time (min)", accessor: r => r.usage?.engineMinutes ?? "",
              },
              {
                header: "Utilisation (%)", accessor: r => r.usage?.utilisationPct ?? "",
              },
              {
                header: "Engine Idling (%)", accessor: r => r.usage?.idlePct ?? "",
              },
              {
                header: "Average Speed (km/h)", accessor: r => r.usage?.avgSpeedKmh ?? "",
              },
              {
                header: "Trips", accessor: r => r.summary?.current.trips ?? "",
              },
              {
                header: "Focus", accessor: r => r.focus,
              },
            ]}
          />
        </div>
        <TableToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by make, model or registration..."
          filterEntity="vehicles"
          filterFields={[
            {
              type: "range", key: "distance", label: "Distance (km)",
            },
          ]}
          filterValues={filters}
          onFiltersApply={setFilters}
        />
      </div>
      <div className="p-6 pt-0">
        <div className="overflow-x-auto">
          <div className="relative w-full overflow-auto">
            <table className="caption-bottom text-sm w-full min-w-max [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap">
              <thead className={THEAD_CLASS}>
                <tr className={TR_CLASS}>
                  {COLUMNS.map(c => (
                    <th
                      key={c}
                      className={TH_CLASS}
                    >
                      {c}
                    </th>
                  ))}
                  <th className={TH_RIGHT_CLASS}>Action</th>
                </tr>
              </thead>
              <tbody className={TBODY_CLASS}>
                {shown.length === 0
                  ? (
                      <tr className={TR_CLASS}>
                        <td
                          colSpan={9}
                          className={`${TD_CLASS} py-10 text-center text-sm text-muted-foreground`}
                        >
                          No vehicles match your search or filters.
                        </td>
                      </tr>
                    )
                  : shown.map(row => (
                      <tr
                        key={row.id}
                        className={TR_CLASS}
                      >
                        <td className={TD_CLASS}>
                          <div className="flex items-center gap-3">
                            <div
                              data-row-visual
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
                            >
                              <Truck className="h-5 w-5" />
                            </div>
                            <div data-row-visual>
                              <p className="font-medium">{row.name}</p>
                              {row.registration && <p className="text-xs text-muted-foreground">{row.registration}</p>}
                            </div>
                          </div>
                        </td>
                        <td className={TD_CLASS}>{row.summary ? formatKm(row.summary.current.distanceKm) : "—"}</td>
                        <td className={TD_CLASS}>{row.usage ? formatMinutes(row.usage.engineMinutes) : "—"}</td>
                        <td className={TD_CLASS}>{row.usage ? formatPct(row.usage.utilisationPct) : "—"}</td>
                        <td className={TD_CLASS}>{row.usage ? formatPct(row.usage.idlePct) : "—"}</td>
                        <td className={TD_CLASS}>{row.usage?.avgSpeedKmh == null ? "—" : `${row.usage.avgSpeedKmh} km/h`}</td>
                        <td className={TD_CLASS}>{row.summary ? row.summary.current.trips : "—"}</td>
                        <td className={TD_CLASS}>{row.focus}</td>
                        <td className={`${TD_CLASS} text-right`}>
                          <button
                            type="button"
                            className={GHOST_ROW_BUTTON_CLASS}
                            disabled={!row.summary}
                            onClick={() => onView(row.id)}
                          >
                            <Eye className="h-4 w-4" />
                            {" "}
                            View Insights
                          </button>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
