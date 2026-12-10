import type {
  DriverCommunicationPreference, DriverInput, DriverStatus, FleetDriver,
} from "@truckmoov/api/fleet";
import type { DriverFormData } from "@/components/drivers/DriverFormDialog";
import type { Driver } from "@/types";
import { scoreBandFor } from "@/features/drivers/utils/driverPerformance";

export const DRIVER_STATUSES = [
  "active",
  "available",
  "offline",
  "suspended",
] as const satisfies readonly DriverStatus[];
export type KnownDriverStatus = (typeof DRIVER_STATUSES)[number];
export const COMMUNICATION_PREFERENCES: DriverCommunicationPreference[] = [
  "whatsapp",
  "sms",
  "email",
  "voice",
];

export type DriverRow = Omit<FleetDriver, "status" | "communicationPreference"> & {
  status?: KnownDriverStatus;
  communicationPreference?: DriverCommunicationPreference;
};

export function readEnum<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  if (typeof value === "string" && allowed.includes(value as T))
    return value as T;
  if (!value || typeof value !== "object")
    return undefined;

  for (const key of [
    "value",
    "name",
    "status",
    "key",
  ]) {
    const candidate = (value as Record<string, unknown>)[key];
    if (typeof candidate === "string" && allowed.includes(candidate.toLowerCase() as T))
      return candidate.toLowerCase() as T;
  }
  return undefined;
}

export function toDriverRow(driver: FleetDriver): DriverRow {
  return {
    ...driver,
    name: driver.name || [
      driver.firstName,
      driver.lastName,
    ].filter(Boolean).join(" "),
    status: readEnum(
      driver.status,
      DRIVER_STATUSES,
    ),
    communicationPreference: readEnum(
      driver.communicationPreference,
      COMMUNICATION_PREFERENCES,
    ),
  };
}

export function formatScore(score: number | null) {
  return score === null ? "Unscored" : `${Math.round(score)}%`;
}

/** Behaviour score (0–100, last 30 days of events), null when no events. performanceScore is on-time delivery, a different metric. */
export function driverScore(row: DriverRow): number | null {
  return row.behaviorScore ?? null;
}

export function driverScoreBand(row: DriverRow) {
  return row.scoreBand ?? scoreBandFor(row.behaviorScore);
}

// Legacy `Driver` shape for DriverDetailsSheet; scores and trip history come from the detail endpoint.
export function toLocalDriver(row: DriverRow): Driver {
  const totalTrips = row.completedTrips ?? 0;
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email ?? undefined,
    licenseNumber: row.licenseNumber,
    licenseExpiry: row.licenseExpiryDate ? new Date(row.licenseExpiryDate) : new Date(),
    status: row.status,
    totalTrips,
    communicationPreference: (row.preferredChannel ?? row.communicationPreference ?? "whatsapp") as Driver["communicationPreference"],
  };
}

export function toDriverInput(data: DriverFormData): DriverInput {
  return {
    firstName: data.firstName,
    lastName: data.lastName,
    phone: data.phone,
    email: data.email || undefined,
    licenseNumber: data.licenseNumber,
    licenseExpiryDate: data.licenseExpiry,
    status: data.status,
    communicationPreference: data.communicationPreference,
  };
}

export function toDriverFormValues(driver: DriverRow) {
  return {
    name: driver.name,
    phone: driver.phone,
    email: driver.email,
    licenseNumber: driver.licenseNumber,
    licenseExpiry: driver.licenseExpiryDate,
    status: driver.status,
    communicationPreference: driver.communicationPreference,
  };
}
