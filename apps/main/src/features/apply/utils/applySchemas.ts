/**
 * Validation for the apply flow.
 *
 * The organization/verification schemas mirror the server's own contract so the
 * applicant sees obvious mistakes without a round trip. The server stays
 * authoritative — a 400 carrying `{ field, message }` is still bound onto the
 * matching input via `setError`.
 *
 * Ported from apps/landing-page's get-started flow, which already tracks this
 * contract. Keep the two in step.
 */

import type {
  OnboardingApplication,
  OnboardingApplicationDetails,
  OnboardingApplicationVehicle,
  OnboardingBillingCycle,
  OnboardingVehicleInput,
} from "@truckmoov/api/auth";
import type { ApplicantCustomerType } from "@truckmoov/app-core/apply/applyTypes";
import type { AddressVerification } from "@/features/apply/utils/addressVerification";

import { CITIES_BY_STATE } from "@truckmoov/api/auth";
import { MAX_DOCUMENT_BYTES } from "@truckmoov/app-core/apply/applyTypes";

import * as z from "zod";

import {
  ADDRESS_NOT_SELECTED,
  isAddressVerified,
  MAX_ADDRESS_LENGTH,
  savedAddressVerification,
} from "@/features/apply/utils/addressVerification";

export const IDENTIFICATION_TYPES = [
  {
    value: "nin", label: "National Identification Number (NIN)",
  },
  {
    value: "drivers_licence", label: "Driver's licence",
  },
  {
    value: "passport", label: "International passport",
  },
  {
    value: "voters_card", label: "Permanent Voter's Card",
  },
] as const;

/** 36 Nigerian states + FCT. */
export const NIGERIAN_STATES = [
  "Abia",
  "Adamawa",
  "Akwa Ibom",
  "Anambra",
  "Bauchi",
  "Bayelsa",
  "Benue",
  "Borno",
  "Cross River",
  "Delta",
  "Ebonyi",
  "Edo",
  "Ekiti",
  "Enugu",
  "FCT",
  "Gombe",
  "Imo",
  "Jigawa",
  "Kaduna",
  "Kano",
  "Katsina",
  "Kebbi",
  "Kogi",
  "Kwara",
  "Lagos",
  "Nasarawa",
  "Niger",
  "Ogun",
  "Ondo",
  "Osun",
  "Oyo",
  "Plateau",
  "Rivers",
  "Sokoto",
  "Taraba",
  "Yobe",
  "Zamfara",
] as const;

/** "lagos", "Lagos State" -> "Lagos". Null when it isn't a Nigerian state (or the FCT). */
export function normalizeState(value: string): (typeof NIGERIAN_STATES)[number] | null {
  const key = value.trim().replace(
    /\s+state$/i,
    "",
  ).toLowerCase();
  return NIGERIAN_STATES.find(state => state.toLowerCase() === key) ?? null;
}

/** A typed state (the design uses a plain input), saved as the canonical name. */
const stateField = z
  .string()
  .trim()
  .refine(
    value => normalizeState(value) !== null,
    "Enter a Nigerian state, e.g. Lagos.",
  )
  .transform(value => normalizeState(value) ?? value);

/** Not sent to the server: the address text only counts while it matches what was picked or confirmed. */
const addressVerificationField = z.custom<AddressVerification | null | undefined>(() => true);

function refineAddressVerified(
  values: {
    streetAddress?: string;
    addressVerification?: AddressVerification | null;
  },
  ctx: z.RefinementCtx,
) {
  const address = values.streetAddress ?? "";
  // A too-short address already carries its own message.
  if (address.length >= 5 && !isAddressVerified(
    address,
    values.addressVerification,
  )) {
    ctx.addIssue({
      code: "custom",
      path: ["streetAddress"],
      message: ADDRESS_NOT_SELECTED,
    });
  }
}

const NG_PHONE = /^(?:\+234|234|0)[789][01]\d{8}$/;

/** A town or area: listed or typed, so any place name. */
function townField(required: string) {
  return z.string().trim().min(
    2,
    required,
  ).max(
    80,
    "City or town is too long.",
  ).refine(
    v => /\p{L}/u.test(v),
    "City or town must contain letters.",
  );
}

/** An LGA left blank is checked by its own field rule; a filled one must belong to the state. */
function refineLga(values: {
  state?: string;
  lga?: string;
}, ctx: z.RefinementCtx) {
  if (values.lga && !(CITIES_BY_STATE[values.state ?? ""] ?? []).includes(values.lga)) {
    ctx.addIssue({
      code: "custom",
      path: ["lga"],
      message: "Select an LGA of the chosen state.",
    });
  }
}

const phoneField = z
  .string()
  .trim()
  .refine(
    value => !/[a-z]/i.test(value),
    "Phone number can only contain digits.",
  )
  .refine(
    value => NG_PHONE.test(value.replace(
      /\s/g,
      "",
    )),
    "Enter a Nigerian mobile number (e.g. +2348012345678).",
  );

const personNameField = z
  .string()
  .trim()
  .refine(
    value => !/\d/.test(value),
    "Name can't contain digits.",
  )
  .refine(
    value => value.split(/\s+/).filter(Boolean).length >= 2,
    "Enter first and last name.",
  );

const nameWordField = z
  .string()
  .trim()
  .min(
    1,
    "Required.",
  )
  .refine(
    value => !/\d/.test(value),
    "Name can't contain digits.",
  );

/** Optional, so only digits are refused. */
const optionalNameField = z
  .string()
  .trim()
  .refine(
    value => !/\d/.test(value),
    "Name can't contain digits.",
  )
  .default("");

/**
 * Business details.
 *
 * The design app splits the applicant's name into First/Last for owner-operators
 * and uses a single "Contact Person's Full Name" for enterprises. Both are kept
 * here; `contactFullName` is derived at the API boundary, since the server takes
 * one `contactFullName`. The unused branch is stripped before validation by
 * `businessDetailsSchemaFor`.
 */
const businessDetailsBase = z.object({
  organizationName: z.string().trim().min(
    2,
    "Organization name is required.",
  ),
  businessEmail: z.string().trim().email("Enter a valid business email."),
  phoneNumber: phoneField,
  /** Enterprise only. */
  contactName: z.string().trim().default(""),
  /** Owner-operator only. */
  firstName: z.string().trim().default(""),
  /** The ID check compares the full name, so a middle name on the ID must be typed here. */
  middleName: z.string().trim().default(""),
  lastName: z.string().trim().default(""),
  streetAddress: z.string().trim().min(
    5,
    "Enter your organization address.",
  ).max(
    MAX_ADDRESS_LENGTH,
    "Address is too long.",
  ).refine(
    v => /\p{L}/u.test(v),
    "Address must contain letters.",
  ),
  addressVerification: addressVerificationField,
  /** Enterprise only: the owner-operator form has no LGA. */
  lga: z.string().trim().default(""),
  city: townField("Enter your city or town."),
  state: stateField,
  /**
   * Optional server-side, but automated approval cannot run without them (TRU-FE-11):
   * RC number + TIN for enterprises, ID type + number for owner-operators.
   */
  rcNumber: z.string().trim().default(""),
  taxIdentificationNumber: z.string().trim().default(""),
  identificationType: z.enum([
    "nin",
    "drivers_licence",
    "passport",
    "voters_card",
    "",
  ]).default(""),
  identificationNumber: z.string().trim().default(""),
  /** Telecom Master (enterprise only, as in Settings). */
  telecomMasterNumberType: z.enum([
    "existing",
    "new",
    "",
  ]).default(""),
  telecomMasterMsisdn: z.string().trim().default(""),
  /** The number Verify last accepted (234XXXXXXXXXX); Continue needs it to match telecomMasterMsisdn. */
  telecomMasterVerifiedMsisdn: z.string().default(""),
});

export const businessDetailsSchema = businessDetailsBase.superRefine(refineAddressVerified);

export type BusinessDetailsValues = z.infer<typeof businessDetailsBase>;

/**
 * Enterprise validates `contactName`; owner-operator validates `firstName` and
 * `lastName`. The licence/indemnity fields are validated separately so the
 * upgrade-style "details only" use keeps working.
 */
export function businessDetailsSchemaFor(customerType: "enterprise" | "owner_operator") {
  if (customerType === "enterprise") {
    return businessDetailsBase.extend({
      contactName: personNameField,
      lga: z.string().trim().min(
        1,
        "Select your LGA.",
      ),
    }).superRefine((values, ctx) => {
      refineAddressVerified(
        values,
        ctx,
      );
      refineLga(
        values,
        ctx,
      );
      refineTelecomMaster(
        values,
        ctx,
      );
    });
  }
  // An owner operator's organisation is named after them: see detailsToPayload.
  return businessDetailsBase.extend({
    organizationName: z.string().trim().default(""),
    firstName: nameWordField,
    middleName: optionalNameField,
    lastName: nameWordField,
  }).superRefine(refineAddressVerified);
}

/** MTN Nigeria prefixes, the server's list (telecom-master.use-cases normalizeMtnNumber). */
const MTN_PREFIX = /^(?:703|704|706|707|803|806|810|813|814|816|903|906|913|916)/;

/** "0803 123 4567" -> "2348031234567", the form the server stores; null unless an MTN number. */
export function toMtnMsisdn(value: string) {
  const phone = normalizePhone(value);
  return NG_PHONE.test(phone) && MTN_PREFIX.test(phone.slice(4)) ? phone.slice(1) : null;
}

function refineTelecomMaster(values: BusinessDetailsValues, ctx: z.RefinementCtx) {
  if (!values.telecomMasterNumberType) {
    ctx.addIssue({
      code: "custom",
      path: ["telecomMasterNumberType"],
      message: "Choose a Telecom Master number option to continue.",
    });
    return;
  }
  if (values.telecomMasterNumberType !== "existing")
    return;
  const msisdn = toMtnMsisdn(values.telecomMasterMsisdn);
  const issue = !values.telecomMasterMsisdn
    ? "Enter your existing MTN number."
    : !msisdn
        ? "Enter a valid MTN mobile number."
        : values.telecomMasterVerifiedMsisdn !== msisdn
          ? "Verify your MTN number to continue."
          : null;
  if (issue) {
    ctx.addIssue({
      code: "custom",
      path: ["telecomMasterMsisdn"],
      message: issue,
    });
  }
}

export const EMPTY_BUSINESS_DETAILS: BusinessDetailsValues = {
  organizationName: "",
  businessEmail: "",
  phoneNumber: "",
  contactName: "",
  firstName: "",
  middleName: "",
  lastName: "",
  streetAddress: "",
  addressVerification: null,
  lga: "",
  city: "",
  state: "",
  rcNumber: "",
  taxIdentificationNumber: "",
  identificationType: "",
  identificationNumber: "",
  telecomMasterNumberType: "",
  telecomMasterMsisdn: "",
  telecomMasterVerifiedMsisdn: "",
};

/** The whole details set — PATCH replaces, so create and update send the same body. */
export function detailsToPayload(
  values: BusinessDetailsValues,
  customerType: ApplicantCustomerType,
  m2mPlanCode: string,
  returningCustomer: boolean,
  /** Omitted keeps the saved cycle. */
  billingCycle?: OnboardingBillingCycle,
): OnboardingApplicationDetails {
  const enterprise = customerType === "enterprise";
  const optional = (value: string) => value.trim() || undefined;
  return {
    applicantType: customerType,
    returningCustomer,
    organizationName: enterprise
      ? values.organizationName.trim()
      : toContactFullName(
          values,
          customerType,
        ),
    businessEmail: values.businessEmail.trim(),
    organizationPhone: normalizePhone(values.phoneNumber),
    contactFullName: toContactFullName(
      values,
      customerType,
    ),
    contactFirstName: enterprise ? undefined : values.firstName.trim(),
    contactMiddleName: enterprise ? undefined : optional(values.middleName),
    contactLastName: enterprise ? undefined : values.lastName.trim(),
    streetAddress: values.streetAddress.trim(),
    lga: enterprise ? optional(values.lga) : undefined,
    city: values.city.trim(),
    state: values.state,
    m2mPlanCode: optional(m2mPlanCode),
    billingCycle,
    rcNumber: enterprise ? optional(values.rcNumber) : undefined,
    taxIdentificationNumber: enterprise ? optional(values.taxIdentificationNumber) : undefined,
    identificationType: values.identificationType || undefined,
    identificationNumber: enterprise ? undefined : optional(values.identificationNumber),
    telecomMasterNumberType: enterprise ? values.telecomMasterNumberType || undefined : undefined,
    telecomMasterMsisdn: enterprise && values.telecomMasterNumberType === "existing" ? toMtnMsisdn(values.telecomMasterMsisdn) ?? undefined : undefined,
  };
}

/** Rehydrates the details form from a saved application. */
export function applicationToDetails(app: OnboardingApplication): BusinessDetailsValues {
  const parts = app.contact.fullName.trim().split(/\s+/);
  return {
    organizationName: app.organization.organizationName,
    businessEmail: app.organization.businessEmail,
    phoneNumber: app.organization.organizationPhone,
    contactName: app.contact.fullName,
    firstName: app.contact.firstName ?? parts[0] ?? "",
    middleName: app.contact.firstName
      ? app.contact.middleName ?? ""
      : parts.slice(
          1,
          -1,
        ).join(" "),
    lastName: app.contact.lastName ?? (parts.length > 1 ? parts[parts.length - 1] : ""),
    streetAddress: app.organization.streetAddress,
    // Saved addresses were checked before saving: going back or reloading must not ask again.
    addressVerification: savedAddressVerification(app.organization.streetAddress),
    // Before the LGA had its own field, the city held it.
    lga: app.organization.lga ?? ((CITIES_BY_STATE[app.organization.state] ?? []).includes(app.organization.city) ? app.organization.city : ""),
    city: app.organization.city,
    state: app.organization.state as BusinessDetailsValues["state"],
    rcNumber: app.registry.rcNumber ?? "",
    taxIdentificationNumber: app.registry.taxIdentificationNumber ?? "",
    identificationType: app.registry.identificationType ?? "",
    identificationNumber: app.registry.identificationNumber ?? "",
    telecomMasterNumberType: app.telecomMaster?.numberType ?? "",
    telecomMasterMsisdn: app.telecomMaster?.msisdn ?? "",
    // The server only stores a number that passed its MTN check.
    telecomMasterVerifiedMsisdn: app.telecomMaster?.msisdn ?? "",
  };
}

/** Server `field` on a 400 → the form input it belongs to. */
export const SERVER_FIELD_TO_FORM_FIELD: Record<string, keyof BusinessDetailsValues> = {
  organizationName: "organizationName",
  businessEmail: "businessEmail",
  organizationPhone: "phoneNumber",
  contactFullName: "contactName",
  streetAddress: "streetAddress",
  lga: "lga",
  city: "city",
  state: "state",
  rcNumber: "rcNumber",
  taxIdentificationNumber: "taxIdentificationNumber",
  identificationType: "identificationType",
  identificationNumber: "identificationNumber",
  telecomMasterNumberType: "telecomMasterNumberType",
  telecomMasterMsisdn: "telecomMasterMsisdn",
};

/** Which detail clashes with another live application — never who holds it. */
export const CLAIM_TYPE_LABELS: Record<string, string> = {
  rc_number: "RC number",
  tax_identification_number: "Tax Identification Number",
  identification_number: "ID number",
  document_hash: "one of your uploaded files",
  organization_name: "company name",
};

export const DUPLICATE_COMPANY_NAME_MESSAGE = "A company with this name already has an account or application. Contact support if this is your business.";

export const DUPLICATE_PERSON_NAME_MESSAGE = "An account with this name already exists.";

export function describeClaims(claimTypes?: string[]) {
  const labels = (claimTypes ?? []).map(type => CLAIM_TYPE_LABELS[type] ?? type);
  return labels.length
    ? `Your ${labels.join(" and ")} is already on another application. Check the details, or contact support if this is your business.`
    : null;
}

/** The full name the server stores, derived from whichever branch is in use. */
export function toContactFullName(
  values: Pick<BusinessDetailsValues, "contactName" | "firstName" | "middleName" | "lastName">,
  customerType: "enterprise" | "owner_operator",
) {
  if (customerType === "enterprise")
    return values.contactName.trim();
  return [
    values.firstName,
    values.middleName,
    values.lastName,
  ].map(part => part.trim()).filter(Boolean).join(" ");
}

export const verifyCodeSchema = z.object({
  code: z
    .string()
    .length(
      6,
      "Enter the 6-digit code.",
    )
    .regex(
      /^\d{6}$/,
      "Code must be 6 digits.",
    ),
});

export type VerifyCodeValues = z.infer<typeof verifyCodeSchema>;

const MAX_ODOMETER_KM = 10_000_000;

/** "84,500", "84 500 km" -> 84500. Null unless whole kilometres. */
export function parseOdometer(value: string): number | null {
  const digits = value.trim().replace(
    /\s*(?:km|kms|kilometres?|kilometers?)\.?$/i,
    "",
  ).replace(
    /[,\s]/g,
    "",
  );
  if (!/^\d+$/.test(digits))
    return null;
  const km = Number(digits);
  return km <= MAX_ODOMETER_KM ? km : null;
}

/** "2.8", "2.8 L", "2,800cc", "2800" -> "2.8L", the litres form the server documents. Null when unreadable. */
export function parseEngineCapacity(value: string): string | null {
  const text = value.trim().toLowerCase().replace(
    /\s+/g,
    "",
  ).replace(
    /,(?=\d{3}(?!\d))/g,
    "",
  ).replace(
    ",",
    ".",
  );
  const match = /^(\d+(?:\.\d+)?)(l|litres?|liters?|cc|cm3)?$/.exec(text);
  if (!match)
    return null;
  const amount = Number(match[1]);
  // A bare number of 50 or more is cc; nothing on the road has a 50-litre engine.
  const cc = match[2] ? match[2] === "cc" || match[2] === "cm3" : amount >= 50;
  const litres = cc ? amount / 1000 : amount;
  if (litres < 0.05 || litres > 30)
    return null;
  return `${Number(litres.toFixed(3))}L`;
}

function collapseSpaces(value: string) {
  return value.replace(
    /\s+/g,
    " ",
  ).trim();
}

const maxYear = () => new Date().getFullYear() + 1;

function optionalText(max: number, label: string) {
  return z.string().trim().max(
    max,
    `${label} can be at most ${max} characters.`,
  ).optional();
}

export const vehicleSchema = z
  .object({
    registrationNumber: z.string().trim().min(
      1,
      "Registration number is required.",
    ).refine(
      value => !value || (collapseSpaces(value).length >= 4 && collapseSpaces(value).length <= 20 && /^[a-z0-9][a-z0-9 -]*$/i.test(value)),
      "Use 4 to 20 letters, digits, spaces or hyphens, e.g. LAG-123-AB.",
    ),
    vehicleType: z.string().min(
      1,
      "Select a vehicle type.",
    ),
    make: z.string().trim().min(
      1,
      "Vehicle make is required.",
    ).max(
      80,
      "Vehicle make can be at most 80 characters.",
    ),
    model: z.string().trim().min(
      1,
      "Vehicle model is required.",
    ).max(
      80,
      "Vehicle model can be at most 80 characters.",
    ),
    year: z.string().trim().refine(
      value => !value || (/^\d{4}$/.test(value) && Number(value) >= 1950 && Number(value) <= maxYear()),
      () => ({ message: `Enter a year from 1950 to ${maxYear()}, e.g. 2021.` }),
    ).optional(),
    engineNumber: optionalText(
      64,
      "Engine number",
    ),
    chassisNumber: optionalText(
      64,
      "Chassis number",
    ),
    color: optionalText(
      40,
      "Colour",
    ),
    engineCapacity: z.string().trim().refine(
      value => !value || parseEngineCapacity(value) !== null,
      "Enter litres (e.g. 2.8) or cc (e.g. 2800cc).",
    ).optional(),
    odometer: z.string().trim().refine(
      value => !value || parseOdometer(value) !== null,
      "Enter whole kilometres, e.g. 84500.",
    ).optional(),
    purchaseType: z.string().optional(),
    otherPurchaseType: z.string().trim().optional(),
  })
  .refine(
    values => values.purchaseType !== "other" || Boolean(values.otherPurchaseType?.trim()),
    {
      message: "Specify the purchase type.",
      path: ["otherPurchaseType"],
    },
  );

export type VehicleValues = z.infer<typeof vehicleSchema>;

export function vehicleToPayload(values: VehicleValues): OnboardingVehicleInput {
  const optional = (value?: string) => value?.trim() || undefined;
  return {
    registrationNumber: collapseSpaces(values.registrationNumber).toUpperCase(),
    vehicleType: values.vehicleType as OnboardingVehicleInput["vehicleType"],
    make: values.make.trim(),
    model: values.model.trim(),
    year: values.year ? Number(values.year) : undefined,
    engineNumber: optional(values.engineNumber)?.toUpperCase(),
    chassisNumber: optional(values.chassisNumber)?.toUpperCase(),
    color: optional(values.color),
    engineCapacity: values.engineCapacity ? parseEngineCapacity(values.engineCapacity) ?? undefined : undefined,
    odometerReading: values.odometer ? parseOdometer(values.odometer) ?? undefined : undefined,
    purchaseType: (values.purchaseType || undefined) as OnboardingVehicleInput["purchaseType"],
    purchaseTypeOther: values.purchaseType === "other" ? optional(values.otherPurchaseType) : undefined,
  };
}

export function vehicleToValues(vehicle: OnboardingApplicationVehicle): VehicleValues {
  return {
    registrationNumber: vehicle.registrationNumber,
    vehicleType: vehicle.vehicleType,
    make: vehicle.make,
    model: vehicle.model,
    year: vehicle.year ? String(vehicle.year) : "",
    engineNumber: vehicle.engineNumber ?? "",
    chassisNumber: vehicle.chassisNumber ?? "",
    color: vehicle.color ?? "",
    // The input carries the "L" itself.
    engineCapacity: (vehicle.engineCapacity ?? "").replace(
      /^(\d+(?:\.\d+)?)\s*l$/i,
      "$1",
    ),
    odometer: vehicle.odometerReading != null ? String(vehicle.odometerReading) : "",
    purchaseType: vehicle.purchaseType ?? "",
    otherPurchaseType: vehicle.purchaseTypeOther ?? "",
  };
}

/** Server `field` on a vehicle 400 → the modal input it belongs to. */
export const SERVER_VEHICLE_FIELD: Record<string, keyof VehicleValues> = {
  registrationNumber: "registrationNumber",
  vehicleType: "vehicleType",
  make: "make",
  model: "model",
  year: "year",
  engineNumber: "engineNumber",
  chassisNumber: "chassisNumber",
  color: "color",
  engineCapacity: "engineCapacity",
  odometerReading: "odometer",
  purchaseType: "purchaseType",
  purchaseTypeOther: "otherPurchaseType",
};

export const deviceRequestSchema = z.object({
  deviceModelId: z.string().min(
    1,
    "Select a supported model",
  ),
  quantity: z.coerce.number().int().min(
    1,
    "Enter the number of devices you need.",
  ),
  useCase: z.string().trim().min(
    1,
    "Select a use case.",
  ),
  notes: z.string().trim().optional(),
});

export type DeviceRequestValues = z.infer<typeof deviceRequestSchema>;

export const installationSchema = z.object({
  streetAddress: z.string().trim().min(
    5,
    "Enter the installation address.",
  ).max(
    MAX_ADDRESS_LENGTH,
    "Address is too long.",
  ).refine(
    v => /\p{L}/u.test(v),
    "Address must contain letters.",
  ),
  addressVerification: addressVerificationField,
  lga: z.string().trim().min(
    1,
    "Select the LGA.",
  ),
  city: townField("Enter the city or town."),
  state: stateField,
  date: z.string()
    .min(
      1,
      "Pick an installation date.",
    )
    .refine(
      date => date >= installationDateLimit(1),
      "Pick a date from tomorrow onwards.",
    )
    .refine(
      date => date <= installationDateLimit(90),
      "Pick a date within the next 90 days.",
    ),
  timeSlot: z.enum(
    [
      "morning",
      "afternoon",
    ],
    { message: "Pick a time slot." },
  ),
  contactName: personNameField,
  contactPhone: phoneField,
  notes: z.string().trim().optional(),
}).superRefine((values, ctx) => {
  refineAddressVerified(
    values,
    ctx,
  );
  refineLga(
    values,
    ctx,
  );
});

export type InstallationValues = z.infer<typeof installationSchema>;

/** Today plus `days`, as the YYYY-MM-DD an `<input type="date">` uses (local time). */
export function installationDateLimit(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString("en-CA");
}

/**
 * Normalise a phone number to the `+234XXXXXXXXXX` form the server returns.
 * Applied at submit time only — the raw input stays as the user typed it.
 */
export function normalizePhone(input: string) {
  const digits = input.replace(
    /\s/g,
    "",
  );
  if (digits.startsWith("+234"))
    return digits;
  if (digits.startsWith("234"))
    return `+${digits}`;
  if (digits.startsWith("0"))
    return `+234${digits.slice(1)}`;
  return digits;
}

const ACCEPTED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
]);

/**
 * Returns an error message, or null when the file is acceptable. A pre-check only —
 * the server decides the format from the file contents, not the declared type.
 */
export function checkFile(file: File, pdfOnly = false): string | null {
  if (file.size > MAX_DOCUMENT_BYTES) {
    return pdfOnly
      ? "This file is larger than 10 MB. Please upload a smaller PDF file."
      : "This file is larger than 10 MB. Please upload a smaller file.";
  }

  if (pdfOnly) {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf"))
      return "Only PDF files are accepted. Please upload your document in PDF format.";
    return null;
  }

  if (!ACCEPTED_MIME.has(file.type))
    return "Only PDF, JPG or PNG files are accepted.";

  return null;
}

export {
  companyNameMatches,
  indemnityCompanyNameMessage,
} from "@truckmoov/app-core/apply/companyName";
