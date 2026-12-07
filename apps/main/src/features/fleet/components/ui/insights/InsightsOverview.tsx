import type {
  InsightDay, InsightPeriod, InsightSummary, InsightTrendPoint,
} from "@/features/fleet/utils/vehicleInsights";
import {
  BellRing,
  CalendarCheck,
  Clock,
  Gauge,
  Lightbulb,
  Navigation,
  Route,
  ThumbsUp,
  Timer,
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
import {
  INSIGHT_ROW_CLASS,
  InsightCard,
  InsightKpi,
  InsightList,
  InsightRowBody,
} from "@/features/fleet/components/ui/insights/insightsUi";
import {
  formatKm,
  formatMinutes,
  formatPct,
  highlights,
  PERIOD_ADJECTIVE,
  PERIOD_DAYS,
  PERIOD_PHRASE,
  periodNoun,
  summaryLines,
  usageOf,
  usagePatterns,
  WEAR_INDICATORS,
} from "@/features/fleet/utils/vehicleInsights";

function trendDescription(subject: string, points: number, summary: InsightSummary) {
  const noun = periodNoun(summary.period);
  const change = summary.distanceChangePct;
  const tail = change == null
    ? "."
    : change === 0
      ? `, unchanged from the previous ${noun}.`
      : `, ${change > 0 ? "up" : "down"} ${Math.abs(change)}% on the previous ${noun}.`;
  return `${subject}: distance covered for each of the last ${points} ${noun}s${tail}`;
}

/** Everything under the page header once there is driving to summarise. */
export function InsightsOverview({
  subjectLabel, single, units, history, summary, trend, period,
}: {
  /** "All vehicles" or the chosen vehicle's name. */
  subjectLabel: string;
  /** One vehicle is chosen. */
  single: boolean;
  /** How many vehicles the figures cover, for utilisation. */
  units: number;
  history: InsightDay[];
  summary: InsightSummary;
  trend: InsightTrendPoint[];
  period: InsightPeriod;
}) {
  const now = summary.current;
  const usage = usageOf(
    now,
    PERIOD_DAYS[period],
    units,
  );
  const phrase = PERIOD_PHRASE[period];
  const noun = periodNoun(period);
  const items = highlights(summary);
  const patterns = usagePatterns(
    history,
    summary,
  );

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
          warning={usage.idlePct != null && usage.idlePct >= 15}
        />
        <InsightKpi
          title="Average Trip Distance"
          value={usage.avgTripKm == null ? "—" : formatKm(usage.avgTripKm)}
          icon={Navigation}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <InsightCard
          className="xl:col-span-2"
          title="Usage Trend"
          description={trendDescription(
            subjectLabel,
            trend.length,
            summary,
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
                  domain={[
                    0,
                    "auto",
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
                  formatter={(_value, _name, entry) => {
                    const p = entry.payload as InsightTrendPoint;
                    return [
                      `${formatKm(p.distanceKm)} · ${p.trips} trips · ${formatMinutes(p.drivingMinutes + p.idleMinutes)} engine time`,
                      "Usage",
                    ];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="distanceKm"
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
          title="Wear Indicators"
          description={`Recorded events that wear ${single ? "this vehicle" : "your vehicles"} faster ${phrase}, against the previous ${noun}.`}
          contentClassName="space-y-4"
        >
          {WEAR_INDICATORS.map(({
            key, label, affects,
          }) => {
            const change = now[key] - summary.previous[key];
            return (
              <div
                key={key}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{label}</p>
                  <p className="text-xs text-muted-foreground">{affects}</p>
                </div>
                <span className="flex items-center gap-2 tabular-nums">
                  {change !== 0 && (
                    <span className={change < 0 ? "text-xs text-success" : "text-xs text-destructive"}>
                      {change > 0 ? "+" : ""}
                      {change}
                    </span>
                  )}
                  <span className="font-semibold text-foreground">{now[key]}</span>
                </span>
              </div>
            );
          })}
        </InsightCard>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <InsightCard
          title={`${PERIOD_ADJECTIVE[period]} Summary`}
          description={`${subjectLabel}: usage and performance ${period === "day" ? "today" : `over the last ${period === "week" ? "7" : "30"} days`}.`}
          contentClassName="space-y-4"
        >
          <ul className="space-y-2 text-sm text-foreground">
            {summaryLines(summary).map(line => <li key={line}>{line}</li>)}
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
              <dt className="text-xs text-muted-foreground">Utilisation</dt>
              <dd className="font-semibold">{formatPct(usage.utilisationPct)}</dd>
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
          title="Recommendations"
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
        description={`Reminders based on how ${single ? `${subjectLabel} is usually used` : "your vehicles are usually used"}.`}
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
