import type { VerificationStatus } from "@/features/jobs/hooks/useJobVerification";

export type SetupState = "Not Started" | "Awaiting Report" | "Confirmed" | "Problem";

/** The design's setup states, from the device verification status. */
export const SETUP_STATE: Record<VerificationStatus, SetupState> = {
  not_started: "Not Started",
  waiting: "Awaiting Report",
  verified: "Confirmed",
  failed: "Problem",
};
