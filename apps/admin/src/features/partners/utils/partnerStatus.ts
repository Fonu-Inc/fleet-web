import type { DevicePartnerStatus } from "@truckmoov/api/auth/device-partner";

export const PARTNER_STATUS_LABEL: Record<DevicePartnerStatus, string> = {
  invited: "Invited",
  active: "Active",
  suspended: "Suspended",
};
