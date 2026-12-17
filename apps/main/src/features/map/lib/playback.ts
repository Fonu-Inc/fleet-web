import type { PlaybackPoint } from "@truckmoov/api/tracking";

export type PlaybackFrame = {
  lat: number;
  lng: number;
  heading: number | null;
  /** Index of the sample at or before the frame time. */
  index: number;
};

/** Shared by the History panel (drives time) and the map (draws it), outside React so frames don't re-render the page. */
export type PlaybackChannel = {
  frame: PlaybackFrame | null;
  autoPan: boolean;
  listeners: Set<(frame: PlaybackFrame | null) => void>;
  seek: ((atMs: number) => void) | null;
  focus: ((at: {
    lat: number; lng: number;
  }) => void) | null;
};

export function createPlaybackChannel(): PlaybackChannel {
  return {
    frame: null, autoPan: true, listeners: new Set(), seek: null, focus: null,
  };
}

export function publishFrame(channel: PlaybackChannel, frame: PlaybackFrame | null) {
  channel.frame = frame;
  channel.listeners.forEach(listener => listener(frame));
}

export type PlaybackSample = PlaybackPoint & { ms: number };

export function toSamples(points: PlaybackPoint[]): PlaybackSample[] {
  return points
    .map(p => ({
      ...p, ms: Date.parse(p.at),
    }))
    .filter(p => Number.isFinite(p.ms) && Number.isFinite(p.lat) && Number.isFinite(p.lng) && !(p.lat === 0 && p.lng === 0))
    .sort((a, b) => a.ms - b.ms);
}

function toRad(deg: number) {
  return deg * Math.PI / 180;
}

export function distanceM(a: {
  lat: number; lng: number;
}, b: {
  lat: number; lng: number;
}) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

export function bearing(a: {
  lat: number; lng: number;
}, b: {
  lat: number; lng: number;
}) {
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) - Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return (Math.atan2(
    y,
    x,
  ) * 180 / Math.PI + 360) % 360;
}

export function indexAt(samples: PlaybackSample[], ms: number) {
  let lo = 0;
  let hi = samples.length - 1;
  if (hi < 0 || ms <= samples[0].ms)
    return 0;
  if (ms >= samples[hi].ms)
    return hi;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].ms <= ms)
      lo = mid;
    else
      hi = mid - 1;
  }
  return lo;
}

/** Position between the two samples around `ms`, moved at the pace their timestamps give. */
export function frameAt(samples: PlaybackSample[], ms: number): PlaybackFrame | null {
  if (samples.length === 0)
    return null;
  const i = indexAt(
    samples,
    ms,
  );
  const a = samples[i];
  const b = samples[i + 1];
  if (!b || ms <= a.ms) {
    return {
      lat: a.lat, lng: a.lng, heading: headingNear(
        samples,
        i,
      ), index: i,
    };
  }
  const f = Math.min(
    1,
    (ms - a.ms) / Math.max(
      1,
      b.ms - a.ms,
    ),
  );
  return {
    lat: a.lat + (b.lat - a.lat) * f,
    lng: a.lng + (b.lng - a.lng) * f,
    heading: headingNear(
      samples,
      i,
    ),
    index: i,
  };
}

function headingNear(samples: PlaybackSample[], i: number): number | null {
  const s = samples[i];
  if (s.heading != null && (s.speed_kph ?? 0) > 2)
    return s.heading;
  for (let j = i; j < samples.length - 1 && j < i + 20; j++) {
    if (distanceM(
      samples[j],
      samples[j + 1],
    ) > 5) {
      return bearing(
        samples[j],
        samples[j + 1],
      );
    }
  }
  for (let j = i; j > 0 && j > i - 20; j--) {
    if (distanceM(
      samples[j - 1],
      samples[j],
    ) > 5) {
      return bearing(
        samples[j - 1],
        samples[j],
      );
    }
  }
  return s.heading ?? null;
}

export type PlaybackStop = {
  fromMs: number; toMs: number;
};

const STOP_MIN_MS = 5 * 60_000;
const STOP_RADIUS_M = 100;
const STILL_KPH = 3;
/** A tracker that went quiet and woke up this close by was parked through the gap. */
const QUIET_GAP_RADIUS_M = 500;

/** Stretches of 5 minutes or more where the vehicle stayed put, including gaps where it sent nothing. */
export function findStops(samples: PlaybackSample[]): PlaybackStop[] {
  const stops: PlaybackStop[] = [];
  let start = 0;
  for (let i = 1; i <= samples.length; i++) {
    const s = samples[i];
    const still = s && distanceM(
      samples[start],
      s,
    ) <= STOP_RADIUS_M && (s.speed_kph ?? 0) < STILL_KPH;
    if (still)
      continue;
    const end = i - 1;
    const next = samples[i];
    const quietUntilNext = next && next.ms - samples[end].ms >= STOP_MIN_MS && distanceM(
      samples[end],
      next,
    ) <= QUIET_GAP_RADIUS_M;
    const toMs = quietUntilNext ? next.ms : samples[end].ms;
    if (toMs - samples[start].ms >= STOP_MIN_MS) {
      stops.push({
        fromMs: samples[start].ms, toMs,
      });
    }
    start = i;
  }
  return stops;
}

/** Stop time inside [fromMs, toMs]. */
export function stoppedMs(stops: PlaybackStop[], fromMs: number, toMs: number) {
  let total = 0;
  for (const s of stops) {
    total += Math.max(
      0,
      Math.min(
        s.toMs,
        toMs,
      ) - Math.max(
        s.fromMs,
        fromMs,
      ),
    );
  }
  return total;
}

export function stopAt(stops: PlaybackStop[], ms: number) {
  return stops.find(s => ms >= s.fromMs && ms < s.toMs) ?? null;
}

export function nearestSample(samples: PlaybackSample[], lat: number, lng: number) {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const d = (samples[i].lat - lat) ** 2 + (samples[i].lng - lng) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}
