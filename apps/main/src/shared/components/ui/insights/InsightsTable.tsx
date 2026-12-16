import type { FilterValues } from "@/components/shadcn/table-toolbar";
import type {
  InsightKind, InsightSummary,
} from "@/shared/utils/insights";
import {
  Eye, Truck,
} from "lucide-react";
import { useState } from "react";
import { ExportButton } from "@/components/shadcn/export-button";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import {
  COUNT_BANDS,
  DISTANCE_BANDS,
  HOURS_BANDS,
  IDLE_PCT_BANDS,
  inBand,
  SCORE_BANDS,
  SPEED_BANDS,
} from "@/shared/components/ui/insights/insightBands";
import {
  CARD_CLASS,
  CARD_DESCRIPTION_CLASS,
  CARD_TITLE_CLASS,
  ROW_BUTTON_CLASS,
  TD_CLASS,
  TH_CLASS,
  TR_CLASS,
} from "@/shared/components/ui/insights/insightsClasses";
import {
  formatKm,
  formatMinutes,
  formatPct,
  ratingOf,
  SCORE_TITLE,
} from "@/shared/utils/insights";

export type InsightRow = {
  id: string;
  name: string;
  secondary?: string;
  summary: InsightSummary | null;
  usage: {
    engineMinutes: number;
    idlePct: number | null;
    avgSpeedKmh: number | null;
    utilisationPct: number;
  } | null;
  focus: string;
};

/** The design app's per-vehicle / per-driver table under the insights. */
export function InsightsTable({
  kind, rows, phrase, period, onView,
}: {
  kind: InsightKind;
  rows: InsightRow[];
  /** "this week" etc. */
  phrase: string;
  period: string;
  onView: (id: string) => void;
}) {
  const vehicle = kind === "vehicle";
  const noun = vehicle ? "vehicle" : "driver";
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});

  const score = (r: InsightRow) => r.summary?.scores?.overall ?? null;
  /** Each filter's value for a row, by filter key. */
  const measure = (row: InsightRow, key: string): number | null => {
    const s = row.summary;
    switch (key) {
      case "distance": return s ? s.current.distanceKm : null;
      case "engineHours": return row.usage ? row.usage.engineMinutes / 60 : null;
      case "idlePct": return row.usage?.idlePct ?? null;
      case "averageSpeed": return row.usage?.avgSpeedKmh ?? null;
      case "trips":
      case "completedTrips": return s ? s.current.trips : null;
      case "performanceScore": return score(row);
      case "drivingHours": return s ? s.current.drivingMinutes / 60 : null;
      case "idleHours": return s ? s.current.idleMinutes / 60 : null;
      default: return null;
    }
  };

  const shown = rows.filter((row) => {
    const q = search.trim().toLowerCase();
    if (q && !`${row.name} ${row.secondary ?? ""}`.toLowerCase().includes(q))
      return false;
    return Object.entries(filters).every(([
      key,
      f,
    ]) => !f?.enabled || !f.value || inBand(
      measure(
        row,
        key,
      ),
      f.value,
    ));
  });

  return (
    <div className={CARD_CLASS}>
      <div className="flex flex-col p-6 pb-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className={CARD_TITLE_CLASS}>
              {vehicle ? "Vehicle" : "Driver"}
              {" "}
              Performance (
              {shown.length}
              )
            </h3>
            <p className={`${CARD_DESCRIPTION_CLASS} mt-1`}>
              {vehicle
                ? `Figures and the top recommendation for each vehicle ${phrase}.`
                : `${SCORE_TITLE}, driving time, trips completed and idle time for each driver ${phrase}.`}
            </p>
          </div>
          <ExportButton
            filename={`${noun}-insights-${period}`}
            rows={shown}
            columns={vehicle
              ? [
                  {
                    header: "Vehicle", accessor: r => r.name,
                  },
                  {
                    header: "Registration", accessor: r => r.secondary ?? "",
                  },
                  {
                    header: "Distance Covered (km)", accessor: r => (r.summary ? Math.round(r.summary.current.distanceKm) : ""),
                  },
                  {
                    header: "Engine Hours (min)", accessor: r => r.usage?.engineMinutes ?? "",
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
                    header: "Top Focus", accessor: r => r.focus,
                  },
                ]
              : [
                  {
                    header: "Driver Name", accessor: r => r.name,
                  },
                  {
                    header: SCORE_TITLE, accessor: r => score(r) ?? "",
                  },
                  {
                    header: "Total Driving Time (min)", accessor: r => r.summary?.current.drivingMinutes ?? "",
                  },
                  {
                    header: "Total Trips Completed", accessor: r => r.summary?.current.trips ?? "",
                  },
                  {
                    header: "Total Idle Time (min)", accessor: r => r.summary?.current.idleMinutes ?? "",
                  },
                ]}
          />
        </div>
        <TableToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={vehicle ? "Search by make, model or registration..." : "Search by driver name..."}
          filterEntity={`${noun}s`}
          filterFields={(vehicle
            ? [
                [
                  "distance",
                  "Distance Covered (km)",
                  DISTANCE_BANDS,
                ],
                [
                  "engineHours",
                  "Engine Hours",
                  HOURS_BANDS,
                ],
                [
                  "idlePct",
                  "Idle Time (%)",
                  IDLE_PCT_BANDS,
                ],
                [
                  "averageSpeed",
                  "Average Speed (km/h)",
                  SPEED_BANDS,
                ],
                [
                  "trips",
                  "Trips",
                  COUNT_BANDS,
                ],
              ] as const
            : [
                [
                  "performanceScore",
                  SCORE_TITLE,
                  SCORE_BANDS,
                ],
                [
                  "drivingHours",
                  "Total Driving Time (hours)",
                  HOURS_BANDS,
                ],
                [
                  "completedTrips",
                  "Trips Completed",
                  COUNT_BANDS,
                ],
                [
                  "idleHours",
                  "Total Idle Time (hours)",
                  HOURS_BANDS,
                ],
              ] as const).map(([
            key,
            label,
            options,
          ]) => ({
            type: "select" as const, key, label, options,
          }))}
          filterValues={filters}
          onFiltersApply={setFilters}
        />
      </div>
      <div className="p-6 pt-0">
        <div className="overflow-x-auto">
          <div className="relative w-full overflow-auto">
            <table className="caption-bottom text-sm w-full min-w-max [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap">
              <thead className="[&_tr]:border-b">
                <tr className={TR_CLASS}>
                  {(vehicle
                    ? [
                        "Vehicle",
                        "Distance Covered",
                        "Engine Hours",
                        "Engine Idling",
                        "Average Speed",
                        "Trips",
                        "Top Focus",
                      ]
                    : [
                        "Driver Name",
                        SCORE_TITLE,
                        "Total Driving Time",
                        "Total Trips Completed",
                        "Total Idle Time",
                      ]).map(c => (
                    <th
                      key={c}
                      className={TH_CLASS}
                    >
                      {c}
                    </th>
                  ))}
                  <th className="h-12 px-4 align-middle font-medium text-muted-foreground [&:has([role=checkbox])]:pr-0 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="[&_tr:last-child]:border-0">
                {shown.length === 0
                  ? (
                      <tr className={TR_CLASS}>
                        <td
                          colSpan={vehicle ? 8 : 6}
                          className={`${TD_CLASS} py-10 text-center text-sm text-muted-foreground`}
                        >
                          No
                          {" "}
                          {noun}
                          s match your search or filters.
                        </td>
                      </tr>
                    )
                  : shown.map((row) => {
                      const s = row.summary;
                      const rowScore = score(row);
                      return (
                        <tr
                          key={row.id}
                          className={TR_CLASS}
                        >
                          <td className={TD_CLASS}>
                            <div className="flex items-center gap-3">
                              {vehicle && (
                                <div
                                  data-row-visual
                                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
                                >
                                  <Truck className="h-5 w-5" />
                                </div>
                              )}
                              <div data-row-visual>
                                <p className="font-medium">{row.name}</p>
                                {row.secondary && <p className="text-xs text-muted-foreground">{row.secondary}</p>}
                              </div>
                            </div>
                          </td>
                          {vehicle
                            ? (
                                <>
                                  <td className={TD_CLASS}>{s ? formatKm(s.current.distanceKm) : "—"}</td>
                                  <td className={TD_CLASS}>{row.usage ? formatMinutes(row.usage.engineMinutes) : "—"}</td>
                                  <td className={TD_CLASS}>{row.usage ? formatPct(row.usage.idlePct) : "—"}</td>
                                  <td className={TD_CLASS}>{row.usage?.avgSpeedKmh == null ? "—" : `${row.usage.avgSpeedKmh} km/h`}</td>
                                  <td className={TD_CLASS}>{s ? s.current.trips : "—"}</td>
                                  <td className={TD_CLASS}>{row.focus}</td>
                                </>
                              )
                            : (
                                <>
                                  <td className={TD_CLASS}>
                                    {rowScore == null
                                      ? "—"
                                      : (
                                          <span className="tabular-nums">
                                            <span className="font-semibold">{rowScore}</span>
                                            {" "}
                                            <span className="text-xs text-muted-foreground">{ratingOf(rowScore)}</span>
                                          </span>
                                        )}
                                  </td>
                                  <td className={TD_CLASS}>{s ? formatMinutes(s.current.drivingMinutes) : "—"}</td>
                                  <td className={TD_CLASS}>{s ? s.current.trips : "—"}</td>
                                  <td className={TD_CLASS}>{s ? formatMinutes(s.current.idleMinutes) : "—"}</td>
                                </>
                              )}
                          <td className={`${TD_CLASS} text-right`}>
                            <button
                              type="button"
                              className={ROW_BUTTON_CLASS}
                              disabled={!s}
                              onClick={() => onView(row.id)}
                            >
                              <Eye className="h-4 w-4" />
                              {" "}
                              View Insights
                            </button>
                          </td>
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
