import type { PlaybackEventType } from "@truckmoov/api/tracking";
import type {
  PlaybackChannel, PlaybackSample, PlaybackStop,
} from "../../lib/playback";
import {
  formatDayMonthTime, formatTime,
} from "@truckmoov/app-core/utils/time-utils";
import {
  AlertTriangle, Gauge, Key, MapPin, Pause, Play, PlugZap, RotateCcw, Wifi, WifiOff, Zap,
} from "lucide-react";
import {
  useEffect, useMemo, useRef, useState,
} from "react";
import { Slider } from "@/components/shadcn/slider";
import { Switch } from "@/components/shadcn/switch";
import { cn } from "@/lib/utils";
import {
  frameAt, indexAt, publishFrame, stopAt, stoppedMs,
} from "../../lib/playback";
import {
  compass, formatMinutes,
} from "../../lib/vehicleDetails";

export type TimelineEvent = {
  id: string;
  ms: number;
  kind: PlaybackEventType | "geofence" | "overspeed" | "alert";
  label: string;
  detail?: string;
};

const EVENT_ICON: Record<TimelineEvent["kind"], typeof Key> = {
  ignition_on: Key,
  ignition_off: Key,
  power_cut: PlugZap,
  power_restored: Zap,
  alarm: AlertTriangle,
  signal_lost: WifiOff,
  signal_restored: Wifi,
  geofence: MapPin,
  overspeed: Gauge,
  alert: AlertTriangle,
};

const EVENT_TONE: Record<TimelineEvent["kind"], string> = {
  ignition_on: "text-success",
  ignition_off: "text-muted-foreground",
  power_cut: "text-destructive",
  power_restored: "text-success",
  alarm: "text-destructive",
  signal_lost: "text-warning",
  signal_restored: "text-success",
  geofence: "text-primary",
  overspeed: "text-destructive",
  alert: "text-destructive",
};

const SPEEDS = [
  1,
  4,
  16,
  60,
];

/** Real milliseconds a skipped stop takes to cross at 1×. */
const SKIP_MS = 1000;
/** Real milliseconds the moving part of the range takes at 1×. */
const PLAY_MS = 120_000;

type Props = {
  samples: PlaybackSample[];
  stops: PlaybackStop[];
  events: TimelineEvent[];
  channel: PlaybackChannel;
  /** Owner operators: an event inside a skipped stop halts playback there. */
  individual: boolean;
  multiDay: boolean;
};

export function VehiclePlaybackPlayer({
  samples, stops, events, channel, individual, multiDay,
}: Props) {
  const start = samples[0].ms;
  const end = samples[samples.length - 1].ms;
  const span = Math.max(
    1,
    end - start,
  );
  const [
    t,
    setT,
  ] = useState(start);
  const [
    playing,
    setPlaying,
  ] = useState(false);
  const [
    speed,
    setSpeed,
  ] = useState(1);
  const [
    skipStops,
    setSkipStops,
  ] = useState(true);
  const [
    haltedOn,
    setHaltedOn,
  ] = useState<TimelineEvent | null>(null);
  const tRef = useRef(t);
  tRef.current = t;
  const base = useMemo(
    () => Math.max(
      1,
      span - (skipStops ? stoppedMs(
        stops,
        start,
        end,
      ) : 0),
    ) / PLAY_MS,
    [
      span,
      skipStops,
      stops,
      start,
      end,
    ],
  );

  const seek = (ms: number) => {
    setHaltedOn(null);
    setT(Math.min(
      end,
      Math.max(
        start,
        ms,
      ),
    ));
  };

  useEffect(
    () => {
      channel.seek = seek;
      return () => {
        channel.seek = null;
      };
    },
  );

  useEffect(
    () => {
      publishFrame(
        channel,
        frameAt(
          samples,
          t,
        ),
      );
    },
    [
      channel,
      samples,
      t,
    ],
  );
  useEffect(
    () => () => publishFrame(
      channel,
      null,
    ),
    [channel],
  );

  useEffect(
    () => {
      if (!playing)
        return;
      let raf = 0;
      let last = performance.now();
      const tick = (now: number) => {
        const dt = Math.min(
          now - last,
          250,
        );
        last = now;
        const prev = tRef.current;
        const stop = skipStops ? stopAt(
          stops,
          prev,
        ) : null;
        let next = stop
          ? Math.min(
              stop.toMs,
              prev + dt * (stop.toMs - stop.fromMs) * speed / SKIP_MS,
            )
          : prev + dt * base * speed;
        if (stop && individual) {
          const hit = events.find(e => e.ms > prev && e.ms <= next && e.ms < stop.toMs);
          if (hit) {
            setT(hit.ms);
            setHaltedOn(hit);
            setPlaying(false);
            return;
          }
        }
        if (next >= end) {
          next = end;
          setT(next);
          setPlaying(false);
          return;
        }
        setT(next);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    },
    [
      playing,
      speed,
      skipStops,
      stops,
      events,
      individual,
      end,
      base,
    ],
  );

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    setHaltedOn(null);
    channel.autoPan = true;
    const from = t >= end ? start : t;
    if (from !== t)
      setT(from);
    const at = frameAt(
      samples,
      from,
    );
    if (at)
      channel.focus?.(at);
    setPlaying(true);
  };

  const i = indexAt(
    samples,
    t,
  );
  const sample = samples[i];
  const frame = frameAt(
    samples,
    t,
  );
  const stop = stopAt(
    stops,
    t,
  );
  const when = multiDay ? formatDayMonthTime(new Date(t)) : formatTime(new Date(t));
  const pct = (ms: number) => `${((ms - start) / span) * 100}%`;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <button
          type="button"
          aria-label={playing ? "Pause playback" : "Play playback"}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
          onClick={togglePlay}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-px" />}
        </button>
        <button
          type="button"
          aria-label="Restart playback"
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={() => {
            setPlaying(false);
            seek(start);
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-tight">{when}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {stop
              ? `Parked · ${formatMinutes(Math.round((stop.toMs - stop.fromMs) / 60_000))}${sample.external_power === false ? " · Power off" : ""}`
              : [
                  sample.speed_kph != null ? `${Math.round(sample.speed_kph)} km/h` : null,
                  compass(frame?.heading),
                  sample.engine_on == null ? null : sample.engine_on ? "Ignition on" : "Ignition off",
                  sample.external_power === false ? "Power off" : null,
                ].filter(Boolean).join(" · ") || "No speed reported"}
          </p>
        </div>
      </div>

      <div className="space-y-1.5 px-3 pt-2 pb-2.5">
        <div className="relative h-4">
          {stops.map(s => (
            <div
              key={s.fromMs}
              className="absolute top-1.5 h-1 rounded-full bg-muted-foreground/30"
              style={{
                left: pct(s.fromMs), width: `max(2px, calc(${pct(s.toMs)} - ${pct(s.fromMs)}))`,
              }}
            />
          ))}
          {events.map((e) => {
            const Icon = EVENT_ICON[e.kind];
            return (
              <button
                key={e.id}
                type="button"
                aria-label={`${e.label} at ${formatDayMonthTime(new Date(e.ms))}`}
                title={`${e.label} · ${formatDayMonthTime(new Date(e.ms))}${e.detail ? `\n${e.detail}` : ""}`}
                className={cn(
                  "absolute top-0 -translate-x-1/2 rounded-sm bg-card p-px hover:scale-125",
                  EVENT_TONE[e.kind],
                  haltedOn?.id === e.id && "ring-1 ring-primary",
                )}
                style={{ left: pct(e.ms) }}
                onClick={() => {
                  setPlaying(false);
                  seek(e.ms);
                }}
              >
                <Icon className="h-3 w-3" />
              </button>
            );
          })}
        </div>
        <Slider
          aria-label="Playback position"
          min={start}
          max={end}
          step={1000}
          value={[t]}
          onValueChange={([value]) => {
            setPlaying(false);
            seek(value);
          }}
        />
        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
          <span>{multiDay ? formatDayMonthTime(new Date(start)) : formatTime(new Date(start))}</span>
          <div className="flex items-center gap-1.5">
            <label className="flex items-center gap-1 whitespace-nowrap">
              <Switch
                checked={skipStops}
                onCheckedChange={setSkipStops}
                className="scale-75"
                aria-label="Skip stops"
              />
              Skip stops
            </label>
            <div className="flex shrink-0 overflow-hidden rounded-md border border-border">
              {SPEEDS.map(s => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={speed === s}
                  className={cn(
                    "px-1.5 py-0.5 text-[10px] tabular-nums",
                    speed === s ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                  )}
                  onClick={() => setSpeed(s)}
                >
                  {`${s}×`}
                </button>
              ))}
            </div>
          </div>
          <span>{multiDay ? formatDayMonthTime(new Date(end)) : formatTime(new Date(end))}</span>
        </div>
        {haltedOn && (
          <p className="rounded-lg bg-warning/10 px-2 py-1 text-[11px] text-warning">
            {`${haltedOn.label} at ${formatTime(new Date(haltedOn.ms))} while parked`}
          </p>
        )}
      </div>
    </div>
  );
}
