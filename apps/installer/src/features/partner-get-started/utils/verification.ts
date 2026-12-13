import type { VerificationDraft } from "@/shared/stores/partnerOnboardingStore";

export { isKycDone } from "@/shared/utils/kyc";

export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

/** The verification documents, in the design app's order. */
export const VERIFICATION_DOCUMENTS = [
  {
    key: "cac", label: "Certificate of Incorporation", name: "certificate of incorporation", description: "Your CAC certificate. Its company name and RC number must match the details above.", required: true,
  },
  {
    key: "address", label: "Proof of Business Address", name: "proof of business address", description: "A recent utility bill or tenancy agreement in the company's name, showing the address above.", required: true,
  },
  {
    key: "contactId", label: "Contact Person's ID", name: "contact person's ID", description: "A copy of the ID selected above. Its name and number must match the contact person's details.", required: true,
  },
  {
    key: "tin", label: "Tax Identification Certificate", name: "TIN certificate", description: "Your company's TIN certificate, if available. Its TIN and company name must match the details above.", required: false,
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
  if (!d.contactFirstName.trim())
    errors.contactFirstName = "Enter the contact person's first name.";
  if (/\d/.test(d.contactMiddleName))
    errors.contactMiddleName = "A middle name has no digits.";
  if (!d.contactLastName.trim())
    errors.contactLastName = "Enter the contact person's surname.";
  if (!d.contactIdType)
    errors.contactIdType = "Select the contact person's form of identification.";
  if (!/^[A-Z0-9]{6,20}$/.test(d.contactIdNumber.replace(
    /\s+/g,
    "",
  ).toUpperCase())) {
    errors.contactIdNumber = "Enter the ID number, 6 to 20 letters or digits.";
  }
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
  // The certificate is checked against the TIN, so uploading one makes the TIN required.
  if (d.documents.tin && !d.taxId.trim())
    errors.taxId = "Enter the TIN shown on the certificate.";
  for (const doc of VERIFICATION_DOCUMENTS) {
    if (doc.required && !d.documents[doc.key])
      errors[`doc_${doc.key}`] = `Upload the ${doc.name}.`;
  }
  return errors;
}

/** "5 of 14 required items completed": eleven fields, the TIN once its certificate is in, and the required documents. */
export function verificationProgress(d: VerificationDraft) {
  const total = 11 + (d.documents.tin ? 1 : 0) + VERIFICATION_DOCUMENTS.filter(doc => doc.required).length;
  const completed = total - Object.keys(validateVerification(d)).length;
  return {
    completed,
    total,
    percent: Math.round(completed / total * 100),
  };
}
