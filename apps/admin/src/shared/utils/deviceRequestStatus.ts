import type { SystemDeviceSetupStatus } from "@truckmoov/api/auth";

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

/** The design's three request buckets: pending_review, approved, or the raw status (rejected). */
export function getStatusBucket(status: SystemDeviceSetupStatus): string {
  return isPendingReview(status) ? "pending_review" : APPROVED_STATUSES.includes(status) ? "approved" : status;
}
