import type { OnboardingApplicationStatus } from "@truckmoov/api/auth";

/** Fleetflow's four review decisions. The live status maps onto them for display. */
export type Decision = "not_submitted" | "pending" | "approved" | "rejected" | "more_info";

/** A draft is still with the applicant; submitted and under_review wait on a reviewer. */
export function toDecision(status: OnboardingApplicationStatus): Decision {
  if (status === "approved")
    return "approved";
  if (status === "rejected")
    return "rejected";
  if (status === "changes_requested")
    return "more_info";
  if (status === "draft")
    return "not_submitted";
  return "pending";
}
