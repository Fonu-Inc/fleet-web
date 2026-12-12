import type {
  AdminKycSubmission, KycCheck, KycDecidedBy, KycStatus, KycSubjectType, OwnerOperatorIdCheck,
} from "@truckmoov/api/auth/device-partner";

/** Who sent the KYC. Channel partners have no API yet, so no row carries that type today. */
export type KycSubmitterType = "Device Partner" | "Channel Partner" | "Installer" | "Owner Operator" | "Enterprise";
export const SUBMITTER_TYPES: KycSubmitterType[] = [
  "Device Partner",
  "Channel Partner",
  "Installer",
  "Owner Operator",
  "Enterprise",
];

/** One KYC on the review page: a device partner's, an installer's, or an owner operator's ID card checks. */
export type KycSubmission = {
  /** `${type}:${id}`, the `?view=` value, as the design spells it. */
  key: string;
  id: string;
  type: KycSubmitterType;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  status: KycStatus;
  /** Rejected by the automated registry checks. */
  failed: boolean;
  submittedAt: string | null;
  decidedAt: string | null;
  decidedBy: KycDecidedBy;
  decisionReason: string | null;
  checks: KycCheck[];
  /** Applicants: why their ID card or vehicle licence upload failed the onboarding checks. */
  ownerOperator: OwnerOperatorIdCheck | null;
};

export const SUBJECT_TYPE: Record<KycSubjectType, KycSubmitterType> = {
  partner: "Device Partner",
  installer: "Installer",
  owner_operator: "Owner Operator",
  enterprise: "Enterprise",
};

export const KYC_STATUS_LABEL: Partial<Record<KycStatus, string>> = {
  verifying: "Verifying",
  manual_review: "Under Review",
  verified: "Approved",
  rejected: "Rejected",
};

export const kycStatusLabel = (status: KycStatus, failed = false) => (failed ? "Failed" : KYC_STATUS_LABEL[status] ?? "-");

export const submissionKey = (type: KycSubmitterType, id: string) => `${type}:${id}`;

/** An applicant row is known by its upload checks too, so it never falls into the partner dialog. */
function submitterType(item: AdminKycSubmission): KycSubmitterType {
  if (item.subjectType === "enterprise" || item.ownerOperator?.applicantType === "enterprise")
    return "Enterprise";
  if (item.subjectType === "owner_operator" || item.ownerOperator)
    return "Owner Operator";
  return SUBJECT_TYPE[item.subjectType] ?? "Device Partner";
}

/** The `?view=` key of an applicant's KYC Review row, for links from the application page. */
export function applicantKycKey(applicantType: "owner_operator" | "enterprise", applicationId: string) {
  return submissionKey(
    applicantType === "enterprise" ? "Enterprise" : "Owner Operator",
    applicationId,
  );
}

/** ID card attempts plus every vehicle licence attempt. */
export function applicantAttemptCount(check: OwnerOperatorIdCheck) {
  return check.attemptCount + (check.vehicles ?? []).reduce(
    (sum, vehicle) => sum + vehicle.attemptCount,
    0,
  );
}

export function toSubmission(item: AdminKycSubmission): KycSubmission {
  const type = submitterType(item);
  return {
    key: submissionKey(
      type,
      item.subjectId,
    ),
    id: item.subjectId,
    type,
    name: item.name || "-",
    company: item.partner?.companyName ?? item.ownerOperator?.applicationReference ?? null,
    email: item.email,
    phone: item.phone,
    status: item.status,
    failed: item.failed,
    submittedAt: item.submittedAt,
    decidedAt: item.decidedAt,
    decidedBy: item.decidedBy,
    decisionReason: item.decisionReason,
    checks: item.checks,
    ownerOperator: item.ownerOperator ?? null,
  };
}

export function decidedByLabel(decidedBy: KycDecidedBy) {
  if (!decidedBy)
    return "-";
  return decidedBy.kind === "system" ? "System" : decidedBy.email;
}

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
  nin: "National Identity (NIN)",
  drivers_licence: "Driver's Licence",
  international_passport: "International Passport",
  passport: "International Passport",
  voters_card: "Permanent Voter's Card",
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
