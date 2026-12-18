import type { DeviceInsightsDigest } from "@truckmoov/api/fleet";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { LiveTracker } from "../../lib/deviceInsights";
import type { InsightDay } from "@/shared/utils/insights";
import { useQuery } from "@tanstack/react-query";
import {
  getAllDevicesQueryOptions, useDeviceInsightDigest, useDeviceInsightDigests, useFleetInsights,
} from "@truckmoov/api/fleet";
import { getVehicleStateQueryOptions } from "@truckmoov/api/tracking";
import {
  formatDate, formatDateTime, formatRelative,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Activity, AlertTriangle, BatteryMedium, Bell, CheckCircle, Clock, Gauge, MapPin, Plug, Route, Satellite, ShieldAlert,
} from "lucide-react";
import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { Badge } from "@/components/shadcn/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import {
  habitScores, habitsFromBehaviorTypes, mergeHistories, ratingOf, SCORE_HABITS, tally,
} from "@/shared/utils/insights";
import {
  formatMinutes, humanizeType, ISSUE_LABEL, issueClearedNow,
} from "../../lib/deviceInsights";
import { EmptyState } from "./EmptyState";

const CARD = "rounded-2xl surface-sleek text-card-foreground bg-card/50 border-border/50";
const TITLE = "text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2";

const STATUS = {
  online: {
    label: "Online", className: "border-success/30 text-success",
  },
  offline: {
    label: "Offline", className: "border-destructive/30 text-destructive",
  },
  never_reported: {
    label: "Never reported", className: "border-warning/30 text-warning",
  },
} as const;

type VehicleRow = DeviceInsightsDigest["vehicles"][number];

/** Driver Insights → Device Summary (`?insightTab=devices&day=YYYY-MM-DD`): one day's end-of-day tracker, vehicle and driving summary. */
export function DeviceSummaryView({
  title, tabs,
}: {
  title: string; tabs: ReactNode;
}) {
  const [
    params,
    setParams,
  ] = useSearchParams();
  const list = useDeviceInsightDigests(30);
  const days = (list.data?.data ?? []).map(d => d.day);
  const day = params.get("day") ?? days[0];
  const detail = useDeviceInsightDigest(day);
  const digest = detail.data?.data;
  const options = day && !days.includes(day) ? [
    day,
    ...days,
  ] : days;

  return (
    <>
      {tabs}
      <PageHeader
        title={title}
        description="End-of-day summary of your trackers, vehicles and driving: activity, driving score, violations, alarms and tracker issues."
        actions={options.length > 0 && (
          <Select
            value={day}
            onValueChange={value => setParams(
              (prev) => {
                const next = new URLSearchParams(prev);
                next.set(
                  "day",
                  value,
                );
                return next;
              },
              { replace: true },
            )}
          >
            <SelectTrigger className="h-10 rounded-xl px-3.5 w-[180px] bg-card/50 border-border/50">
              <SelectValue placeholder="Pick a day" />
            </SelectTrigger>
            <SelectContent>
              {options.map(d => (
                <SelectItem
                  key={d}
                  value={d}
                >
                  {formatDate(`${d}T12:00:00`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      {list.isPending || (!!day && detail.isPending)
        ? <Skeleton className="h-64 w-full rounded-2xl" />
        : !day
            ? (
                <EmptyState
                  icon={Activity}
                  title="No device insights yet"
                  description="Your first summary arrives at 8 pm, once your trackers have reported for the day."
                />
              )
            : !digest
                ? (
                    <EmptyState
                      icon={Activity}
                      title="No summary for this day"
                      description="Pick another day to see its device insights."
                    />
                  )
                : <DigestView digest={digest} />}
    </>
  );
}

type Scores = NonNullable<ReturnType<typeof habitScores>>;

/** The day's driving scores, worked out as Driver Insights does: overall, and per vehicle. */
function useDayScores(day: string) {
  const insights = useFleetInsights("vehicles");
  return useMemo(
    () => {
      const [
        y,
        m,
        d,
      ] = day.split("-").map(Number);
      const from = new Date(
        y,
        m - 1,
        d,
      );
      const to = new Date(
        y,
        m - 1,
        d + 1,
      );
      const subjects = insights.data?.data ?? [];
      const habits = habitsFromBehaviorTypes(insights.data?.behaviorTypes);
      const scoreOf = (history: InsightDay[]) => {
        const t = tally(
          history,
          from,
          to,
        );
        return {
          scores: habitScores(
            t,
            habits,
          ),
          events: t.events,
        };
      };
      const histories = subjects.flatMap(s => (s.history ? [s.history] : []));
      return {
        noHabits: insights.data != null && habits.length === 0,
        overall: histories.length > 0 ? scoreOf(mergeHistories(histories)) : null,
        byVehicle: new Map(subjects.map(s => [
          s.id,
          s.history ? scoreOf(s.history).scores : null,
        ])),
      };
    },
    [
      insights.data,
      day,
    ],
  );
}

const LIVE_REFRESH_MS = 60_000;

/** Each vehicle's tracker as it is now, as Live Tracking shows it. */
function useLiveTrackers(vehicleIds: string[]) {
  const devices = useQuery({
    ...getAllDevicesQueryOptions({ assigned: true }),
    refetchInterval: LIVE_REFRESH_MS,
  });
  const states = useQuery({
    ...getVehicleStateQueryOptions(vehicleIds),
    refetchInterval: LIVE_REFRESH_MS,
  });
  return useMemo(
    () => {
      const live = new Map<string, LiveTracker>();
      if (!devices.data)
        return live;
      const stateOf = new Map((states.data?.items ?? []).map(s => [
        s.vehicle_id,
        s,
      ]));
      for (const d of devices.data) {
        if (!d.vehicleId)
          continue;
        const state = stateOf.get(d.vehicleId);
        live.set(
          d.vehicleId,
          {
            heartbeat: d.heartbeat ?? null,
            lastSeen: state?.observed_at && (!d.lastSeen || Date.parse(state.observed_at) > Date.parse(d.lastSeen)) ? state.observed_at : d.lastSeen,
            batteryLevel: state?.battery_level ?? d.batteryLevel,
            externalPower: state?.external_power ?? (state?.power_voltage != null ? state.power_voltage > 0 : null),
            gpsFix: state ? state.gps_valid : null,
          },
        );
      }
      return live;
    },
    [
      devices.data,
      states.data,
    ],
  );
}

function DigestView({ digest }: { digest: DeviceInsightsDigest }) {
  const { totals } = digest;
  const scores = useDayScores(digest.day);
  const live = useLiveTrackers(digest.vehicles.map(v => v.vehicleId));
  const issues = digest.issues.map(issue => ({
    ...issue,
    cleared: issueClearedNow(
      issue.kind,
      live.get(issue.vehicleId),
    ) === true,
  }));
  const open = issues.filter(i => !i.cleared).length;
  const flagged = open > 0;
  const liveKnown = digest.vehicles.filter(v => live.get(v.vehicleId)?.heartbeat);
  const onlineNow = liveKnown.length > 0
    ? `${liveKnown.filter(v => live.get(v.vehicleId)?.heartbeat === "online").length} of ${liveKnown.length}`
    : null;
  return (
    <div className="space-y-6">
      <p className={cn(
        "text-sm font-medium",
        flagged ? "text-destructive" : "text-foreground",
      )}
      >
        {flagged
          ? `${open} tracker ${open === 1 ? "issue needs" : "issues need"} attention`
          : `All trackers healthy · ${totals.vehiclesMoved} ${totals.vehiclesMoved === 1 ? "vehicle" : "vehicles"} drove ${totals.distanceKm} km`}
      </p>
      <p className="-mt-4 text-xs text-muted-foreground">
        Distance, trips, driving, violations and alarms are for the day. Tracker status is live, as on Live Tracking.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
        <Kpi
          icon={Satellite}
          label="Trackers Online"
          value={onlineNow ?? `${totals.online} of ${totals.trackers}`}
        />
        <Kpi
          icon={MapPin}
          label="Distance"
          value={`${totals.distanceKm} km`}
        />
        <Kpi
          icon={Route}
          label="Trips"
          value={totals.trips}
        />
        <Kpi
          icon={Clock}
          label="Driving Time"
          value={formatMinutes(totals.drivingMinutes)}
        />
        <Kpi
          icon={ShieldAlert}
          label="Violations"
          value={totals.violations ?? "-"}
          tone={totals.violations ? "text-destructive" : undefined}
        />
        <Kpi
          icon={Bell}
          label="Alarms"
          value={totals.alarms ?? "-"}
          tone={totals.alarms ? "text-warning" : undefined}
        />
      </div>

      <DrivingCard
        scores={scores.overall?.scores ?? null}
        events={scores.overall?.events ?? 0}
        noHabits={scores.noHabits}
      />

      <div className={CARD}>
        <div className="p-6 pb-4">
          <h3 className={TITLE}>
            <AlertTriangle className={cn(
              "h-5 w-5",
              flagged ? "text-destructive" : "text-muted-foreground",
            )}
            />
            {`Tracker Issues (${open})`}
          </h3>
        </div>
        <div className="px-6 pb-6">
          {issues.length > 0
            ? (
                <ul className="divide-y divide-border/50">
                  {issues.map(issue => (
                    <li
                      key={`${issue.deviceId}-${issue.kind}`}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{issue.vehicleLabel}</p>
                        <p className="text-xs text-muted-foreground">
                          {issue.cleared
                            ? `${ISSUE_LABEL[issue.kind] ?? humanizeType(issue.kind)} at ${formatDateTime(digest.createdAt)} · fixed since`
                            : issue.detail}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          "shrink-0",
                          issue.cleared ? "border-success/30 text-success" : "border-destructive/30 text-destructive",
                        )}
                      >
                        {issue.cleared ? "Resolved" : ISSUE_LABEL[issue.kind] ?? humanizeType(issue.kind)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )
            : (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle className="h-4 w-4 text-success" />
                  All trackers healthy.
                </p>
              )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {digest.vehicles.map(vehicle => (
          <VehicleCard
            key={vehicle.vehicleId}
            vehicle={vehicle}
            score={scores.byVehicle.get(vehicle.vehicleId)?.overall ?? null}
            live={live.get(vehicle.vehicleId)}
          />
        ))}
      </div>
    </div>
  );
}

function Kpi({
  icon: Icon, label, value, tone,
}: {
  icon: LucideIcon; label: string; value: string | number; tone?: string;
}) {
  return (
    <div className={CARD}>
      <div className="p-4 flex items-center gap-3">
        <Icon className="h-5 w-5 text-primary" />
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className={cn(
            "text-2xl font-bold",
            tone,
          )}
          >
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}

function yesNo(value: boolean | null | undefined, yes: string, no: string): string {
  return value == null ? "Unknown" : value ? yes : no;
}

function DrivingCard({
  scores, events, noHabits,
}: {
  scores: Scores | null; events: number; noHabits: boolean;
}) {
  return (
    <div className={CARD}>
      <div className="p-6 pb-4 flex items-start justify-between gap-3">
        <h3 className={TITLE}>
          <Gauge className="h-5 w-5 text-primary" />
          Driving
        </h3>
      </div>
      <div className="px-6 pb-6">
        {scores
          ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Performance score</p>
                  <p className="text-2xl font-semibold">{`${scores.overall} / 100`}</p>
                  <p className="text-xs text-muted-foreground">{ratingOf(scores.overall)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Safety events</p>
                  <p className={cn(
                    "text-2xl font-semibold",
                    events > 0 && "text-destructive",
                  )}
                  >
                    {events}
                  </p>
                </div>
                {SCORE_HABITS.filter(habit => scores.habits.includes(habit.key)).map(habit => (
                  <div key={habit.key}>
                    <p className="text-xs text-muted-foreground">{habit.label}</p>
                    <p className="text-2xl font-semibold">{scores[habit.key]}</p>
                  </div>
                ))}
              </div>
            )
          : (
              <p className="text-sm text-muted-foreground">
                {noHabits
                  ? "Scores appear once a driving violation rule is switched on."
                  : "No driving recorded this day, so there is no score."}
              </p>
            )}
      </div>
    </div>
  );
}

function VehicleCard({
  vehicle, score, live,
}: {
  vehicle: VehicleRow; score: number | null; live?: LiveTracker;
}) {
  const status = STATUS[live?.heartbeat ?? vehicle.trackerStatus];
  const lastSeen = live ? live.lastSeen : vehicle.lastSeen;
  const battery = live ? live.batteryLevel : vehicle.batteryLevel;
  const tracker: Array<[LucideIcon, string, string]> = [
    [
      Clock,
      "Last seen",
      lastSeen ? formatRelative(lastSeen) : lastSeen === null ? "Never" : "Unknown",
    ],
    [
      BatteryMedium,
      "Battery",
      battery == null ? "Unknown" : `${battery}%`,
    ],
    [
      Plug,
      "Vehicle power",
      yesNo(
        live ? live.externalPower : vehicle.externalPower,
        "Connected",
        "Cut",
      ),
    ],
    [
      Satellite,
      "GPS",
      yesNo(
        live ? live.gpsFix : vehicle.gpsFix,
        "Fix",
        "No fix",
      ),
    ],
  ];
  const activity: Array<[string, string | number]> = [
    [
      "Distance",
      `${vehicle.distanceKm} km`,
    ],
    [
      "Trips",
      vehicle.trips,
    ],
    [
      "Driving",
      formatMinutes(vehicle.drivingMinutes),
    ],
    [
      "Idle",
      formatMinutes(vehicle.idleMinutes),
    ],
    [
      "Score",
      score == null ? "-" : `${score} / 100`,
    ],
  ];
  return (
    <div className={CARD}>
      <div className="p-6 pb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className={TITLE}>{vehicle.vehicleLabel}</h3>
          {vehicle.imei && <p className="text-xs text-muted-foreground mt-1">{`Tracker ${vehicle.imei}`}</p>}
        </div>
        <Badge
          variant="outline"
          className={cn(
            "shrink-0",
            status.className,
          )}
        >
          {status.label}
        </Badge>
      </div>
      <div className="px-6 pb-6 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {activity.map(([
            label,
            value,
          ]) => (
            <div key={label}>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-sm font-semibold">{value}</p>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {tracker.map(([
            Icon,
            label,
            value,
          ]) => (
            <div
              key={label}
              className="flex items-center gap-2 text-sm"
            >
              <Icon className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">{label}</span>
              <span className="ml-auto font-medium">{value}</span>
            </div>
          ))}
        </div>
        <Counts
          title="Violations"
          total={vehicle.violations}
          byType={vehicle.violationsByType}
          tone="border-destructive/30 text-destructive"
        />
        <Counts
          title="Alarms"
          total={vehicle.alarms}
          byType={vehicle.alarmsByType}
          tone="border-warning/30 text-warning"
        />
      </div>
    </div>
  );
}

function Counts({
  title, total, byType, tone,
}: {
  title: string; total?: number; byType?: Record<string, number>; tone: string;
}) {
  if (total == null)
    return null;
  const entries = Object.entries(byType ?? {}).sort((a, b) => b[1] - a[1]);
  return (
    <div>
      <p className="text-xs text-muted-foreground mb-1.5">{`${title} (${total})`}</p>
      {entries.length === 0
        ? <p className="text-sm text-muted-foreground">None</p>
        : (
            <div className="flex flex-wrap gap-1.5">
              {entries.map(([
                type,
                count,
              ]) => (
                <Badge
                  key={type}
                  variant="outline"
                  className={tone}
                >
                  {`${humanizeType(type)} · ${count}`}
                </Badge>
              ))}
            </div>
          )}
    </div>
  );
}
