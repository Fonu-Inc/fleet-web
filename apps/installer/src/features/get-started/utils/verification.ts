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

export const INSTALLER_CAPABILITIES = [
  "Tracker installation & wiring",
  "SIM installation & activation",
  "Device configuration & provisioning",
  "Fuel sensor installation & calibration",
  "Camera & accessory installation",
  "Diagnostics, repairs & troubleshooting",
  "Device replacement & de-installation",
  "On-site customer training & handover",
];

export const ID_TYPES = [
  "National Identification Number (NIN)",
  "Driver's Licence",
  "International Passport",
  "Voter's Card",
];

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
  if (!d.idNumber.trim())
    errors.idNumber = "Enter the identification number.";
  if (!d.idDocument)
    errors.idDocument = "Upload a copy of the identification.";
  return errors;
}
