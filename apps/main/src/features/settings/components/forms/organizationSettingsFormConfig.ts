import type {
  OrgSettingsData, UpdateOrgSettingsPayload,
} from "@truckmoov/api/auth";

import * as z from "zod";

export const ORGANIZATION_SETTINGS_FORM_ID = "organization-settings-form";
export const MAX_ORGANIZATION_IMAGE_SIZE = 2 * 1024 * 1024;
/** The organization logo ("PNG, JPG up to 2MB"). */
export const ORGANIZATION_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
] as const;
/** The profile image ("PNG, JPG, SVG or WebP. Max 2MB."). */
export const PROFILE_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/svg+xml",
  "image/webp",
] as const;

export const organizationSettingsSchema = z.object({
  organizationName: z.string().trim().min(
    1,
    "Organization name is required.",
  ),
  contactEmail: z.string().trim().min(
    1,
    "Contact email is required.",
  ).email("Enter a valid email address."),
  billingEmail: z.string().trim().email("Enter a valid email address.").or(z.literal("")),
  phoneNumber: z.string().trim(),
  address: z.string().trim(),
  /** An owner operator's state and city, shown in their own fields. */
  state: z.string(),
  city: z.string(),
  /** An owner-operator's name, edited in parts and saved joined as `organizationName`. */
  firstName: z.string().trim().max(60),
  middleName: z.string().trim().max(60),
  lastName: z.string().trim().max(60),
  logoUrl: z.string().url().or(z.literal("")),
  profilePictureUrl: z.string().url().or(z.literal("")),
  timezone: z.string().min(
    1,
    "Select a timezone.",
  ),
  language: z.string().min(
    1,
    "Select a language.",
  ),
});

export type OrganizationSettingsFormValues = z.infer<typeof organizationSettingsSchema>;

export const EMPTY_ORGANIZATION_SETTINGS: OrganizationSettingsFormValues = {
  organizationName: "",
  contactEmail: "",
  billingEmail: "",
  phoneNumber: "",
  address: "",
  state: "",
  city: "",
  firstName: "",
  middleName: "",
  lastName: "",
  logoUrl: "",
  profilePictureUrl: "",
  timezone: "Africa/Lagos",
  language: "en",
};

/** First word, last word, and anything between as the middle name. */
export function splitPersonName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] ?? "",
    middleName: parts.length > 2 ? parts.slice(
      1,
      -1,
    ).join(" ") : "",
    lastName: parts.length > 1 ? parts[parts.length - 1] : "",
  };
}

export function joinPersonName(values: Pick<OrganizationSettingsFormValues, "firstName" | "middleName" | "lastName">) {
  return [
    values.firstName,
    values.middleName,
    values.lastName,
  ].map(part => part.trim()).filter(Boolean).join(" ");
}

const PLACEHOLDER_NAMES = new Set(["owner operator"]);

/** The first real name: the placeholder "Owner Operator" is not a person's name. */
export function realPersonName(...names: Array<string | null | undefined>) {
  return names.map(name => name?.trim() ?? "").find(name => name && !PLACEHOLDER_NAMES.has(name.toLowerCase())) ?? "";
}

/** `personName` is the signed-in owner operator's own full name, which wins over the account name. */
export function organizationSettingsToFormValues(settings?: OrgSettingsData, personName?: string | null): OrganizationSettingsFormValues {
  const organizationName = settings?.branding?.organizationName ?? "";
  return {
    organizationName,
    ...splitPersonName(realPersonName(
      personName,
      organizationName,
    )),
    contactEmail: settings?.branding?.contactEmail ?? "",
    billingEmail: settings?.branding?.billingEmail ?? "",
    phoneNumber: settings?.branding?.phoneNumber ?? "",
    address: settings?.branding?.address ?? "",
    state: settings?.branding?.state ?? "",
    city: settings?.branding?.city ?? "",
    logoUrl: settings?.branding?.logoUrl ?? "",
    profilePictureUrl: settings?.branding?.profilePictureUrl ?? "",
    timezone: settings?.defaults?.timezone ?? "Africa/Lagos",
    language: settings?.defaults?.language ?? "en",
  };
}

/** `withPlace` only on the owner operator profile: the organization form has no state or city fields to send. */
export function organizationSettingsToPayload(values: OrganizationSettingsFormValues, withPlace = false): UpdateOrgSettingsPayload {
  return {
    data: {
      branding: {
        organizationName: values.organizationName,
        contactEmail: values.contactEmail,
        billingEmail: values.billingEmail || null,
        phoneNumber: values.phoneNumber,
        address: values.address,
        ...(withPlace ? {
          state: values.state || null, city: values.city || null,
        } : {}),
        logoUrl: values.logoUrl,
        profilePictureUrl: values.profilePictureUrl,
      },
      defaults: {
        timezone: values.timezone,
        language: values.language,
      },
    },
  };
}

export function isValidProfileImage(file: File) {
  return PROFILE_IMAGE_TYPES.includes(file.type as (typeof PROFILE_IMAGE_TYPES)[number])
    && file.size <= MAX_ORGANIZATION_IMAGE_SIZE;
}

export function isValidOrganizationImage(file: File) {
  return ORGANIZATION_IMAGE_TYPES.includes(file.type as (typeof ORGANIZATION_IMAGE_TYPES)[number])
    && file.size <= MAX_ORGANIZATION_IMAGE_SIZE;
}
