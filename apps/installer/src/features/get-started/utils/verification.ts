import type { KycView } from "@truckmoov/api/auth/device-partner";
import type {
  InstallerKycIdType, InstallerKycInput,
} from "@truckmoov/api/auth/installer-kyc";
import type { VerificationDraft } from "@/shared/stores/onboardingStore";
import { ID_TYPE_LABELS } from "@/shared/utils/kyc";

/** The design's identification labels and the API's `idType` values. */
const ID_TYPE_KEYS = Object.fromEntries(Object.entries(ID_TYPE_LABELS).map(([
  key,
  label,
]) => [
  label,
  key as InstallerKycIdType,
]));
export const ID_TYPES = Object.keys(ID_TYPE_KEYS);

const labelOf = (keys: Record<string, string>, value: unknown) => Object.keys(keys).find(label => keys[label] === value);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);

/** The form as the body of `PATCH /auth/installer/kyc`. First and last name, email and phone go to the profile instead. */
export function toKycInput(d: VerificationDraft): InstallerKycInput {
  return {
    state: d.state,
    city: d.city,
    lga: d.lga,
    serviceAreas: d.serviceAreas,
    idType: ID_TYPE_KEYS[d.idType],
    middleName: d.middleName.trim(),
    idNumber: d.idNumber.trim(),
  };
}

/**
 * The saved KYC as the form's draft. Installer KYC no longer collects capabilities or a working
 * schedule (change log #23): capabilities come from the Device Partner, and so do the working days and hours.
 */
export function draftFromKyc(kyc: KycView): VerificationDraft {
  const f = kyc.fields;
  const doc = kyc.documents.id_copy;
  return {
    firstName: str(f.firstName),
    middleName: str(f.middleName),
    lastName: str(f.lastName),
    email: str(f.email),
    phone: str(f.phoneNumber),
    state: str(f.state),
    city: str(f.city),
    lga: str(f.lga),
    serviceAreas: list(f.serviceAreas),
    idType: labelOf(
      ID_TYPE_KEYS,
      f.idType,
    ) ?? "",
    idNumber: str(f.idNumber),
    idDocument: doc ? {
      name: doc.fileName, size: doc.size, uploadedAt: doc.uploadedAt,
    } : null,
  };
}

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];

/** Field errors keyed by field, empty when the form is complete. Messages are the design's. */
export function validateVerification(d: VerificationDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!d.firstName.trim())
    errors.firstName = "Enter your first name.";
  if (/\d/.test(d.middleName))
    errors.middleName = "The middle name cannot contain numbers.";
  if (!d.lastName.trim())
    errors.lastName = "Enter your last name.";
  if (!/^\S[^\s@]*@\S[^\s.]*\.\S+$/.test(d.email.trim()))
    errors.email = "Enter a valid email address.";
  if (d.phone.replace(
    /\D/g,
    "",
  ).length < 10) {
    errors.phone = "Enter a valid phone number.";
  }
  if (!d.state)
    errors.state = "Select a state.";
  if (!d.city)
    errors.city = "Select a city.";
  if (!d.lga)
    errors.lga = "Select a local government area.";
  if (!d.serviceAreas.length)
    errors.serviceAreas = "Select at least one service area.";
  if (!d.idType)
    errors.idType = "Select a form of identification.";
  if (!d.idNumber.trim()) {
    errors.idNumber = "Enter the identification number.";
  }
  else if (!/^[A-Z0-9]{6,20}$/i.test(d.idNumber.replace(
    /\s/g,
    "",
  ))) {
    errors.idNumber = "The identification number must be 6 to 20 letters or digits.";
  }
  if (!d.idDocument)
    errors.idDocument = "Upload a copy of the identification.";
  return errors;
}
