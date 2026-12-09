import type {
  KycStatus, KycView,
} from "@truckmoov/api/auth/device-partner";

/** Who sent the KYC. Channel partners have no API yet, so no row carries that type today. */
export type KycSubmitterType = "Device Partner" | "Channel Partner" | "Installer";
export const SUBMITTER_TYPES: KycSubmitterType[] = [
  "Device Partner",
  "Channel Partner",
  "Installer",
];

/** One KYC on the review page: a device partner's or an installer's. */
export type KycSubmission = {
  /** `${type}:${id}`, the `?view=` value, as the design spells it. */
  key: string;
  id: string;
  type: KycSubmitterType;
  name: string;
  company: string | null;
  email: string;
  phone: string;
  status: KycStatus;
  /** Undefined until the submission's KYC has loaded. */
  kyc?: KycView;
};

/** Only these reach the page: the rest are unsubmitted or still being checked automatically. */
export const REVIEW_STATUSES: KycStatus[] = [
  "manual_review",
  "verified",
  "rejected",
];

export const KYC_STATUS_LABEL: Partial<Record<KycStatus, string>> = {
  manual_review: "Under Review",
  verified: "Approved",
  rejected: "Rejected",
};

export const kycStatusLabel = (status: KycStatus) => KYC_STATUS_LABEL[status] ?? "-";

export const submissionKey = (type: KycSubmitterType, id: string) => `${type}:${id}`;

export const DOCUMENT_LABEL: Record<string, string> = {
  certificate_of_incorporation: "Certificate of Incorporation",
  proof_of_address: "Proof of Business Address",
  contact_id: "Contact Person's ID",
  tin_certificate: "Tax Identification Certificate (Optional)",
  // The design says "(Optional)", but the installer KYC requires it.
  id_copy: "Identification Document",
};

export const PARTNER_DOCUMENTS = [
  "certificate_of_incorporation",
  "proof_of_address",
  "contact_id",
  "tin_certificate",
];
export const INSTALLER_DOCUMENTS = ["id_copy"];

export const ID_TYPE_LABEL: Record<string, string> = {
  nin: "National Identification Number (NIN)",
  drivers_licence: "Driver's Licence",
  international_passport: "International Passport",
  voters_card: "Voter's Card",
};

export const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : "-");
export const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);

/** "mon" → "Mon". */
export const dayLabel = (day: string) => day.charAt(0).toUpperCase() + day.slice(1);
/** "08:00-10:00" → "08:00 - 10:00". */
export function slotLabel(slot: string) {
  return slot.replace(
    "-",
    " - ",
  );
}
