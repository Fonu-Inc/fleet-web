import type { DeviceEdit } from "@/shared/stores/partnerStore";
import type {
  DeviceModel, Installation, StockDevice,
} from "@/shared/utils/partnerDemoSeed";

export type DeviceState = "active" | "inactive" | "suspended" | "failed";

export type AssignedDevice = {
  /** The IMEI the device was stocked under (key for edits). */
  key: string;
  imei: string;
  manufacturer: string;
  model: string;
  tenant: string;
  state: DeviceState;
  /** Signal strength %; null when the API reports none (it does not yet). */
  signal: number | null;
  /** Minutes since the device last reported; null when unknown. */
  minutesSinceSeen: number | null;
  assignedAt: string;
  firmwareVersion: string;
  protocol: string;
};

export const DEVICE_STATE_LABEL: Record<DeviceState, string> = {
  active: "Active",
  inactive: "Inactive",
  suspended: "Suspended",
  failed: "Failed",
};

export const DEVICE_STATE_CLASS: Record<DeviceState, string> = {
  active: "bg-success/10 text-success",
  inactive: "bg-muted text-muted-foreground",
  suspended: "bg-destructive/10 text-destructive",
  failed: "bg-destructive/10 text-destructive",
};

/** Signal shows only once a device has been activated (active or suspended), like the design. */
export const showsSignal = (state: DeviceState) => state === "active" || state === "suspended";

/**
 * Devices with customers. The partner API returns no telemetry, so signal and last seen are null,
 * and a unit links to a customer only through an installation the partner can see.
 */
export function assignedDevices(
  stock: StockDevice[],
  models: DeviceModel[],
  installations: Installation[],
  edits: Record<string, DeviceEdit>,
): AssignedDevice[] {
  return stock.flatMap((d) => {
    if (![
      "Reserved",
      "Assigned",
      "Installed",
    ].includes(d.status)) {
      return [];
    }
    const job = installations.find(j => j.id === d.jobId);
    const model = models.find(m => m.id === d.modelId);
    if (!model)
      return [];
    const edit = edits[d.imei] ?? {};
    // ponytail: the partner units API has no "failed" (automatic assignment failed) or inactive state; every assigned unit reads as active
    const state: DeviceState = "active";
    return [
      {
        key: d.imei,
        imei: edit.imei ?? d.imei,
        manufacturer: edit.manufacturer ?? model.manufacturer,
        model: edit.model ?? model.model,
        tenant: job?.customer ?? "",
        state: edit.status ?? state,
        signal: null,
        minutesSinceSeen: null,
        assignedAt: d.updatedAt,
        firmwareVersion: edit.firmwareVersion ?? "",
        protocol: edit.protocol ?? "tcp",
      },
    ];
  });
}

/** "Just now", "12 min ago", "1 hours ago" (the design's wording). */
export function lastSeenLabel(minutes: number | null) {
  if (minutes === null)
    return "-";
  if (minutes < 1)
    return "Just now";
  if (minutes < 60)
    return `${minutes} min ago`;
  if (minutes < 1440)
    return `${Math.floor(minutes / 60)} hours ago`;
  return `${Math.floor(minutes / 1440)} days ago`;
}
