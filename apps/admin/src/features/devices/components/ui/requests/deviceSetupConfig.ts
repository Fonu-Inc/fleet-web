import type { SystemDeviceSetupStatus } from "@truckmoov/api/auth";

export const TRACKER_TYPE_LABELS: Record<string, string> = {
  hardwired: "Hardwired",
  obd: "OBD-II",
  obd2: "OBD-II",
  asset: "Battery / Portable",
};

export const KYC_STATUS_CONFIG: Record<string, {
  label: string; className: string;
}> = {
  verified: {
    label: "Verified",
    className: "bg-success/10 text-success border-success/30",
  },
  pending: {
    label: "Pending",
    className: "bg-warning/10 text-warning border-warning/30",
  },
  rejected: {
    label: "Rejected",
    className: "bg-destructive/10 text-destructive border-destructive/30",
  },
};

export const STATUS_CONFIG: Record<SystemDeviceSetupStatus, {
  label: string; className: string;
}> = {
  under_review: {
    label: "Pending Review", className: "bg-warning/10 text-warning border-warning/30",
  },
  awaiting_payment: {
    label: "Awaiting Payment", className: "bg-warning/10 text-warning border-warning/30",
  },
  ready_for_installation: {
    label: "Ready for Installation", className: "bg-success/10 text-success border-success/30",
  },
  installation_in_progress: {
    label: "Installation in Progress", className: "bg-info/10 text-info border-info/30",
  },
  completed: {
    label: "Completed", className: "bg-success/10 text-success border-success/30",
  },
  pending_review: {
    label: "Pending Review",
    className: "bg-warning/10 text-warning border-warning/30",
  },
  approved: {
    label: "Approved",
    className: "bg-success/10 text-success border-success/30",
  },
  in_progress: {
    label: "In Progress",
    className: "bg-info/10 text-info border-info/30",
  },
  provisioned: {
    label: "Provisioned",
    className: "bg-success/10 text-success border-success/30",
  },
  assigned: {
    label: "Assigned",
    className: "bg-success/10 text-success border-success/30",
  },
  rejected: {
    label: "Rejected",
    className: "bg-destructive/10 text-destructive border-destructive/30",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-muted text-muted-foreground border-border",
  },
};

export type StatusBucket = "pending_review" | "approved" | "rejected";

export const STATUS_OPTIONS: {
  value: StatusBucket; label: string;
}[] = [
  {
    value: "pending_review", label: "Pending Review",
  },
  {
    value: "approved", label: "Approved",
  },
  {
    value: "rejected", label: "Rejected",
  },
];

export const isPendingReview = (status: SystemDeviceSetupStatus | undefined) => status === "under_review" || status === "pending_review";

const APPROVED_STATUSES: SystemDeviceSetupStatus[] = [
  "awaiting_payment",
  "ready_for_installation",
  "installation_in_progress",
  "completed",
  "approved",
  "in_progress",
  "provisioned",
  "assigned",
];

export function getStatusBucket(status: SystemDeviceSetupStatus): string {
  return isPendingReview(status) ? "pending_review" : APPROVED_STATUSES.includes(status) ? "approved" : status;
}

/** The design app's queue badge: Pending Review, Approved or Rejected; anything else reads as its raw status. */
export function getQueueStatusConfig(status: SystemDeviceSetupStatus): {
  label: string; className: string;
} {
  const bucket = getStatusBucket(status);
  if (bucket === "pending_review")
    return STATUS_CONFIG.pending_review;
  if (bucket === "approved")
    return STATUS_CONFIG.approved;
  if (status === "rejected")
    return STATUS_CONFIG.rejected;
  return {
    label: status.replace(
      /_/g,
      " ",
    ),
    className: "bg-muted text-muted-foreground border-border",
  };
}

// ponytail: the design app filters on a request priority; device setup requests carry none, so every request is Normal.
export const PRIORITY_OPTIONS = [
  {
    value: "urgent", label: "Urgent",
  },
  {
    value: "high", label: "High",
  },
  {
    value: "normal", label: "Normal",
  },
  {
    value: "low", label: "Low",
  },
];
export const REQUEST_PRIORITY = "normal";

export function formatStatusLabel(status: string) {
  return status
    .split("_")
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
