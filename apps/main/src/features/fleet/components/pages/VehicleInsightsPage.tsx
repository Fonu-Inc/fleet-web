import type { VehicleInsightRow } from "@/features/fleet/components/ui/insights/VehiclePerformanceTable";
import type { InsightDay } from "@/features/fleet/utils/vehicleInsights";
import { useVehicles } from "@truckmoov/api/fleet";
import {
  CalendarRange, Truck,
} from "lucide-react";
import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { ExportButton } from "@/components/shadcn/export-button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { InsightsOverview } from "@/features/fleet/components/ui/insights/InsightsOverview";
import { SELECT_TRIGGER_CLASS } from "@/features/fleet/components/ui/insights/insightsUi";
import { VehiclePerformanceTable } from "@/features/fleet/components/ui/insights/VehiclePerformanceTable";
import { CARD_CLASS } from "@/features/fleet/components/ui/violations/violationsUi";
import {
  focusOf,
  highlights,
  mergeHistories,
  PERIOD_ADJECTIVE,
  PERIOD_DAYS,
  PERIOD_PHRASE,
  summarize,
  toPeriod,
  trendSeries,
  usageOf,
} from "@/features/fleet/utils/vehicleInsights";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/shared/components/layout/PageHeader";

type Subject = {
  id: string;
  name: string;
  registration: string;
  history: InsightDay[] | null;
};

/**
 * `/fleet/insights` — the design app's Vehicle Insights tab (Enterprise Admin only).
 * `?insightFor=<vehicleId>` narrows it to one vehicle, `?insightPeriod=day|month`
 * switches the summary period (week is the default and stays out of the URL).
 */
export default function VehicleInsightsPage() {
  const vehiclesQuery = useVehicles();
  const [
    params,
    setParams,
  ] = useSearchParams();
  const period = toPeriod(params.get("insightPeriod"));
  const phrase = PERIOD_PHRASE[period];
  const now = useMemo(
    () => new Date(),
    [],
  );

  const subjects = useMemo<Subject[]>(
    () => (vehiclesQuery.data?.data ?? []).map(v => ({
      id: v.id,
      name: `${v.make ?? ""} ${v.model}`.trim(),
      registration: v.registrationNumber,
      // ponytail: the API has no per-vehicle daily usage (distance, engine and idle time,
      // trips, harsh events) yet, so every vehicle has no history and the tab shows
      // "No insights yet", as the design app does for a real account. Wire to packages/api.
      history: null,
    })),
    [vehiclesQuery.data?.data],
  );

  const setParam = (key: string, value: string | null) => setParams(
    (prev) => {
      const next = new URLSearchParams(prev);
      if (value) {
        next.set(
          key,
          value,
        );
      }
      else {
        next.delete(key);
      }
      return next;
    },
    { replace: true },
  );

  const chosenId = params.get("insightFor");
  const chosen = chosenId ? subjects.find(s => s.id === chosenId) ?? null : null;

  const rows = useMemo<VehicleInsightRow[]>(
    () => subjects.map((s) => {
      const summary = s.history
        ? summarize(
            s.history,
            period,
            now,
          )
        : null;
      return {
        id: s.id,
        name: s.name,
        registration: s.registration,
        summary,
        usage: summary
          ? usageOf(
              summary.current,
              PERIOD_DAYS[period],
            )
          : null,
        focus: summary ? focusOf(highlights(summary)) : "—",
      };
    }),
    [
      subjects,
      period,
      now,
    ],
  );

  const history = useMemo(
    () => {
      if (chosen)
        return chosen.history;
      const all = subjects.flatMap(s => (s.history ? [s.history] : []));
      return all.length ? mergeHistories(all) : null;
    },
    [
      chosen,
      subjects,
    ],
  );
  const summary = useMemo(
    () => (history
      ? summarize(
          history,
          period,
          now,
        )
      : null),
    [
      history,
      period,
      now,
    ],
  );
  const trend = useMemo(
    () => (history
      ? trendSeries(
          history,
          period,
          now,
        )
      : []),
    [
      history,
      period,
      now,
    ],
  );
  const subjectLabel = chosen ? chosen.name : "All vehicles";

  const header = (
    <PageHeader
      title="Vehicle Insights"
      description="Usage, performance and recommendations for each vehicle in your fleet."
      actions={(
        <>
          <Select
            value={chosen?.id ?? "all"}
            onValueChange={v => setParam(
              "insightFor",
              v === "all" ? null : v,
            )}
          >
            <SelectTrigger
              aria-label="Choose vehicle"
              className={cn(
                SELECT_TRIGGER_CLASS,
                "w-[150px] 2xl:w-[220px]",
              )}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All vehicles</SelectItem>
              {subjects.map(s => (
                <SelectItem
                  key={s.id}
                  value={s.id}
                >
                  {s.name}
                  {s.registration ? ` · ${s.registration}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={period}
            onValueChange={v => setParam(
              "insightPeriod",
              v === "week" ? null : toPeriod(v),
            )}
          >
            <SelectTrigger
              aria-label="Summary period"
              className={cn(
                SELECT_TRIGGER_CLASS,
                "w-[190px]",
              )}
            >
              <CalendarRange className="mr-2 h-4 w-4 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">Daily summary</SelectItem>
              <SelectItem value="week">Weekly summary</SelectItem>
              <SelectItem value="month">Monthly summary</SelectItem>
            </SelectContent>
          </Select>
          <ExportButton
            filename={`vehicle-insights-${PERIOD_ADJECTIVE[period].toLowerCase()}-summary`}
            rows={[...trend].reverse()}
            columns={[
              {
                header: period === "day" ? "Date" : "Period Starting", accessor: r => r.start,
              },
              {
                header: "Vehicle", accessor: () => subjectLabel,
              },
              {
                header: "Distance (km)", accessor: r => r.distanceKm,
              },
              {
                header: "Engine Time (min)", accessor: r => r.drivingMinutes + r.idleMinutes,
              },
              {
                header: "Driving Time (min)", accessor: r => r.drivingMinutes,
              },
              {
                header: "Idle Time (min)", accessor: r => r.idleMinutes,
              },
              {
                header: "Trips", accessor: r => r.trips,
              },
              {
                header: "Harsh Driving Events", accessor: r => r.events,
              },
            ]}
          />
        </>
      )}
    />
  );

  if (!history || !summary) {
    return (
      <>
        {header}
        <div className="space-y-6">
          <div className={CARD_CLASS}>
            <div className="p-6">
              <EmptyState
                icon={Truck}
                title="No insights yet"
                description={`Summaries, usage figures and recommendations appear here once trips have been recorded for ${chosen ? chosen.name : "your vehicles"}.`}
              />
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {header}
      <div className="space-y-6">
        <InsightsOverview
          subjectLabel={subjectLabel}
          single={!!chosen}
          units={chosen ? 1 : Math.max(
            1,
            subjects.filter(s => s.history).length,
          )}
          history={history}
          summary={summary}
          trend={trend}
          period={period}
        />
        {!chosen && (
          <VehiclePerformanceTable
            rows={rows}
            phrase={phrase}
            period={period}
            onView={(id) => {
              setParam(
                "insightFor",
                id,
              );
              window.scrollTo({
                top: 0, behavior: "smooth",
              });
            }}
          />
        )}
      </div>
    </>
  );
}
