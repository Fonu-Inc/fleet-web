import type { OnboardingApplicationStatus } from "@truckmoov/api/auth";

/** Fleetflow's four review decisions. The live status maps onto them for display. */
export type Decision = "pending" | "approved" | "rejected" | "more_info";

/** draft / submitted / under_review are all still waiting on a reviewer. */
export function toDecision(status: OnboardingApplicationStatus): Decision {
  if (status === "approved")
    return "approved";
  if (status === "rejected")
    return "rejected";
  if (status === "changes_requested")
    return "more_info";
  return "pending";
}
