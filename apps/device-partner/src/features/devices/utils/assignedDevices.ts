import type { DeviceEdit } from "@/shared/stores/partnerStore";
import type {
  DeviceModel, Installation, StockDevice,
} from "@/shared/utils/partnerDemoSeed";

export type DeviceState = "active" | "inactive" | "suspended";

export type AssignedDevice = {
  /** The IMEI the device was stocked under (key for edits). */
  key: string;
  imei: string;
  manufacturer: string;
  model: string;
  tenant: string;
  sim: string;
  state: DeviceState;
  signal: number;
  /** Minutes since the device last reported. */
  minutesSinceSeen: number;
  assignedAt: string;
  firmwareVersion: string;
  protocol: string;
};

export const DEVICE_STATE_LABEL: Record<DeviceState, string> = {
  active: "Active",
  inactive: "Inactive",
  suspended: "Suspended",
};

export const DEVICE_STATE_CLASS: Record<DeviceState, string> = {
  active: "bg-success/10 text-success",
  inactive: "bg-muted text-muted-foreground",
  suspended: "bg-destructive/10 text-destructive",
};

export const SIM_CARRIER = "MTN Nigeria";

/** A stable number from a string, so demo signal and last-seen values do not jump around. */
function hash(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++)
    h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/** The design's sample spread of states, applied in stock order. */
const SAMPLE_STATES: DeviceState[] = [
  "active",
  "active",
  "inactive",
  "active",
  "suspended",
  "inactive",
];

/**
 * ponytail: mock data from fleetflow parity port — wire to packages/api.
 * Devices reserved, assigned or installed on a customer's job, with demo telemetry.
 */
export function assignedDevices(
  stock: StockDevice[],
  models: DeviceModel[],
  installations: Installation[],
  edits: Record<string, DeviceEdit>,
): AssignedDevice[] {
  let sampleIndex = 0;
  return stock.flatMap((d) => {
    if (![
      "Reserved",
      "Assigned",
      "Installed",
    ].includes(d.status) || !d.jobId) {
      return [];
    }
    const job = installations.find(j => j.id === d.jobId);
    const model = models.find(m => m.id === d.modelId);
    if (!job || !model)
      return [];
    const h = hash(d.imei);
    const edit = edits[d.imei] ?? {};
    const state = d.sample ? SAMPLE_STATES[sampleIndex++ % SAMPLE_STATES.length] : "active";
    return [
      {
        key: d.imei,
        imei: edit.imei ?? d.imei,
        manufacturer: edit.manufacturer ?? model.manufacturer,
        model: edit.model ?? model.model,
        tenant: job.customer,
        sim: d.sim,
        state: edit.status ?? state,
        signal: 55 + (h % 45),
        minutesSinceSeen: (h % 180) + 2,
        assignedAt: d.updatedAt,
        firmwareVersion: edit.firmwareVersion ?? "",
        protocol: edit.protocol ?? "tcp",
      },
    ];
  });
}

/** "Just now", "12 min ago", "1 hours ago" (the design's wording). */
export function lastSeenLabel(minutes: number) {
  if (minutes < 1)
    return "Just now";
  if (minutes < 60)
    return `${minutes} min ago`;
  if (minutes < 1440)
    return `${Math.floor(minutes / 60)} hours ago`;
  return `${Math.floor(minutes / 1440)} days ago`;
}
