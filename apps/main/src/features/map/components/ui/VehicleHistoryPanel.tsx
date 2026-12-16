import type {
  FleetAlert, TrackingAlert,
} from "@truckmoov/api/fleet";
import type { VehicleTrace } from "@truckmoov/api/tracking";
import {
  keepPreviousData, useQuery,
} from "@tanstack/react-query";
import { getAlertsQueryOptions } from "@truckmoov/api/fleet";
import { getVehicleTraceQueryOptions } from "@truckmoov/api/tracking";
import {
  formatDateTime, formatDayMonthTime, formatTime,
} from "@truckmoov/app-core/utils/time-utils";
import {
  AlertTriangle, ArrowLeft, Clock, Flag, Gauge, Loader2, MapPin, ParkingCircle, Route, Timer,
} from "lucide-react";
import {
  useEffect, useMemo, useState,
} from "react";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  alertHeadline, alertPosition, alertTime,
} from "../../lib/alertText";
import { formatMinutes } from "../../lib/vehicleDetails";

export type TraceEvent = {
  id: string; position: [number, number]; title: string; at: string; severity: string;
};

export type TraceOverlay = {
  /** Vehicle and range; the map frames the path again only when it changes. */
  key: string;
  trace: VehicleTrace;
  events: TraceEvent[];
};

type RangeKey = "today" | "yesterday" | "week" | "custom";

const RANGES: {
  key: RangeKey; label: string;
}[] = [
  {
    key: "today", label: "Today",
  },
  {
    key: "yesterday", label: "Yesterday",
  },
  {
    key: "week", label: "Last 7 days",
  },
  {
    key: "custom", label: "Custom",
  },
];

const MAX_RANGE_DAYS = 31;

function startOfDay(offsetDays = 0, from = new Date()) {
  const d = new Date(from);
  d.setHours(
    0,
    0,
    0,
    0,
  );
  d.setDate(d.getDate() + offsetDays);
  return d;
}

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(
    2,
    "0",
  );
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** `now` is when the range was picked, so the query key holds still until the user picks again. */
function rangeFor(key: RangeKey, custom: {
  from: string; to: string;
}, now: Date) {
  if (key === "today") {
    return {
      from: startOfDay(
        0,
        now,
      ), to: now,
    };
  }
  if (key === "yesterday") {
    return {
      from: startOfDay(
        -1,
        now,
      ), to: startOfDay(
        0,
        now,
      ),
    };
  }
  if (key === "week") {
    return {
      from: startOfDay(
        -6,
        now,
      ), to: now,
    };
  }
  return {
    from: new Date(custom.from), to: new Date(custom.to),
  };
}

function stopTime(iso: string, sameDay: boolean) {
  return sameDay ? formatTime(iso) : formatDayMonthTime(iso);
}

type Props = {
  vehicleId: string;
  vehicleName: string;
  onTrace: (overlay: TraceOverlay | null) => void;
  onFocus: (position: [number, number]) => void;
  onClose: () => void;
};

/** Where a vehicle has been over a period, drawn from its stored fixes: path, stops and the alerts it raised. */
export function VehicleHistoryPanel({
  vehicleId, vehicleName, onTrace, onFocus, onClose,
}: Props) {
  const [
    rangeKey,
    setRangeKey,
  ] = useState<RangeKey>("today");
  const [
    custom,
    setCustom,
  ] = useState(() => ({
    from: toLocalInput(startOfDay(-1)), to: toLocalInput(new Date()),
  }));
  const [
    pickedAt,
    setPickedAt,
  ] = useState(() => new Date());
  const pickRange = (key: RangeKey) => {
    setRangeKey(key);
    setPickedAt(new Date());
  };
  const range = rangeFor(
    rangeKey,
    custom,
    pickedAt,
  );
  const fromIso = Number.isNaN(range.from.getTime()) ? "" : range.from.toISOString();
  const toIso = Number.isNaN(range.to.getTime()) ? "" : range.to.toISOString();
  const rangeError = !fromIso || !toIso
    ? "Pick a start and an end"
    : range.from >= range.to
      ? "The start must be before the end"
      : range.to.getTime() - range.from.getTime() > MAX_RANGE_DAYS * 86_400_000
        ? `Pick ${MAX_RANGE_DAYS} days or fewer`
        : null;

  const traceQuery = useQuery({
    ...getVehicleTraceQueryOptions({
      vehicleId, from: fromIso, to: toIso,
    }),
    enabled: !rangeError,
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  });
  const alertsQuery = useQuery({
    ...getAlertsQueryOptions({
      params: {
        vehicleId, from: fromIso, to: toIso, limit: 200,
      },
    }),
    enabled: !rangeError,
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  });

  const trace = traceQuery.data;
  const events = useMemo<TraceEvent[]>(
    () => {
      const items = (alertsQuery.data?.data ?? []) as FleetAlert[];
      return items.flatMap((alert) => {
        const asTracking = alert as unknown as TrackingAlert;
        const at = alertTime(asTracking);
        const position = alertPosition(asTracking);
        if (!at || !position || at < fromIso || at >= toIso)
          return [];
        return [
          {
            id: alert.id,
            position,
            title: alertHeadline(
              asTracking,
              vehicleName,
            ),
            at,
            severity: alert.severity,
          },
        ];
      }).sort((a, b) => a.at.localeCompare(b.at));
    },
    [
      alertsQuery.data,
      fromIso,
      toIso,
      vehicleName,
    ],
  );

  useEffect(
    () => {
      onTrace(trace && !rangeError ? {
        key: `${trace.vehicle_id}|${trace.from}|${trace.to}`, trace, events,
      } : null);
    },
    [
      trace,
      events,
      rangeError,
      onTrace,
    ],
  );
  useEffect(
    () => () => onTrace(null),
    [onTrace],
  );

  const summary = trace?.summary;
  // A range inside one calendar day lists stop times alone; a longer one dates them.
  const sameDay = !rangeError && range.from.toDateString() === new Date(range.to.getTime() - 1).toDateString();
  const stats: {
    icon: typeof Route; label: string; value: string;
  }[] = summary
    ? [
        {
          icon: Route, label: "Distance", value: `${summary.distance_km.toFixed(1)} km`,
        },
        {
          icon: Timer, label: "Moving", value: formatMinutes(summary.moving_minutes),
        },
        {
          icon: Clock, label: "Idling", value: formatMinutes(summary.idle_minutes),
        },
        {
          icon: ParkingCircle, label: "Stops", value: `${summary.stops}${summary.stops ? ` · ${formatMinutes(summary.stopped_minutes)}` : ""}`,
        },
        {
          icon: Gauge, label: "Max speed", value: summary.max_speed_kph != null ? `${Math.round(summary.max_speed_kph)} km/h` : "-",
        },
        {
          icon: Gauge, label: "Avg moving", value: summary.avg_speed_kph != null ? `${Math.round(summary.avg_speed_kph)} km/h` : "-",
        },
      ]
    : [];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={onClose}
          aria-label="Back to vehicles"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="min-w-0">
          <p className="text-sm font-semibold truncate">{vehicleName}</p>
          <p className="text-[11px] text-muted-foreground">Where it has been</p>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1">
        {RANGES.map(r => (
          <Button
            key={r.key}
            type="button"
            size="sm"
            variant={rangeKey === r.key ? "default" : "outline"}
            className="h-7 px-1 text-[11px]"
            onClick={() => pickRange(r.key)}
          >
            {r.label}
          </Button>
        ))}
      </div>

      {rangeKey === "custom" && (
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label
              htmlFor="trace-from"
              className="text-[11px]"
            >
              From
            </Label>
            <Input
              id="trace-from"
              type="datetime-local"
              className="h-8 text-xs"
              value={custom.from}
              onChange={e => setCustom(c => ({
                ...c, from: e.target.value,
              }))}
            />
          </div>
          <div className="space-y-1">
            <Label
              htmlFor="trace-to"
              className="text-[11px]"
            >
              To
            </Label>
            <Input
              id="trace-to"
              type="datetime-local"
              className="h-8 text-xs"
              value={custom.to}
              onChange={e => setCustom(c => ({
                ...c, to: e.target.value,
              }))}
            />
          </div>
        </div>
      )}

      {rangeError
        ? <p className="text-xs text-destructive">{rangeError}</p>
        : traceQuery.isLoading
          ? (
              <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading the trace...
              </div>
            )
          : traceQuery.isError
            ? (
                <div className="space-y-2 py-4 text-center">
                  <p className="text-xs text-destructive">Unable to load the trace.</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => traceQuery.refetch()}
                  >
                    Try again
                  </Button>
                </div>
              )
            : trace && summary && summary.fixes === 0
              ? <p className="py-6 text-center text-xs text-muted-foreground">No positions recorded in this period.</p>
              : trace && summary && (
                <>
                  <div className="grid grid-cols-2 gap-1.5">
                    {stats.map(({
                      icon: Icon, label, value,
                    }) => (
                      <div
                        key={label}
                        className="rounded-xl bg-muted/30 px-2.5 py-2"
                      >
                        <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
                          <Icon className="h-3 w-3" />
                          {label}
                        </p>
                        <p className="text-sm font-semibold">{value}</p>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1 text-[11px] text-muted-foreground">
                    <p className="flex items-center gap-1.5">
                      <Flag className="h-3 w-3 text-success" />
                      {`First GPS position ${formatDateTime(summary.first_fix_at)}`}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-destructive" />
                      {`Last GPS position ${formatDateTime(summary.last_fix_at)}`}
                    </p>
                    {trace.truncated && <p className="text-warning">This period has too many positions to draw at once; the trace stops early. Pick a shorter period.</p>}
                  </div>

                  {trace.stops.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium">Stops</p>
                      {trace.stops.map((stop, i) => (
                        <button
                          key={stop.from}
                          type="button"
                          className="flex w-full items-start gap-2 rounded-xl bg-muted/30 px-2.5 py-2 text-left hover:bg-muted/50"
                          onClick={() => onFocus([
                            stop.lat,
                            stop.lng,
                          ])}
                        >
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-warning text-[10px] font-semibold text-warning-foreground">{i + 1}</span>
                          <span className="min-w-0">
                            <span className="block text-xs font-medium">
                              {`${stopTime(
                                stop.from,
                                sameDay,
                              )} – ${stopTime(
                                stop.to,
                                sameDay,
                              )} · ${formatMinutes(stop.minutes)}`}
                            </span>
                            <span className="block text-[10px] text-muted-foreground">
                              {stop.engine_on === true ? "Engine running (idling)" : stop.engine_on === false ? "Engine off" : "Engine state not reported"}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {events.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium">Alerts on this trip</p>
                      {events.map(event => (
                        <button
                          key={event.id}
                          type="button"
                          className={`flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left ${event.severity === "critical" || event.severity === "high" ? "bg-destructive/10" : "bg-warning/10"}`}
                          onClick={() => onFocus(event.position)}
                        >
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
                          <span className="min-w-0">
                            <span className="block text-xs font-medium">{event.title}</span>
                            <span className="block text-[10px] text-muted-foreground">{formatDateTime(event.at)}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
    </div>
  );
}
