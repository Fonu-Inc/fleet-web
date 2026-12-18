import type {
  Geofence, TrackingStatus, TrackingVehicle,
} from "@truckmoov/api/fleet";
import type { VehicleState } from "@truckmoov/api/tracking";
import { formatRelative } from "@truckmoov/app-core/utils/time-utils";

/** What the live map knows about a vehicle beyond its position: from its tracker's newest report and its device record. */
export type VehicleDetail = {
  state?: VehicleState;
  device?: {
    id: string; imei: string; model: string; manufacturer: string; signalStrength: number | null; batteryLevel: number | null;
  };
  today?: {
    distanceKm: number; drivingMinutes: number; idleMinutes: number; trips: number;
  };
  zones: string[];
};

const COMPASS = [
  "N",
  "NE",
  "E",
  "SE",
  "S",
  "SW",
  "W",
  "NW",
];

export function compass(heading: number | null | undefined) {
  if (heading == null || Number.isNaN(heading))
    return null;
  return COMPASS[Math.round((((heading % 360) + 360) % 360) / 45) % 8];
}

/** Below 40% the link is unreliable enough to miss frames. */
const DEGRADED_BELOW = 40;

export function networkOf(status: TrackingStatus, detail?: VehicleDetail) {
  const percent = detail?.state?.signal_strength ?? detail?.device?.signalStrength ?? null;
  if (status === "offline") {
    return {
      label: "Offline", percent, tone: "offline" as const,
    };
  }
  if (percent == null)
    return null;
  return percent < DEGRADED_BELOW
    ? {
        label: "Degraded", percent, tone: "degraded" as const,
      }
    : {
        label: "Online", percent, tone: "online" as const,
      };
}

/**
 * A connected tracker reporting without a GPS fix. Standing still, the vehicle is parked where it was
 * last fixed, which is normal; only a vehicle that is moving or has its engine on has a GPS problem.
 */
export function heldPosition(v: TrackingVehicle, detail?: VehicleDetail) {
  const noFix = detail?.state ? !detail.state.gps_valid : v.gpsFix === false;
  if (!v.position || !noFix || v.status === "offline")
    return null;
  const moving = detail?.state?.engine_on === true || (v.position.speedKph ?? 0) > 5;
  return moving ? "weak_gps" as const : "parked" as const;
}

/** How old the location is, and why it is not newer. */
export function fixLabel(v: TrackingVehicle, detail?: VehicleDetail) {
  if (!v.position)
    return "Never reported";
  const ago = formatRelative(v.position.fixedAt);
  const held = heldPosition(
    v,
    detail,
  );
  if (held === "parked")
    return `Parked · located ${ago}`;
  return held === "weak_gps" ? `Weak GPS signal · last located ${ago}` : ago;
}

/** The tracker's own backup battery: a level (GT06 reports 0–6, scaled to %) and, when sent, its voltage. */
export function trackerBatteryOf(detail?: VehicleDetail) {
  const percent = detail?.state?.battery_level ?? detail?.device?.batteryLevel ?? null;
  const volts = detail?.state?.battery_voltage ?? null;
  return percent == null && volts == null ? null : {
    percent, volts,
  };
}

/** The vehicle's supply voltage, which the tracker runs from. */
export function vehiclePowerOf(detail?: VehicleDetail) {
  return detail?.state?.power_voltage ?? null;
}

export function formatMinutes(minutes: number) {
  const m = Math.round(minutes);
  if (m < 60)
    return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(
    2,
    "0",
  )}m`;
}

/** The viewer's IANA time zone; the daily driving figures are cut on its calendar days. */
export function viewerTimeZone() {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

/** Today's date (YYYY-MM-DD) in the viewer's time zone. */
export function viewerToday() {
  return new Intl.DateTimeFormat(
    "en-CA",
    { timeZone: viewerTimeZone() },
  ).format(new Date());
}

function insidePolygon(lat: number, lng: number, ring: number[][]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [
      xi,
      yi,
    ] = ring[i];
    const [
      xj,
      yj,
    ] = ring[j];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

function metersBetween(lat1: number, lng1: number, lat2: number, lng2: number) {
  const rad = Math.PI / 180;
  const h = Math.sin(((lat2 - lat1) * rad) / 2) ** 2
    + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** The active zones a point is inside; polygons are stored [lng, lat]. */
export function zonesAt(geofences: Geofence[], lat: number, lng: number) {
  return geofences.filter((g) => {
    if (g.shape === "CIRCLE" && g.center && g.radiusMeters) {
      return metersBetween(
        lat,
        lng,
        g.center.latitude,
        g.center.longitude,
      ) <= g.radiusMeters;
    }
    return g.shape === "POLYGON" && g.coordinates.length > 2 && insidePolygon(
      lat,
      lng,
      g.coordinates,
    );
  }).map(g => g.name);
}

const ROAD_FACTOR = 1.3;
const MIN_TRUSTED_KPH = 15;
const FALLBACK_KPH = 30;

/**
 * The job ETA, recomputed from the newest fix with the server's rule so it moves
 * with the marker between snapshots. Null when there is no destination.
 */
export function liveEta(vehicle: TrackingVehicle) {
  const destination = vehicle.job?.destination;
  const position = vehicle.position;
  if (!destination || !position || vehicle.status === "offline")
    return null;
  const km = Math.round((metersBetween(
    position.lat,
    position.lng,
    destination.latitude,
    destination.longitude,
  ) / 1000) * ROAD_FACTOR * 10) / 10;
  const speed = position.speedKph != null && position.speedKph >= MIN_TRUSTED_KPH ? position.speedKph : FALLBACK_KPH;
  const minutes = Math.round((km / speed) * 60);
  return {
    minutes, distanceKm: km, at: new Date(Date.now() + minutes * 60_000).toISOString(), destination,
  };
}
