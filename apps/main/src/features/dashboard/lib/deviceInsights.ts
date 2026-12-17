import type {
  DeviceInsightsDigest, DeviceIssueKind,
} from "@truckmoov/api/fleet";

export const ISSUE_LABEL: Record<DeviceIssueKind, string> = {
  offline: "Tracker offline",
  never_reported: "Never reported",
  carrier_blocked: "Blocked by network check",
  power_lost: "Lost vehicle power",
  low_battery: "Battery low",
  no_gps: "No GPS fix",
  device_check_failed: "Device check failed",
};

export function digestHeadline(digest: DeviceInsightsDigest): string {
  const n = digest.issues.length;
  if (n > 0)
    return `${n} tracker ${n === 1 ? "issue needs" : "issues need"} attention`;
  const {
    vehiclesMoved, distanceKm,
  } = digest.totals;
  return `All trackers healthy · ${vehiclesMoved} ${vehiclesMoved === 1 ? "vehicle" : "vehicles"} drove ${distanceKm} km`;
}

/** A digest goes stale once the next day's is due. */
export function isRecent(digest: DeviceInsightsDigest, now = Date.now()): boolean {
  return now - Date.parse(digest.createdAt) < 24 * 60 * 60 * 1000;
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h > 0 ? `${h}h ${String(m).padStart(
    2,
    "0",
  )}m` : `${m}m`;
}

/** "harsh_braking" reads as "Harsh braking". */
export function humanizeType(type: string): string {
  const words = type.replace(
    /[_-]+/g,
    " ",
  ).trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A tracker as it is now, from its device record and its newest report. */
export type LiveTracker = {
  heartbeat: "online" | "offline" | "never_reported" | null;
  lastSeen: string | null;
  batteryLevel: number | null;
  externalPower: boolean | null;
  gpsFix: boolean | null;
};

const LOW_BATTERY_PERCENT = 20;

/** Whether the tracker's latest state clears an issue the summary recorded; null when it can't be told. */
export function issueClearedNow(kind: DeviceIssueKind, live: LiveTracker | undefined): boolean | null {
  if (!live)
    return null;
  switch (kind) {
    case "offline":
    case "never_reported":
      return live.heartbeat == null ? null : live.heartbeat === "online";
    case "power_lost":
      return live.externalPower;
    case "low_battery":
      return live.batteryLevel == null ? null : live.batteryLevel >= LOW_BATTERY_PERCENT;
    case "no_gps":
      return live.gpsFix;
    default:
      return null;
  }
}
