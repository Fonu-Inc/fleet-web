import type { KycStatus } from "@truckmoov/api/auth/device-partner";

/**
 * The design app's "Submitted or Verified": the verification step is done. A rejected
 * verification is open again, so it can be corrected and submitted once more.
 */
export function isKycDone(status: KycStatus | undefined) {
  return status === "verifying" || status === "manual_review" || status === "verified";
}
