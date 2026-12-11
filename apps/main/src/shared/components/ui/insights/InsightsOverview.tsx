import type {
  InsightDay, InsightKind, InsightPeriod, InsightSummary, InsightTrendPoint,
} from "@/shared/utils/insights";
import {
  Activity,
  BellRing,
  CalendarCheck,
  Clock,
  Gauge,
  Lightbulb,
  Navigation,
  Route,
  ThumbsUp,
  Timer,
  TriangleAlert,
  Truck,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Progress } from "@/components/shadcn/progress";
import { INSIGHT_ROW_CLASS } from "@/shared/components/ui/insights/insightsClasses";
import {
  InsightCard,
  InsightKpi,
  InsightList,
  InsightRowBody,
} from "@/shared/components/ui/insights/insightsUi";
import {
  formatKm,
  formatMinutes,
  formatPct,
  highlights,
  PERIOD_ADJECTIVE,
  PERIOD_DAYS,
  PERIOD_PHRASE,
  periodNoun,
  personalInsights,
  ratingOf,
  SCORE_HABITS,
  SCORE_NAME,
  SCORE_TITLE,
  summaryLines,
  usageOf,
  usagePatterns,
  WEAR_INDICATORS,
} from "@/shared/utils/insights";

function trendDescription(subject: string, points: number, summary: InsightSummary, kind: InsightKind) {
  const noun = periodNoun(summary.period);
  const what = kind === "vehicle" ? "distance covered" : SCORE_NAME.toLowerCase();
  let tail: string;
  if (kind === "vehicle") {
    const change = summary.distanceChangePct;
    tail = change == null
      ? "."
      : change === 0
        ? `, unchanged from the previous ${noun}.`
        : `, ${change > 0 ? "up" : "down"} ${Math.abs(change)}% on the previous ${noun}.`;
  }
  else {
    const change = summary.scoreChange;
    tail = change == null
      ? "."
      : change === 0
        ? `, unchanged from the previous ${noun}.`
        : `, ${change > 0 ? "up" : "down"} ${Math.abs(change)} ${Math.abs(change) === 1 ? "point" : "points"} on the previous ${noun}.`;
  }
  return `${subject}: ${what} for each of the last ${points} ${noun}s${tail}`;
}

function ChangeFigure({
  change, goodWhenUp,
}: {
  change: number | null;
  goodWhenUp: boolean;
}) {
  if (change == null || change === 0)
    return null;
  const good = goodWhenUp ? change > 0 : change < 0;
  return (
    <span className={good ? "text-xs text-success" : "text-xs text-destructive"}>
      {change > 0 ? "+" : ""}
      {change}
    </span>
  );
}

/** Everything under the page header once there is driving to summarise. */
export function InsightsOverview({
  kind, subjectLabel, single, individual = false, units, history, summary, trend, period,
}: {
  kind: InsightKind;
  /** "All vehicles" / "All drivers" or the chosen subject's name. */
  subjectLabel: string;
  /** One vehicle or driver is chosen. */
  single: boolean;
  /** The owner-operator's own view ("you usually drive"). */
  individual?: boolean;
  /** How many subjects the figures cover, for utilisation. */
  units: number;
  history: InsightDay[];
  summary: InsightSummary;
  trend: InsightTrendPoint[];
  period: InsightPeriod;
}) {
  const vehicle = kind === "vehicle";
  const now = summary.current;
  const scores = summary.scores;
  const usage = usageOf(
    now,
    PERIOD_DAYS[period],
    units,
  );
  const phrase = PERIOD_PHRASE[period];
  const noun = periodNoun(period);
  const personal = individual ? personalInsights(summary) : null;
  // The personal idle and night advice replaces the generic wording of the same checks.
  const items = personal
    ? [
        ...highlights(
          summary,
          kind,
        ).filter(i => i.id !== "idle" && i.id !== "night"),
        ...personal.advice,
      ]
    : highlights(
        summary,
        kind,
      );
  const patterns = usagePatterns(
    history,
    summary,
    kind,
  );
  const plural = vehicle ? "vehicles" : "drivers";
  const usedOrDriving = vehicle ? "used" : "driving";

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {vehicle
          ? (
              <>
                <InsightKpi
                  title="Total Distance Covered"
                  value={formatKm(now.distanceKm)}
                  icon={Route}
                />
                <InsightKpi
                  title="Total Engine Hours"
                  value={formatMinutes(usage.engineMinutes)}
                  icon={Clock}
                />
                <InsightKpi
                  title="Vehicle Utilisation"
                  value={formatPct(usage.utilisationPct)}
                  icon={CalendarCheck}
                />
                <InsightKpi
                  title="Average vehicle Speed"
                  value={usage.avgSpeedKmh == null ? "—" : `${usage.avgSpeedKmh} km/h`}
                  icon={Gauge}
                />
                <InsightKpi
                  title="Engine Idling Percentage"
                  value={formatPct(usage.idlePct)}
                  icon={Timer}
                  tone={usage.idlePct != null && usage.idlePct >= 15 ? "warning" : "default"}
                />
                <InsightKpi
                  title="Average Trip Distance"
                  value={usage.avgTripKm == null ? "—" : formatKm(usage.avgTripKm)}
                  icon={Navigation}
                />
              </>
            )
          : (
              <>
                <InsightKpi
                  title={SCORE_TITLE}
                  value={scores ? `${scores.overall} / 100` : "—"}
                  icon={Gauge}
                />
                <InsightKpi
                  title="Distance"
                  value={formatKm(now.distanceKm)}
                  icon={Route}
                />
                <InsightKpi
                  title="Driving Time"
                  value={formatMinutes(now.drivingMinutes)}
                  icon={Clock}
                />
                <InsightKpi
                  title="Trips"
                  value={now.trips.toLocaleString("en-NG")}
                  icon={Truck}
                />
                <InsightKpi
                  title="Safety Events"
                  value={now.events.toLocaleString("en-NG")}
                  icon={TriangleAlert}
                  tone={now.events > 0 ? "warning" : "success"}
                />
                <InsightKpi
                  title="Idle Time"
                  value={formatMinutes(now.idleMinutes)}
                  icon={Activity}
                />
              </>
            )}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <InsightCard
          className="xl:col-span-2"
          title={vehicle ? "Usage Trend" : "Score Trend"}
          description={trendDescription(
            subjectLabel,
            trend.length,
            summary,
            kind,
          )}
        >
          <div className="h-64">
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <AreaChart
                data={trend}
                margin={{
                  top: 8, right: 8, left: -16, bottom: 0,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="hsl(var(--border))"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{
                    fill: "hsl(var(--muted-foreground))", fontSize: 11,
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={vehicle
                    ? [
                        0,
                        "auto",
                      ]
                    : [
                        (min: number) => Math.max(
                          0,
                          Math.floor((min - 10) / 10) * 10,
                        ),
                        100,
                      ]}
                  tick={{
                    fill: "hsl(var(--muted-foreground))", fontSize: 11,
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12,
                  }}
                  labelFormatter={label => (period === "day" ? label : `${period === "week" ? "Week" : "30 days"} from ${label}`)}
                  formatter={(value, _name, entry) => {
                    const p = entry.payload as InsightTrendPoint;
                    return vehicle
                      ? [
                          `${formatKm(p.distanceKm)} · ${p.trips} trips · ${formatMinutes(p.drivingMinutes + p.idleMinutes)} engine time`,
                          "Usage",
                        ]
                      : [
                          value == null ? "No driving" : `${value} / 100 · ${formatKm(p.distanceKm)} · ${p.events} events`,
                          "Score",
                        ];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey={vehicle ? "distanceKm" : "score"}
                  stroke="hsl(var(--primary))"
                  fill="hsl(var(--primary))"
                  fillOpacity={0.12}
                  strokeWidth={3}
                  dot
                  connectNulls
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </InsightCard>

        <InsightCard
          title={vehicle ? "Wear Indicators" : "Score Breakdown"}
          description={vehicle
            ? `Recorded events that wear ${single ? "this vehicle" : "your vehicles"} faster ${phrase}, against the previous ${noun}.`
            : `How each habit scored ${phrase}, against the previous ${noun}.`}
          contentClassName="space-y-4"
        >
          {vehicle && WEAR_INDICATORS.map(({
            key, label, affects,
          }) => (
            <div
              key={key}
              className="flex items-center justify-between gap-3 text-sm"
            >
              <div className="min-w-0">
                <p className="font-medium text-foreground">{label}</p>
                <p className="text-xs text-muted-foreground">{affects}</p>
              </div>
              <span className="flex items-center gap-2 tabular-nums">
                <ChangeFigure
                  change={now[key] - summary.previous[key]}
                  goodWhenUp={false}
                />
                <span className="font-semibold text-foreground">{now[key]}</span>
              </span>
            </div>
          ))}
          {!vehicle && scores && SCORE_HABITS.map(({
            key, label,
          }) => (
            <div
              key={key}
              className="space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium text-foreground">{label}</span>
                <span className="flex items-center gap-2 tabular-nums">
                  <ChangeFigure
                    change={summary.previousScores ? scores[key] - summary.previousScores[key] : null}
                    goodWhenUp
                  />
                  <span className="font-semibold text-foreground">{scores[key]}</span>
                </span>
              </div>
              <Progress
                value={scores[key]}
                className="h-2"
              />
            </div>
          ))}
          {!vehicle && !scores && (
            <p className="text-sm text-muted-foreground">
              No driving recorded
              {" "}
              {phrase}
              .
            </p>
          )}
        </InsightCard>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <InsightCard
          title={`${PERIOD_ADJECTIVE[period]} Summary`}
          description={`${subjectLabel}: usage and performance ${period === "day" ? "today" : `over the last ${period === "week" ? "7" : "30"} days`}.`}
          contentClassName="space-y-4"
        >
          <ul className="space-y-2 text-sm text-foreground">
            {(personal?.sentences ?? summaryLines(
              summary,
              kind,
            )).map(line => <li key={line}>{line}</li>)}
          </ul>
          <dl className="grid grid-cols-2 gap-3 border-t border-border/60 pt-4 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Days driven</dt>
              <dd className="font-semibold">{now.activeDays}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Average trip</dt>
              <dd className="font-semibold">{now.trips ? formatKm(now.distanceKm / now.trips) : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{vehicle ? "Utilisation" : "Rating"}</dt>
              <dd className="font-semibold">{vehicle ? formatPct(usage.utilisationPct) : ratingOf(scores?.overall ?? null)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Night trips</dt>
              <dd className="font-semibold">{now.nightTrips}</dd>
            </div>
          </dl>
        </InsightCard>

        <InsightCard
          title="What Went Well"
          description={`Good habits recorded ${phrase}.`}
        >
          <InsightList
            items={items.filter(i => i.tone === "positive")}
            icon={ThumbsUp}
            tone="bg-success/10 text-success"
            empty={`Nothing stood out ${phrase}. Steady improvement will show here.`}
          />
        </InsightCard>

        <InsightCard
          title={vehicle ? "Recommendations" : "Safety Tips"}
          description={`Where to improve, based on ${phrase}'s records.`}
        >
          <InsightList
            items={items.filter(i => i.tone === "improve")}
            icon={Lightbulb}
            tone="bg-primary/10 text-primary"
            empty={`Nothing to improve ${phrase}. Keep driving the same way.`}
          />
        </InsightCard>
      </div>

      <InsightCard
        title="Usage Patterns"
        description={`Reminders based on how ${individual ? "you usually drive" : single ? `${subjectLabel} is usually ${usedOrDriving}` : `your ${plural} are usually ${usedOrDriving}`}.`}
      >
        {patterns.length === 0
          ? <p className="text-sm text-muted-foreground">Usage is in line with the usual pattern. Nothing to act on.</p>
          : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {patterns.map(item => (
                  <div
                    key={item.id}
                    className={INSIGHT_ROW_CLASS}
                  >
                    <InsightRowBody
                      item={item}
                      icon={BellRing}
                      tone="bg-primary/10 text-primary"
                    />
                  </div>
                ))}
              </div>
            )}
      </InsightCard>
    </>
  );
}
