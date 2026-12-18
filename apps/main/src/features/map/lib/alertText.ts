import type {
  TrackingAlert, TrackingAlertFrame,
} from "@truckmoov/api/fleet";

const FALLBACK_VEHICLE = "A vehicle";
const FALLBACK_ZONE = "a zone";

const ZONE_SENTENCES: Record<string, (vehicle: string, zone: string) => string> = {
  geofence_entry: (vehicle, zone) => `${vehicle} entered ${zone}`,
  geofence_exit: (vehicle, zone) => `${vehicle} left ${zone}`,
  geofence_dwell: (vehicle, zone) => `${vehicle} has stayed in ${zone} longer than allowed`,
};

const PLAIN_SENTENCES: Record<string, (vehicle: string) => string> = {
  route_deviation: vehicle => `${vehicle} is off its route`,
  unauthorized_usage: vehicle => `${vehicle} is being used without permission`,
  tracker_offline: vehicle => `${vehicle} stopped reporting`,
};

const TYPE_LABELS: Record<string, string> = { vehicle_document_expired: "Vehicle document expired" };

const VIOLATION_SENTENCES: Record<string, (vehicle: string, recorded: string | null) => string> = {
  overspeeding: (vehicle, recorded) => `${vehicle} was speeding${recorded ? ` at ${recorded}` : ""}`,
  harsh_braking: vehicle => `${vehicle} braked harshly`,
  harsh_acceleration: vehicle => `${vehicle} accelerated harshly`,
  harsh_cornering: vehicle => `${vehicle} cornered harshly`,
  restricted_hours: vehicle => `${vehicle} was driven in restricted hours`,
};

function speed(value: unknown): string | null {
  const n = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? `${Math.round(n)} km/h` : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function zoneNameOf(details: Record<string, unknown> | null | undefined): string | null {
  return text(details?.zoneName) ?? text(details?.zone_name) ?? text(details?.geofence_name) ?? text(details?.geofenceName);
}

function humanise(type: string): string {
  if (TYPE_LABELS[type])
    return TYPE_LABELS[type];
  const words = type.replace(
    /[_.]+/g,
    " ",
  ).trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "New alert";
}

/** Reads an alert.triggered frame as it actually arrives, not as the list endpoint shapes it. */
export function alertFromFrame(frame: TrackingAlertFrame, now = new Date()): TrackingAlert {
  const {
    alert_id, alert_type, severity, vehicle_id, job_id, details, ...flat
  } = frame;
  const merged = {
    ...flat, ...(details ?? {}),
  };
  const triggeredAt = text(merged.at) ?? now.toISOString();
  return {
    id: text(alert_id) ?? `${alert_type ?? "alert"}-${vehicle_id ?? "fleet"}-${triggeredAt}`,
    type: text(alert_type) ?? "alert",
    severity: text(severity) ?? "medium",
    vehicleId: text(vehicle_id),
    geofenceId: text(merged.zoneId) ?? text(merged.zone_id) ?? text(merged.geofence_id),
    details: {
      ...merged, ...(job_id ? { jobId: job_id } : {}),
    },
    triggeredAt,
  };
}

export function alertHeadline(alert: TrackingAlert, vehicleName?: string | null): string {
  const explicit = text(alert.title) ?? text(alert.message);
  if (explicit)
    return explicit;
  const vehicle = vehicleName || FALLBACK_VEHICLE;
  const d = alert.details;
  if (alert.type === "violation") {
    const recorded = text(d?.recorded_value);
    const sentence = VIOLATION_SENTENCES[text(d?.violation_type) ?? ""];
    if (sentence) {
      return sentence(
        vehicle,
        recorded,
      );
    }
    return `${vehicle} broke ${text(d?.rule_name) ?? "a violation rule"}${recorded ? ` (${recorded})` : ""}`;
  }
  if (alert.type === "geofence_speeding") {
    const at = speed(d?.speedKph);
    return `${vehicle} was speeding${at ? ` at ${at}` : ""} in ${zoneNameOf(d) ?? FALLBACK_ZONE}`;
  }
  if (alert.type === "road_speeding") {
    const at = speed(d?.speedKph);
    const road = text(d?.roadName);
    return `${vehicle} was speeding${at ? ` at ${at}` : ""}${road ? ` on ${road}` : ""}`;
  }
  if (alert.type === "vehicle_document_expired") {
    const name = text(d?.document_name) ?? text(d?.document_type);
    return name ? `${vehicle}: ${name} expired` : `${vehicle}: a vehicle document expired`;
  }
  const zoneSentence = ZONE_SENTENCES[alert.type];
  if (zoneSentence) {
    return zoneSentence(
      vehicle,
      zoneNameOf(d) ?? FALLBACK_ZONE,
    );
  }
  const plain = PLAIN_SENTENCES[alert.type];
  if (plain)
    return plain(vehicle);
  const message = text(d?.message);
  return message ? `${vehicle}: ${message}` : humanise(alert.type);
}

/** The rule, zone or road behind an alert, for the line under its headline. */
export function alertContext(alert: TrackingAlert): string | null {
  const d = alert.details;
  const trip = tripSpeedingCount(d);
  if (alert.type === "violation") {
    const rule = text(d?.rule_name);
    const limit = text(d?.threshold);
    return joinContext(
      rule ? `Rule "${rule}"${limit ? ` · limit ${limit}` : ""}` : null,
      trip,
    );
  }
  if (alert.type === "geofence_speeding" || alert.type === "road_speeding") {
    const limit = speed(d?.limitKph);
    return joinContext(
      limit ? `Limit ${limit}` : null,
      trip,
    );
  }
  if (ZONE_SENTENCES[alert.type])
    return zoneNameOf(d) ? `Zone ${zoneNameOf(d)}` : null;
  return null;
}

/** Only the first speeding alert of a trip is sent; it counts the ones after it. */
function tripSpeedingCount(details: Record<string, unknown> | null | undefined): string | null {
  const count = details?.trip_speeding_count;
  return typeof count === "number" && count > 1 ? `Speeding ${count} times this trip` : null;
}

function joinContext(...parts: Array<string | null>): string | null {
  const shown = parts.filter((part): part is string => part !== null);
  return shown.length ? shown.join(" · ") : null;
}

export function alertTime(alert: TrackingAlert): string | undefined {
  return alert.triggeredAt ?? alert.createdAt;
}

export const ZONE_ALERT_TYPES = new Set(Object.keys(ZONE_SENTENCES));

function coordinate(value: unknown, limit: number): number | null {
  const n = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
}

/** Where the alert fired: the list sends latitude/longitude, socket frames only carry details. */
export function alertPosition(alert: TrackingAlert): [number, number] | null {
  const d = alert.details;
  const lat = coordinate(
    alert.latitude ?? d?.lat ?? d?.latitude,
    90,
  );
  const lng = coordinate(
    alert.longitude ?? d?.lng ?? d?.longitude,
    180,
  );
  return lat === null || lng === null ? null : [
    lat,
    lng,
  ];
}

const KIND_LABELS: Record<string, string> = {
  geofence_entry: "Zone entry",
  geofence_exit: "Zone exit",
  geofence_dwell: "Stayed too long in a zone",
  geofence_speeding: "Speeding in a zone",
  road_speeding: "Speeding",
  route_deviation: "Off route",
  fuel_drop: "Fuel drop",
  tracker_offline: "Tracker offline",
  violation: "Violation",
  vehicle_document_expired: "Vehicle document expired",
};

/** A short name for the kind of alert, e.g. "Zone exit". */
export function alertKindLabel(type: string): string {
  return KIND_LABELS[type] ?? humanise(type);
}

/** Owner operators work alone, so nothing escalates to a team: an escalated alert reads as open. */
export function shownAlertStatus<T extends string | undefined>(status: T, individual: boolean): T | "open" {
  return individual && status === "escalated" ? "open" : status;
}
