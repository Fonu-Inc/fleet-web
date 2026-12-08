import type { InstallerCapability } from "@truckmoov/api/auth";
import type { KycView } from "@truckmoov/api/auth/device-partner";
import type {
  InstallerKycIdType, InstallerKycInput,
} from "@truckmoov/api/auth/installer-kyc";
import type { VerificationDraft } from "@/shared/stores/onboardingStore";

/** The design app's working days, in week order. */
export const WORKING_DAYS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
];

/** The design app's bookable time slots. */
export const TIME_SLOTS = [
  "08:00 - 10:00",
  "10:00 - 12:00",
  "12:00 - 14:00",
  "14:00 - 16:00",
  "16:00 - 18:00",
];

/** The design's capability labels and the API's capability keys. */
const CAPABILITY_KEYS: Record<string, InstallerCapability> = {
  "Tracker installation & wiring": "tracker_installation_wiring",
  "SIM installation & activation": "sim_installation_activation",
  "Device configuration & provisioning": "device_configuration_provisioning",
  "Fuel sensor installation & calibration": "fuel_sensor_installation_calibration",
  "Camera & accessory installation": "camera_accessory_installation",
  "Diagnostics, repairs & troubleshooting": "diagnostics_repairs_troubleshooting",
  "Device replacement & de-installation": "device_replacement_deinstallation",
  "On-site customer training & handover": "onsite_customer_training_handover",
};
export const INSTALLER_CAPABILITIES = Object.keys(CAPABILITY_KEYS);

/** The design's identification labels and the API's `idType` values. */
const ID_TYPE_KEYS: Record<string, InstallerKycIdType> = {
  "National Identification Number (NIN)": "nin",
  "Driver's Licence": "drivers_licence",
  "International Passport": "international_passport",
  "Voter's Card": "voters_card",
};
export const ID_TYPES = Object.keys(ID_TYPE_KEYS);

const labelOf = (keys: Record<string, string>, value: unknown) => Object.keys(keys).find(label => keys[label] === value);
function slotKey(label: string) {
  return label.replace(
    /\s/g,
    "",
  );
}
const str = (v: unknown) => (typeof v === "string" ? v : "");
const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);

/** The form as the body of `PATCH /auth/installer/kyc`. First and last name, email and phone go to the profile instead. */
export function toKycInput(d: VerificationDraft): InstallerKycInput {
  return {
    state: d.state,
    city: d.city,
    lga: d.lga,
    serviceAreas: d.serviceAreas,
    capabilities: d.capabilities.map(c => CAPABILITY_KEYS[c]).filter(Boolean),
    workingDays: d.workingDays.map(day => day.toLowerCase()) as InstallerKycInput["workingDays"],
    timeSlots: d.timeSlots.map(slotKey) as InstallerKycInput["timeSlots"],
    idType: ID_TYPE_KEYS[d.idType],
    middleName: d.middleName.trim(),
    idNumber: d.idNumber.trim(),
  };
}

/** The saved KYC as the form's draft. Values the form does not offer (legacy capabilities) are dropped. */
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
    capabilities: list(f.capabilities).flatMap(c => labelOf(
      CAPABILITY_KEYS,
      c,
    ) ?? []),
    workingDays: WORKING_DAYS.filter(day => list(f.workingDays).includes(day.toLowerCase())),
    timeSlots: TIME_SLOTS.filter(slot => list(f.timeSlots).includes(slotKey(slot))),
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
  if (!d.capabilities.length)
    errors.capabilities = "Select at least one capability.";
  if (!d.workingDays.length)
    errors.workingDays = "Select at least one working day.";
  if (!d.timeSlots.length)
    errors.timeSlots = "Select at least one time slot.";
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
