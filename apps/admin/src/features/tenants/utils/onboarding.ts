import type {
  OnboardingApplicantType,
  OnboardingApplicationStatus,
  SystemOnboardingDocument,
  SystemOnboardingInformationSection,
  SystemOnboardingStage,
} from "@truckmoov/api/auth";
import type { Decision } from "@/shared/utils/applicationDecision";

export const ONBOARDING_STAGE_LABELS: Record<SystemOnboardingStage, string> = {
  application: "Application",
  provisioning: "Provisioning",
  payment: "Payment",
  installation_scheduling: "Installation Scheduling",
  installation: "Installation",
  connectivity_verification: "Connectivity Verification",
  fleet_ready: "Fleet Ready",
};

export const DOCUMENT_TYPE_LABELS: Record<SystemOnboardingDocument["documentType"], string> = {
  customer_request_letter: "Customer Request Letter",
  cac_document: "CAC Document",
  tax_certificate_or_tin: "Tax Certificate or TIN",
  signature_card: "Signature Card",
  utility_bill: "Utility Bill",
  identification_card: "Identification Card",
  proof_of_ownership: "Proof of Ownership",
  roadworthiness_certificate: "Roadworthiness Certificate",
  vehicle_license: "Vehicle Licence",
  signed_indemnity_form: "Signed Indemnity Form",
};

export const DOCUMENT_STATUS_COLORS: Record<SystemOnboardingDocument["status"], string> = {
  pending: "bg-muted text-muted-foreground border-border",
  approved: "bg-success/10 text-success border-success/30",
  rejected: "bg-destructive/10 text-destructive border-destructive/30",
};

/** Approve / reject / request changes (and document review) are only open while in review. */
export function canDecide(status: OnboardingApplicationStatus) {
  return status === "submitted" || status === "under_review";
}

export function errorMessage(error: unknown, fallback: string) {
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === "string" && message ? message : fallback;
}

// ─── Fleetflow decision vocabulary (applicationReviewStore) ──────────────────

export type { Decision } from "@/shared/utils/applicationDecision";
export { toDecision } from "@/shared/utils/applicationDecision";

export const DECISIONS: Decision[] = [
  "not_submitted",
  "pending",
  "approved",
  "more_info",
  "rejected",
];

export function decisionLabel(d: Decision) {
  return d === "approved"
    ? "Approved"
    : d === "rejected"
      ? "Rejected"
      : d === "more_info"
        ? "More information needed"
        : d === "not_submitted"
          ? "Not submitted"
          : "Pending review";
}

export type SectionKey = "business" | "fleet" | "documents";

export const SECTION_LABEL: Record<SectionKey, string> = {
  business: "Business details",
  fleet: "Fleet requirements",
  documents: "Submitted documents",
};

/** The API's name for each section; it puts the label in front of the reason itself. */
export const SECTION_API: Record<SectionKey, SystemOnboardingInformationSection> = {
  business: "business_details",
  fleet: "fleet_requirements",
  documents: "submitted_documents",
};

/** Fleetflow's raw organisation type ("Enterprise" / "Owner Operator"). */
export function organizationTypeOf(applicantType: OnboardingApplicantType) {
  return applicantType === "owner_operator" ? "Owner Operator" : "Enterprise";
}

/**
 * Returning customers submit only the Customer Request Letter through the returning flow
 * (fleetflow's isReturningApplication, applied to the documents we have).
 */
export function isReturningApplication(documents: { documentType: string }[] | undefined): boolean {
  if (!documents)
    return false;
  return documents.length > 0 && documents.every(d => d.documentType === "customer_request_letter");
}

export function prettyDocumentType(t: string) {
  return (DOCUMENT_TYPE_LABELS as Record<string, string>)[t]
    || t.replace(
      /_/g,
      " ",
    ).replace(
      /\b\w/g,
      c => c.toUpperCase(),
    );
}

export function prettyFileSize(bytes: number | null) {
  return bytes ? `${(bytes / 1024).toFixed(0)} KB` : "-";
}
