import type { InsightRow } from "@/shared/components/ui/insights/InsightsTable";
import type {
  Habit, InsightDay, InsightKind,
} from "@/shared/utils/insights";
import {
  Activity, CalendarRange, ShieldAlert, Truck,
} from "lucide-react";
import {
  useEffect, useMemo, useState,
} from "react";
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
import { Skeleton } from "@/components/shadcn/skeleton";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import {
  CARD_CLASS,
  SELECT_TRIGGER_CLASS,
} from "@/shared/components/ui/insights/insightsClasses";
import { InsightsOverview } from "@/shared/components/ui/insights/InsightsOverview";
import { InsightsTable } from "@/shared/components/ui/insights/InsightsTable";
import {
  focusOf,
  highlights,
  mergeHistories,
  PERIOD_ADJECTIVE,
  PERIOD_PHRASE,
  ratingOf,
  SCORE_TITLE,
  summarize,
  toPeriod,
  trendSeries,
  usageOf,
} from "@/shared/utils/insights";

/** Today's date, moved on when the calendar day changes. */
function useToday() {
  const [
    now,
    setNow,
  ] = useState(() => new Date());
  useEffect(
    () => {
      const refresh = () => setNow(prev => (new Date().toDateString() === prev.toDateString() ? prev : new Date()));
      const timer = window.setInterval(
        refresh,
        60_000,
      );
      window.addEventListener(
        "focus",
        refresh,
      );
      return () => {
        window.clearInterval(timer);
        window.removeEventListener(
          "focus",
          refresh,
        );
      };
    },
    [],
  );
  return now;
}

export type InsightSubject = {
  id: string;
  name: string;
  /** Shown under the name and after it in the picker, e.g. the registration. */
  secondary?: string;
  /** Null until the subject has recorded driving. */
  history: InsightDay[] | null;
};

/**
 * The design app's Vehicle / Driver Insights tab body. `?insightFor=<id>` narrows
 * it to one subject, `?insightPeriod=day|month` switches the summary period
 * (week is the default and stays out of the URL). `individual` is the
 * owner-operator's own view: no picker and no table, labelled "Your driving".
 */
export function InsightsView({
  kind, title, description, subjects, individual = false, loading = false, habits,
}: {
  kind: InsightKind;
  title: string;
  description: string;
  subjects: InsightSubject[];
  individual?: boolean;
  /** True until the first fetch settles, so the empty state does not flash. */
  loading?: boolean;
  /** The habits scored: those whose violation rule is switched on. Every habit when not given. */
  habits?: Habit[];
}) {
  const vehicle = kind === "vehicle";
  const plural = vehicle ? "vehicles" : "drivers";
  const [
    params,
    setParams,
  ] = useSearchParams();
  const period = toPeriod(params.get("insightPeriod"));
  const now = useToday();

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

  const chosenId = individual ? null : params.get("insightFor");
  const chosen = chosenId ? subjects.find(s => s.id === chosenId) ?? null : null;

  const rows = useMemo<InsightRow[]>(
    () => subjects.map((s) => {
      const summary = s.history
        ? summarize(
            s.history,
            period,
            now,
            vehicle,
            habits,
          )
        : null;
      return {
        id: s.id,
        name: s.name,
        secondary: s.secondary,
        summary,
        usage: summary
          ? usageOf(
              summary.current,
              summary.spanDays,
            )
          : null,
        focus: summary
          ? focusOf(highlights(
              summary,
              kind,
            ))
          : "—",
      };
    }),
    [
      subjects,
      period,
      now,
      kind,
      vehicle,
      habits,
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
          vehicle,
          habits,
        )
      : null),
    [
      history,
      period,
      now,
      vehicle,
      habits,
    ],
  );
  const trend = useMemo(
    () => (history
      ? trendSeries(
          history,
          period,
          now,
          habits,
        )
      : []),
    [
      history,
      period,
      now,
      habits,
    ],
  );
  // Vehicles export the days behind the figures shown: this window and the one it is compared with.
  const exportRows = useMemo(
    () => (vehicle && history && summary
      ? history
          .filter(d => d.date >= summary.previousFrom && d.date < summary.to)
          .map(d => ({
            label: d.date,
            start: d.date,
            score: null,
            distanceKm: Math.round(d.distanceKm),
            events: d.harshBraking + d.harshAcceleration + d.harshCornering + d.overspeeding,
            drivingMinutes: Math.round(d.drivingMinutes),
            idleMinutes: Math.round(d.idleMinutes),
            trips: d.trips,
          }))
          .reverse()
      : [...trend].reverse()),
    [
      vehicle,
      history,
      summary,
      trend,
    ],
  );
  const subjectLabel = individual ? "Your driving" : chosen ? chosen.name : `All ${plural}`;

  const header = (
    <PageHeader
      title={title}
      description={description}
      actions={(
        <>
          {!individual && (
            <Select
              value={chosen?.id ?? "all"}
              onValueChange={v => setParam(
                "insightFor",
                v === "all" ? null : v,
              )}
            >
              <SelectTrigger
                aria-label={`Choose ${vehicle ? "vehicle" : "driver"}`}
                className={cn(
                  SELECT_TRIGGER_CLASS,
                  "w-[150px] 2xl:w-[220px]",
                )}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  All
                  {" "}
                  {plural}
                </SelectItem>
                {subjects.map(s => (
                  <SelectItem
                    key={s.id}
                    value={s.id}
                  >
                    {s.name}
                    {s.secondary ? ` · ${s.secondary}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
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
            filename={`${vehicle ? "vehicle" : "driver"}-insights-${PERIOD_ADJECTIVE[period].toLowerCase()}-summary`}
            rows={exportRows}
            columns={[
              {
                header: vehicle || period === "day" ? "Date" : "Period Starting", accessor: r => r.start,
              },
              {
                header: vehicle ? "Vehicle" : "Driver", accessor: () => subjectLabel,
              },
              ...(vehicle
                ? [
                    {
                      header: "Distance (km)", accessor: (r: typeof trend[number]) => r.distanceKm,
                    },
                    {
                      header: "Engine Time (min)", accessor: (r: typeof trend[number]) => r.drivingMinutes + r.idleMinutes,
                    },
                  ]
                : [
                    {
                      header: SCORE_TITLE, accessor: (r: typeof trend[number]) => r.score ?? "",
                    },
                    {
                      header: "Rating", accessor: (r: typeof trend[number]) => ratingOf(r.score),
                    },
                    {
                      header: "Distance (km)", accessor: (r: typeof trend[number]) => r.distanceKm,
                    },
                  ]),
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
                header: vehicle ? "Harsh Driving Events" : "Safety Events", accessor: r => r.events,
              },
            ]}
          />
        </>
      )}
    />
  );

  if (loading) {
    return (
      <>
        {header}
        <div
          className="space-y-6"
          aria-busy="true"
          data-testid="insights-loading"
        >
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      </>
    );
  }

  if (!vehicle && habits?.length === 0) {
    return (
      <>
        {header}
        <div className="space-y-6">
          <div className={CARD_CLASS}>
            <div className="p-6">
              <EmptyState
                icon={ShieldAlert}
                title="No driving rules switched on"
                description="Scores and safety tips appear here once a driving violation rule, such as speeding or harsh braking, is switched on."
                actionLabel="Go to Violation Rules"
                actionHref={individual ? "/fleet/violations" : "/drivers/violations"}
              />
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!history || !summary) {
    return (
      <>
        {header}
        <div className="space-y-6">
          <div className={CARD_CLASS}>
            <div className="p-6">
              <EmptyState
                icon={vehicle ? Truck : Activity}
                title="No insights yet"
                description={`Summaries, ${vehicle ? "usage figures" : "scores"} and recommendations appear here once trips have been recorded for ${individual ? "your vehicles" : chosen ? chosen.name : `your ${plural}`}.`}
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
          kind={kind}
          subjectLabel={subjectLabel}
          single={!!chosen}
          individual={individual}
          units={chosen
            ? 1
            : Math.max(
                1,
                subjects.filter(s => s.history).length,
              )}
          history={history}
          summary={summary}
          trend={trend}
          period={period}
        />
        {!chosen && !individual && (
          <div
            className="border-b border-border/60 pb-2 pt-2"
            data-testid="insight-section"
          >
            <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">
              {vehicle ? "Vehicle quick insights" : "Driver quick insights"}
            </h2>
            <p className="text-sm text-muted-foreground">{`The figures behind this page, one row per ${vehicle ? "vehicle" : "driver"}.`}</p>
          </div>
        )}
        {!chosen && !individual && (
          <InsightsTable
            kind={kind}
            rows={rows}
            phrase={PERIOD_PHRASE[period]}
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
