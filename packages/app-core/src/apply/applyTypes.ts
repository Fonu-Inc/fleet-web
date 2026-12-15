/**
 * Types + reference data for the "Apply for Account Creation" flow, shared by the main app's
 * /apply and the landing page's get-started wizard so the two can't drift.
 */

import type {
  OnboardingApplicantType,
  OnboardingApplication,
  OnboardingApplicationVehicle,
  OnboardingFulfilment,
  OnboardingUploadableDocumentType,
  OnboardingVehiclePurchaseType,
  OnboardingVehicleType,
} from "@truckmoov/api/auth";

/** The choice the applicant makes on the first screen. */
export type ApplicantCustomerType = OnboardingApplicantType;

export type RequiredDocument = {
  type: OnboardingUploadableDocumentType;
  label: string;
  requirement?: string;
  /** The server refuses anything but a PDF for this one; every other document also takes JPG or PNG. */
  pdfOnly?: boolean;
};

/** The accepted formats and size for a document, shown under its title. */
export function documentFormatHint(document: RequiredDocument) {
  return document.pdfOnly ? "PDF only, 10 MB or smaller." : "PDF, JPG or PNG, 10 MB or smaller.";
}

/** A pickup point's name; the demo rows already carry "(demo)" in the name. */
export function pickupLocationLabel(location: {
  name: string;
  isDemo: boolean;
}) {
  return location.isDemo && !/\(demo\)\s*$/i.test(location.name) ? `${location.name} (demo)` : location.name;
}

/**
 * What to tell the applicant when a verification code isn't accepted. The "incorrect or
 * expired" answer is replaced with advice; other messages the server sent on purpose
 * ("too many attempts", a 4xx) stay as sent; a network failure or a 5xx is not a verdict on the code.
 */
export function verificationCodeError(
  channel: "email" | "phone",
  error: {
    message?: string;
    statusCode?: number;
  },
  expiresInSeconds?: number,
) {
  const {
    message, statusCode = 0,
  } = error;
  if (!message || !/incorrect or has expired/i.test(message)) {
    return message && statusCode >= 400 && statusCode < 500
      ? message
      : "We couldn't check the code. Try again.";
  }
  const noun = channel === "email" ? "email" : "phone";
  const minutes = expiresInSeconds ? Math.max(1, Math.round(expiresInSeconds / 60)) : 0;
  const lifetime = minutes ? `${minutes} ${minutes === 1 ? "minute" : "minutes"}` : "a few minutes";
  return `That ${noun} code is incorrect or has expired. Check you used the newest code we sent to your ${noun === "email" ? "email address" : "phone number"} (a new code replaces the old one). Codes expire after ${lifetime}. Use "Resend code" to get a new one.`;
}

/** Documents required from Enterprise customers, as the design lists them. */
export const ENTERPRISE_DOCUMENTS: RequiredDocument[] = [
  {
    type: "customer_request_letter",
    label: "Customer Request Letter",
    requirement: "Must bear the full business name and be signed. Upload it as a non-editable PDF.",
    pdfOnly: true,
  },
  {
    type: "cac_document",
    label: "CAC Document",
    requirement: "Must reflect the business name shown on the company letterhead.",
  },
  {
    type: "tax_certificate_or_tin",
    label: "Tax Certificate or TIN Certificate",
    requirement: "Valid business tax documentation.",
  },
  {
    type: "signature_card",
    label: "Signature Card",
    requirement: "A signed copy is required.",
  },
  {
    type: "utility_bill",
    label: "Utility Bill",
    requirement: "A recent utility bill showing the registered business address.",
  },
  {
    type: "identification_card",
    label: "Identification Card",
    requirement: "A National Identity card or NIN slip, Driver's Licence, International Passport or Permanent Voter's Card. The name on it must match your application word for word.",
  },
];

/**
 * Documents required from Owner-Operator customers, as the design lists them. Vehicle
 * licences are attached per vehicle in Add Vehicle, not here.
 */
export const OWNER_OPERATOR_DOCUMENTS: RequiredDocument[] = [
  ENTERPRISE_DOCUMENTS[0],
  ENTERPRISE_DOCUMENTS[5],
];

export function documentsForCustomerType(type: ApplicantCustomerType): RequiredDocument[] {
  return type === "enterprise" ? ENTERPRISE_DOCUMENTS : OWNER_OPERATOR_DOCUMENTS;
}

/**
 * A returning customer already has a relationship or account with MTN, so the design asks
 * them for the Customer Request Letter only — whatever their customer type. The flag is
 * saved on the application (`returningCustomer`), so the server asks for the same.
 */
export const RETURNING_DOCUMENTS: RequiredDocument[] = [ENTERPRISE_DOCUMENTS[0]];

export function documentsForApplicant(type: ApplicantCustomerType, returning: boolean): RequiredDocument[] {
  return returning ? RETURNING_DOCUMENTS : documentsForCustomerType(type);
}

/**
 * Enterprise customers onboard on EBOD, not here. Picking Enterprise on the customer-type step
 * opens this notice instead of selecting it, and a saved enterprise draft goes back to the picker.
 */
export const ENTERPRISE_EBOD_NOTICE = {
  title: "Enterprise onboarding is on EBOD",
  description: "Enterprise customers are to onboard on the EBOD platform. Please complete your onboarding there. To continue here, choose Owner Operator / Individual Customer instead.",
} as const;

/** `?returning=1` — the "Returning Customers" entry: an existing MTN customer. */
export function isReturningSearch(search: string) {
  return new URLSearchParams(search).get("returning") === "1";
}

/**
 * The plan choice and indemnity confirmation on the details step.
 *
 * `licensePlan` holds the server plan code (e.g. `m2m_standard`) once picked; it is
 * sent as `m2mPlanCode` with the details. Whether the form is signed comes from the
 * server (`signed_indemnity_form` in the application's documents) — this only keeps
 * the name typed on the pad and the "I have reviewed it" tick.
 */
export type LicenceAndIndemnity = {
  licensePlan: string;
  /** Monthly or annual billing for the subscription, sent as `billingCycle` with the details. */
  billingCycle: "monthly" | "annual";
  indemnitySignatureName: string;
  indemnityAccepted: boolean;
};

export const EMPTY_LICENCE_AND_INDEMNITY: LicenceAndIndemnity = {
  licensePlan: "",
  billingCycle: "monthly",
  indemnitySignatureName: "",
  indemnityAccepted: false,
};

/** The only IoT carrier FleetPro provisions today. */
export const DEFAULT_SIM_CARRIER = "MTN Nigeria";

/** Every vehicle type the server reads; car and tricycle only label vehicles added before. */
export const VEHICLE_TYPE_LABELS: Record<OnboardingVehicleType, string> = {
  truck: "Truck",
  van: "Van",
  trailer: "Trailer",
  pickup: "Pickup",
  sedan: "Sedan",
  suv: "SUV",
  hatchback: "Hatchback",
  bus: "Bus",
  motorcycle: "Motorcycle",
  car: "Car",
  tricycle: "Tricycle",
};

/** What a type select offers, in this order. */
export const VEHICLE_TYPE_OPTIONS = [
  "truck",
  "van",
  "trailer",
  "pickup",
  "sedan",
  "suv",
  "hatchback",
  "bus",
  "motorcycle",
] as const satisfies readonly OnboardingVehicleType[];

/** Types that carry goods, so a load capacity means something. */
export const GOODS_VEHICLE_TYPES: readonly string[] = [
  "truck",
  "van",
  "trailer",
  "pickup",
];

const VIN_YEAR_LETTERS = "ABCDEFGHJKLMNPRSTVWXY";

/**
 * The model year a 17-character VIN encodes in its 10th character. Each code repeats every
 * 30 years; a letter in the 7th character marks the newer cycle (2010 on).
 */
export function yearFromVin(vin: string, now = new Date()): number | null {
  const value = vin.trim().toUpperCase();
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(value))
    return null;
  const code = value[9];
  const letter = VIN_YEAR_LETTERS.indexOf(code);
  const older = letter >= 0 ? 1980 + letter : /[1-9]/.test(code) ? 2000 + Number(code) : null;
  if (older === null)
    return null;
  const newer = older + 30;
  return /[A-Z]/.test(value[6]) && newer <= now.getFullYear() + 1 ? newer : older;
}

/** In the design's order and wording. Its "Rental" option has no API value. */
export const PURCHASE_TYPE_LABELS: Record<OnboardingVehiclePurchaseType, string> = {
  outright: "Owned",
  lease: "Lease",
  financed: "Finance / Loan",
  hire_purchase: "Hire Purchase",
  other: "Other",
};

/**
 * The design's Use Case choices for a device request. The API takes free text, so the
 * chosen label is what gets saved.
 */
export const DEVICE_USE_CASES = [
  "Vehicle tracking",
  "Fleet telematics",
  "Asset tracking",
  "Fuel monitoring",
  "Other",
];

/** The use-case options, plus an older free-text value so an existing request still shows it. */
export function deviceUseCaseOptions(current?: string) {
  return current && !DEVICE_USE_CASES.includes(current)
    ? [
        current,
        ...DEVICE_USE_CASES,
      ]
    : DEVICE_USE_CASES;
}

export function vehicleSummary(vehicle: OnboardingApplicationVehicle) {
  return [
    vehicle.make,
    vehicle.model,
    VEHICLE_TYPE_LABELS[vehicle.vehicleType] ?? vehicle.vehicleType,
  ].filter(Boolean).join(" · ");
}

export const SIM_CARRIERS = [DEFAULT_SIM_CARRIER];

export const TIME_SLOTS = [
  {
    value: "morning",
    label: "Morning (8:00 – 12:00)",
  },
  {
    value: "afternoon",
    label: "Afternoon (12:00 – 16:00)",
  },
] as const;

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

export function uid() {
  return Math.random().toString(36).slice(
    2,
    10,
  );
}

export type ApplyStep = {
  id: number;
  label: string;
};

/**
 * Five visible steps. Email and phone verification are formalities that happen
 * between Customer Details and Fleet Requirements — they are never shown as
 * steps of their own, matching the design app.
 */
export const APPLY_STEPS: ApplyStep[] = [
  {
    id: 1,
    label: "Customer Details",
  },
  {
    id: 4,
    label: "Fleet Requirements",
  },
  {
    id: 5,
    label: "Required Documents",
  },
  {
    id: 6,
    label: "Payment",
  },
  {
    id: 7,
    label: "Installation Scheduling",
  },
];

/**
 * Internal step number -> visible step number (1..5). Review (8) sits between Required
 * Documents and Payment: 3.5 marks steps 1–3 done with none active, as the design does.
 */
export function displayStep(step: number) {
  if (step <= 3)
    return 1;
  if (step === 4)
    return 2;
  if (step === 5)
    return 3;
  if (step === 8)
    return 3.5;
  if (step === 6)
    return 4;
  return 5;
}

/** Owner Operator / Individual accounts are limited to this many vehicles. */
export const OWNER_OPERATOR_VEHICLE_LIMIT = 10;

export const OWNER_OPERATOR_VEHICLE_LIMIT_MESSAGE
  = "Owner Operator / Individual accounts can have a maximum of 10 vehicles. Change your customer type to Enterprise Customer to add more than 10 vehicles.";

/** How requested devices reach the applicant (Fleet Requirements → Device Fulfilment). */
export type DeviceFulfilment = {
  method: "pickup" | "delivery";
  state: string;
  area: string;
  store: string;
  deliveryStreet: string;
  deliveryCity: string;
  deliveryState: string;
};

export const EMPTY_DEVICE_FULFILMENT: DeviceFulfilment = {
  method: "pickup",
  state: "",
  area: "",
  store: "",
  deliveryStreet: "",
  deliveryCity: "",
  deliveryState: "",
};

/** Onboarding fulfilment is pickup-only for both customer types: a chosen pickup point. */
export function fulfilmentComplete(value: DeviceFulfilment) {
  return Boolean(value.store);
}

/** The fulfilment as the API takes it. `store` holds the pickup location id. */
export function fulfilmentToPayload(value: DeviceFulfilment): OnboardingFulfilment {
  return {
    method: "pickup",
    pickupLocationId: value.store,
  };
}

/** Every document type the server can return, for the status screen. */
export const DOCUMENT_LABELS: Record<string, string> = {
  customer_request_letter: "Customer Request Letter",
  cac_document: "CAC Document",
  tax_certificate_or_tin: "Tax Certificate or TIN",
  signature_card: "Signature Card",
  utility_bill: "Utility Bill",
  identification_card: "Identification Card",
  proof_of_ownership: "Proof of Ownership",
  vehicle_license: "Vehicle Licence",
  roadworthiness_certificate: "Roadworthiness Certificate",
  signed_indemnity_form: "Signed Indemnity Form",
};

export function isIndemnitySigned(application?: OnboardingApplication) {
  return Boolean(application?.documents.some(document => document.documentType === "signed_indemnity_form"));
}

export function requestedDeviceTotal(application?: OnboardingApplication) {
  return (application?.deviceRequests ?? []).reduce(
    (total, request) => total + request.quantity,
    0,
  );
}

/** Every document the applicant owes (`documentsForApplicant`) is on file. */
export function documentsComplete(application: OnboardingApplication | undefined, returning: boolean) {
  if (!application)
    return false;
  return documentsForApplicant(
    application.applicantType,
    returning,
  ).every(required => application.documents.some(document => document.documentType === required.type));
}
