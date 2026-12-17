import type {
  DeviceInsightsDigest, DeviceIssueKind,
} from "@truckmoov/api/fleet";

export const ISSUE_LABEL: Record<DeviceIssueKind, string> = {
  offline: "Tracker offline",
  never_reported: "Never reported",
  carrier_blocked: "Blocked by network check",
  power_lost: "Lost vehicle power",
  low_battery: "Battery low",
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
