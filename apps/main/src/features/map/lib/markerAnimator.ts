import type L from "leaflet";
import { distanceM } from "./playback";

export type LatLng = {
  lat: number; lng: number;
};

export type Fix = LatLng & {
  heading: number | null;
  speedKph: number | null;
  fixedAt: string | null;
};

export const MIN_INTERVAL_MS = 5_000;
export const MAX_INTERVAL_MS = 60_000;
export const DEFAULT_INTERVAL_MS = 30_000;
export const SNAP_DISTANCE_M = 2_000;
export const RECKON_MIN_KPH = 5;
export const RECKON_MAX_M = 300;
export const GLIDE_MS = 1_000;
const FOLLOW_EVERY_MS = 1_000;

export function fixInterval(prevFixedAt: string | null | undefined, fixedAt: string | null | undefined) {
  const gap = Date.parse(fixedAt ?? "") - Date.parse(prevFixedAt ?? "");
  if (!Number.isFinite(gap) || gap <= 0)
    return DEFAULT_INTERVAL_MS;
  return Math.min(
    MAX_INTERVAL_MS,
    Math.max(
      MIN_INTERVAL_MS,
      gap,
    ),
  );
}

export function lerp(a: LatLng, b: LatLng, f: number): LatLng {
  const t = Math.min(
    1,
    Math.max(
      0,
      f,
    ),
  );
  return {
    lat: a.lat + (b.lat - a.lat) * t,
    lng: a.lng + (b.lng - a.lng) * t,
  };
}

export function offset(from: LatLng, headingDeg: number, meters: number): LatLng {
  const rad = headingDeg * Math.PI / 180;
  return {
    lat: from.lat + (meters * Math.cos(rad)) / 111_320,
    lng: from.lng + (meters * Math.sin(rad)) / (111_320 * Math.cos(from.lat * Math.PI / 180)),
  };
}

/** Metres to project past the last fix, capped at RECKON_MAX_M and one interval's travel. */
export function reckonDistance(speedKph: number | null, heading: number | null, elapsedMs: number, intervalMs: number) {
  if (speedKph == null || heading == null || speedKph <= RECKON_MIN_KPH || elapsedMs <= 0)
    return 0;
  const perMs = speedKph / 3600;
  return Math.min(
    perMs * elapsedMs,
    perMs * intervalMs,
    RECKON_MAX_M,
  );
}

export function shouldSnap(from: LatLng | null, to: LatLng, opts: {
  stationary: boolean; hidden: boolean; reducedMotion: boolean;
}) {
  return !from || opts.stationary || opts.hidden || opts.reducedMotion || distanceM(
    from,
    to,
  ) > SNAP_DISTANCE_M;
}

/** The rotation to turn to from `current` that reaches `heading` along the shorter way round. */
export function shortestRotation(current: number, heading: number) {
  const delta = ((((heading - current) % 360) + 540) % 360) - 180;
  return current + delta;
}

export type Track = {
  from: LatLng;
  to: LatLng;
  startMs: number;
  durationMs: number;
  intervalMs?: number;
  heading: number | null;
  speedKph: number | null;
};

export function trackPosition(track: Track, nowMs: number): LatLng {
  const elapsed = nowMs - track.startMs;
  const ahead = reckonDistance(
    track.speedKph,
    track.heading,
    elapsed,
    track.intervalMs ?? track.durationMs,
  );
  const projected = ahead > 0 ? offset(
    track.to,
    track.heading!,
    ahead,
  ) : track.to;
  return elapsed < track.durationMs
    ? lerp(
        track.from,
        projected,
        elapsed / track.durationMs,
      )
    : projected;
}

type Entry = {
  marker: L.Marker;
  track: Track;
  key: string;
  fixedAt: string | null;
  rotation: number;
  drawn: LatLng;
  epoch: number;
};

/** Moves live markers smoothly between socket fixes on one shared animation frame loop. */
export function createMarkerAnimator() {
  const entries = new Map<string, Entry>();
  let raf = 0;
  let running = false;
  let hiddenEpoch = 0;
  let followId: string | null = null;
  let followed: ((at: LatLng) => void) | null = null;
  let lastFollow = 0;
  const reducedMotion = () => typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

  const draw = (id: string, entry: Entry, now: number) => {
    const at = trackPosition(
      entry.track,
      now,
    );
    if (at.lat === entry.drawn.lat && at.lng === entry.drawn.lng)
      return;
    entry.drawn = at;
    entry.marker.setLatLng([
      at.lat,
      at.lng,
    ]);
    if (id === followId && followed && now - lastFollow >= FOLLOW_EVERY_MS) {
      lastFollow = now;
      followed(at);
    }
  };

  const tick = () => {
    const now = performance.now();
    entries.forEach((entry, id) => draw(
      id,
      entry,
      now,
    ));
    raf = requestAnimationFrame(tick);
  };

  const onVisibility = () => {
    if (document.hidden)
      hiddenEpoch++;
  };

  const applyRotation = (entry: Entry) => {
    const el = entry.marker.getElement()?.querySelector<HTMLElement>("[data-heading]");
    if (el)
      el.style.transform = `rotate(${entry.rotation}deg)`;
  };

  return {
    start() {
      if (running)
        return;
      running = true;
      document.addEventListener(
        "visibilitychange",
        onVisibility,
      );
      raf = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener(
        "visibilitychange",
        onVisibility,
      );
      entries.clear();
    },
    /** Returns the rotation to draw the arrow at, for building the icon. */
    rotationOf(id: string, heading: number | null) {
      const entry = entries.get(id);
      if (!entry)
        return heading ?? 0;
      return entry.rotation;
    },
    update(id: string, marker: L.Marker, fix: Fix, stationary: boolean) {
      const now = performance.now();
      const to = {
        lat: fix.lat, lng: fix.lng,
      };
      const key = `${fix.lat},${fix.lng},${fix.fixedAt}`;
      const entry = entries.get(id);
      if (entry && entry.marker === marker && entry.key === key)
        return;
      const from = entry && entry.marker === marker ? trackPosition(
        entry.track,
        now,
      ) : null;
      const snap = shouldSnap(
        from,
        to,
        {
          stationary, hidden: document.hidden || entry?.epoch !== hiddenEpoch, reducedMotion: reducedMotion(),
        },
      );
      const rotation = fix.heading == null
        ? entry?.rotation ?? 0
        : entry ? shortestRotation(
          entry.rotation,
          fix.heading,
        ) : fix.heading;
      const next: Entry = {
        marker,
        key,
        fixedAt: fix.fixedAt,
        rotation,
        drawn: from ?? to,
        epoch: hiddenEpoch,
        track: {
          from: snap ? to : from!,
          to,
          startMs: now,
          durationMs: snap ? 0 : GLIDE_MS,
          intervalMs: fixInterval(
            entry?.fixedAt,
            fix.fixedAt,
          ),
          heading: fix.heading,
          speedKph: stationary ? 0 : fix.speedKph,
        },
      };
      entries.set(
        id,
        next,
      );
      if (snap) {
        next.drawn = to;
        marker.setLatLng([
          to.lat,
          to.lng,
        ]);
        if (id === followId && followed) {
          lastFollow = now;
          followed(to);
        }
      }
      applyRotation(next);
    },
    /** Re-applies the arrow rotation after the marker's icon was replaced. */
    refresh(id: string) {
      const entry = entries.get(id);
      if (entry)
        applyRotation(entry);
    },
    remove(id: string) {
      entries.delete(id);
    },
    clear() {
      entries.clear();
    },
    position(id: string): LatLng | null {
      return entries.get(id)?.drawn ?? null;
    },
    follow(id: string | null, pan: ((at: LatLng) => void) | null) {
      followId = id;
      followed = pan;
      lastFollow = 0;
    },
  };
}

export type MarkerAnimator = ReturnType<typeof createMarkerAnimator>;
