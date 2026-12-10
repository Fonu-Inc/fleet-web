import type {
  DevicePartnerStatus, KycStatus,
} from "@truckmoov/api/auth/device-partner";

export const PARTNER_STATUS_LABEL: Record<DevicePartnerStatus, string> = {
  invited: "Invited",
  active: "Active",
  suspended: "Suspended",
  terminated: "Terminated",
};

export const PARTNER_KYC_LABEL: Record<KycStatus, string> = {
  not_started: "Not Started",
  in_progress: "In Progress",
  verifying: "Verifying",
  manual_review: "Under Review",
  verified: "Verified",
  rejected: "Rejected",
};
