import type { KycStatus } from "@truckmoov/api/auth/device-partner";
import type { VerificationDraft } from "@/shared/stores/partnerOnboardingStore";

/**
 * The design app's "Submitted or Verified": the verification step is done. A rejected
 * verification is open again, so the partner can correct it and submit it once more.
 */
export function isKycDone(status: KycStatus | undefined) {
  return status === "verifying" || status === "manual_review" || status === "verified";
}

export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

/** The verification documents, in the design app's order. */
export const VERIFICATION_DOCUMENTS = [
  {
    key: "cac", label: "Certificate of Incorporation", description: "Your company's CAC registration certificate.", required: true,
  },
  {
    key: "address", label: "Proof of Business Address", description: "A recent utility bill or tenancy agreement for the company address.", required: true,
  },
  {
    key: "contactId", label: "Contact Person's ID", description: "A valid government-issued ID for the contact person.", required: true,
  },
  {
    key: "tin", label: "Tax Identification Certificate", description: "Your company's TIN certificate, if available.", required: false,
  },
] as const;

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];

/** Field errors keyed by field, or `doc_<key>` for a missing document. Empty when complete. */
export function validateVerification(d: VerificationDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!d.company.trim())
    errors.company = "Enter the company name.";
  if (!d.contact.trim())
    errors.contact = "Enter the contact person's name.";
  if (!/^\S[^\s@]*@\S[^\s.]*\.\S+$/.test(d.email.trim()))
    errors.email = "Enter a valid email address.";
  if (d.phone.replace(
    /\D/g,
    "",
  ).length < 10) {
    errors.phone = "Enter a valid phone number.";
  }
  if (!d.address.trim())
    errors.address = "Enter the company address.";
  if (!d.state)
    errors.state = "Select a state.";
  if (!d.city)
    errors.city = "Select a city.";
  if (!d.registrationNumber.trim())
    errors.registrationNumber = "Enter the company registration number.";
  for (const doc of VERIFICATION_DOCUMENTS) {
    if (doc.required && !d.documents[doc.key])
      errors[`doc_${doc.key}`] = `Upload the ${doc.label.toLowerCase()}.`;
  }
  return errors;
}

/** "5 of 11 required items completed": eight fields plus the required documents. */
export function verificationProgress(d: VerificationDraft) {
  const total = 8 + VERIFICATION_DOCUMENTS.filter(doc => doc.required).length;
  const completed = total - Object.keys(validateVerification(d)).length;
  return {
    completed,
    total,
    percent: Math.round(completed / total * 100),
  };
}
