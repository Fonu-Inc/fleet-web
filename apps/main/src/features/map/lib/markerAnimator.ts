import type L from "leaflet";
import {
  bearing, distanceM,
} from "./playback";

export type LatLng = {
  lat: number; lng: number;
};

export type Fix = LatLng & {
  heading: number | null;
  speedKph: number | null;
  fixedAt: string | null;
};

export const SNAP_DISTANCE_M = 2_000;
export const GLIDE_MS = 1_000;
/** Below this the gap between two fixes is GPS jitter, too short to give a direction. */
export const BEARING_MIN_M = 10;
const HEADING_MIN_KPH = 2;
const FOLLOW_EVERY_MS = 1_000;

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

/** Direction of travel: the bearing from the previous fix, else the tracker's course while moving, else null (keep the last one). */
export function travelHeading(prev: LatLng | null | undefined, fix: Fix): number | null {
  if (prev && distanceM(
    prev,
    fix,
  ) >= BEARING_MIN_M) {
    return bearing(
      prev,
      fix,
    );
  }
  if (fix.heading != null && (fix.speedKph == null || fix.speedKph > HEADING_MIN_KPH))
    return fix.heading;
  return null;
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
};

/** Never past the last fix, so the marker stays on the trail. */
export function trackPosition(track: Track, nowMs: number): LatLng {
  const elapsed = nowMs - track.startMs;
  return elapsed < track.durationMs
    ? lerp(
        track.from,
        track.to,
        elapsed / track.durationMs,
      )
    : track.to;
}

type Entry = {
  marker: L.Marker;
  track: Track;
  key: string;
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
  let moved: ((id: string, at: LatLng) => void) | null = null;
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
    moved?.(
      id,
      at,
    );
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
    /** `before` is the point ahead of this fix on the trail, for a heading on a marker's first fix. */
    update(id: string, marker: L.Marker, fix: Fix, stationary: boolean, before?: LatLng | null) {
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
      const same = entry && entry.marker === marker ? entry : undefined;
      const heading = travelHeading(
        same ? same.track.to : before,
        fix,
      );
      const rotation = heading == null
        ? entry?.rotation ?? 0
        : entry ? shortestRotation(
          entry.rotation,
          heading,
        ) : heading;
      const next: Entry = {
        marker,
        key,
        rotation,
        drawn: from ?? to,
        epoch: hiddenEpoch,
        track: {
          from: snap ? to : from!,
          to,
          startMs: now,
          durationMs: snap ? 0 : GLIDE_MS,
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
        moved?.(
          id,
          to,
        );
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
    /** Called with every position the marker is drawn at, so the trail can end on it. */
    onMove(listener: ((id: string, at: LatLng) => void) | null) {
      moved = listener;
    },
    follow(id: string | null, pan: ((at: LatLng) => void) | null) {
      followId = id;
      followed = pan;
      lastFollow = 0;
    },
  };
}

export type MarkerAnimator = ReturnType<typeof createMarkerAnimator>;
