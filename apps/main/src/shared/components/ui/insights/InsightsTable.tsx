import type { FilterValues } from "@/components/shadcn/table-toolbar";
import type {
  InsightKind, InsightSummary,
} from "@/shared/utils/insights";
import {
  Eye, Minus, TrendingDown, TrendingUp, Truck,
} from "lucide-react";
import { useState } from "react";
import { ExportButton } from "@/components/shadcn/export-button";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import {
  CARD_CLASS,
  CARD_DESCRIPTION_CLASS,
  CARD_TITLE_CLASS,
  ROW_BUTTON_CLASS,
  TD_CLASS,
  TH_CLASS,
  TR_CLASS,
  TREND_BADGE_CLASS,
} from "@/shared/components/ui/insights/insightsClasses";
import {
  formatKm,
  formatMinutes,
  formatPct,
  ratingOf,
  SCORE_TITLE,
  TREND_LABEL,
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

function TrendCell({ row }: { row: InsightRow }) {
  const trend = row.summary?.trend ?? "unknown";
  if (trend === "unknown")
    return <>—</>;
  const Icon = trend === "improving" ? TrendingUp : trend === "declining" ? TrendingDown : Minus;
  const tone = trend === "improving" ? "text-success" : trend === "declining" ? "text-destructive" : "text-muted-foreground";
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className={`h-4 w-4 ${tone}`} />
      <div className={TREND_BADGE_CLASS[trend]}>{TREND_LABEL[trend]}</div>
    </span>
  );
}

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
    status,
    setStatus,
  ] = useState("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});

  const shown = rows.filter((row) => {
    const q = search.trim().toLowerCase();
    if (q && !`${row.name} ${row.secondary ?? ""}`.toLowerCase().includes(q))
      return false;
    if (!vehicle && status !== "all" && (row.summary?.trend ?? "unknown") !== status)
      return false;
    const band = filters.band;
    if (!vehicle && band?.enabled && band.value && ratingOf(row.summary?.scores?.overall ?? null) !== band.value)
      return false;
    const distance = filters.distance;
    if (distance?.enabled) {
      const km = row.summary?.current.distanceKm ?? 0;
      if ((distance.from && km < Number(distance.from)) || (distance.to && km > Number(distance.to)))
        return false;
    }
    return true;
  });

  const score = (r: InsightRow) => r.summary?.scores?.overall ?? null;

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
              {vehicle ? "Usage" : "Score, trend and usage"}
              {" "}
              for each
              {" "}
              {noun}
              {" "}
              {phrase}
              .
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
                ]
              : [
                  {
                    header: "Driver", accessor: r => r.name,
                  },
                  {
                    header: SCORE_TITLE, accessor: r => score(r) ?? "",
                  },
                  {
                    header: "Rating", accessor: r => ratingOf(score(r)),
                  },
                  {
                    header: "Trend", accessor: r => TREND_LABEL[r.summary?.trend ?? "unknown"],
                  },
                  {
                    header: "Distance (km)", accessor: r => (r.summary ? Math.round(r.summary.current.distanceKm) : ""),
                  },
                  {
                    header: "Driving Time (min)", accessor: r => r.summary?.current.drivingMinutes ?? "",
                  },
                  {
                    header: "Trips", accessor: r => r.summary?.current.trips ?? "",
                  },
                  {
                    header: "Safety Events", accessor: r => r.summary?.current.events ?? "",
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
          searchPlaceholder={vehicle ? "Search by make, model or registration..." : "Search by driver name..."}
          {...(vehicle
            ? {}
            : {
                status,
                onStatusChange: setStatus,
                statusOptions: [
                  {
                    value: "improving", label: "Improving",
                  },
                  {
                    value: "stable", label: "Stable",
                  },
                  {
                    value: "declining", label: "Declining",
                  },
                ],
              })}
          filterEntity={`${noun}s`}
          filterFields={[
            ...(vehicle
              ? []
              : [
                  {
                    type: "select" as const,
                    key: "band",
                    label: "Rating",
                    options: [
                      "Excellent",
                      "Good",
                      "Fair",
                      "Poor",
                    ].map(v => ({
                      value: v, label: v,
                    })),
                  },
                ]),
            {
              type: "range" as const, key: "distance", label: "Distance (km)",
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
              <thead className="[&_tr]:border-b">
                <tr className={TR_CLASS}>
                  {(vehicle
                    ? [
                        "Vehicle",
                        "Distance",
                        "Engine Hours",
                        "Utilisation",
                        "Engine Idling",
                        "Average Speed",
                        "Trips",
                        "Focus",
                      ]
                    : [
                        "Driver",
                        SCORE_TITLE,
                        "Trend",
                        "Distance",
                        "Driving Time",
                        "Trips",
                        "Safety Events",
                        "Focus",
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
                          colSpan={9}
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
                                  <td className={TD_CLASS}>{row.usage ? formatPct(row.usage.utilisationPct) : "—"}</td>
                                  <td className={TD_CLASS}>{row.usage ? formatPct(row.usage.idlePct) : "—"}</td>
                                  <td className={TD_CLASS}>{row.usage?.avgSpeedKmh == null ? "—" : `${row.usage.avgSpeedKmh} km/h`}</td>
                                  <td className={TD_CLASS}>{s ? s.current.trips : "—"}</td>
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
                                  <td className={TD_CLASS}><TrendCell row={row} /></td>
                                  <td className={TD_CLASS}>{s ? formatKm(s.current.distanceKm) : "—"}</td>
                                  <td className={TD_CLASS}>{s ? formatMinutes(s.current.drivingMinutes) : "—"}</td>
                                  <td className={TD_CLASS}>{s ? s.current.trips : "—"}</td>
                                  <td className={TD_CLASS}>{s ? s.current.events : "—"}</td>
                                </>
                              )}
                          <td className={TD_CLASS}>{row.focus}</td>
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
