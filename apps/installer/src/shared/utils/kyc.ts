import type { KycStatus } from "@truckmoov/api/auth/device-partner";
import type { InstallerKycIdType } from "@truckmoov/api/auth/installer-kyc";

/**
 * The design app's "Submitted or Verified": the verification step is done. A rejected
 * verification is open again, so it can be corrected and submitted once more.
 */
export function isKycDone(status: KycStatus | undefined) {
  return status === "verifying" || status === "manual_review" || status === "verified";
}

/** The design's identification labels, by the API's ID type; the installer and the partner's contact pick from the same list. */
export const ID_TYPE_LABELS: Record<InstallerKycIdType, string> = {
  nin: "National Identification Number (NIN)",
  drivers_licence: "Driver's Licence",
  international_passport: "International Passport",
  voters_card: "Voter's Card",
};
