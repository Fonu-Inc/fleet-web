import type {
  Paged, PartnerDevice, PartnerDevicesQuery, PartnerDeviceStatus,
} from "@truckmoov/api/auth/device-partner";
import { partnerRequests } from "@truckmoov/api/auth/device-partner";
import {
  formatRelative, formatWithPattern,
} from "@truckmoov/app-core/utils/time-utils";

export type DeviceState = PartnerDeviceStatus;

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

/** "Ikeja Haulage · Owner-Operator". */
export function tenantTypeOf(device: PartnerDevice) {
  const type = device.tenant?.type;
  if (type === "owner_operator")
    return "Owner-Operator";
  return type === "enterprise" ? "Enterprise" : "Not recorded";
}

/** "08031234567 · MTN", or "-" without a bound SIM. */
export function simLabel(device: PartnerDevice) {
  if (!device.sim)
    return "-";
  return [
    device.sim.msisdn ?? device.sim.iccid,
    device.sim.carrier,
  ].filter(Boolean).join(" · ");
}

export const lastSeenLabel = (device: PartnerDevice) => (device.lastSeenAt ? formatRelative(device.lastSeenAt) : "-");

export function assignedAtLabel(device: PartnerDevice) {
  return formatWithPattern(
    device.assignedAt,
    "M/d/yyyy, h:mm:ss a",
    "-",
  );
}

export const percentLabel = (value: number | null) => (value === null ? "-" : `${value}%`);

/** Every page of a paged partner list, for exports. */
export async function allPages<T>(load: (page: number) => Promise<Paged<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const found = await load(page);
    rows.push(...found.items);
    if (rows.length >= found.total || !found.items.length)
      return rows;
  }
}

export function allDevices(q: PartnerDevicesQuery) {
  return allPages(page => partnerRequests.devices({
    ...q, page, limit: 100,
  }));
}
