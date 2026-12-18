import {
  describe, expect, it,
} from "vitest";

import {
  isValidOrganizationImage,
  isValidProfileImage,
  joinPersonName,
  MAX_ORGANIZATION_IMAGE_SIZE,
  organizationSettingsSchema,
  organizationSettingsToFormValues,
  organizationSettingsToPayload,
  splitPersonName,
} from "./organizationSettingsFormConfig";

describe(
  "organization settings form",
  () => {
    it(
      "maps the organization settings response to form values",
      () => {
        expect(organizationSettingsToFormValues({
          tenantId: "tenant-1",
          branding: {
            organizationName: "Truckmoov Logistics",
            contactEmail: "ops@truckmoov.test",
            billingEmail: "billing@truckmoov.test",
            phoneNumber: "+2348000000000",
            address: "12 Marina Road",
            state: "Lagos",
            city: "Lagos Island",
            logoUrl: "https://cdn.test/logo.png",
            profilePictureUrl: "https://cdn.test/profile.png",
          },
          defaults: {
            timezone: "Africa/Nairobi", language: "ha",
          },
        })).toEqual({
          organizationName: "Truckmoov Logistics",
          contactEmail: "ops@truckmoov.test",
          billingEmail: "billing@truckmoov.test",
          phoneNumber: "+2348000000000",
          address: "12 Marina Road",
          state: "Lagos",
          city: "Lagos Island",
          firstName: "Truckmoov",
          middleName: "",
          lastName: "Logistics",
          logoUrl: "https://cdn.test/logo.png",
          profilePictureUrl: "https://cdn.test/profile.png",
          timezone: "Africa/Nairobi",
          language: "ha",
        });
      },
    );

    it(
      "uses the existing timezone and language defaults for missing settings",
      () => {
        expect(organizationSettingsToFormValues()).toMatchObject({
          timezone: "Africa/Lagos",
          language: "en",
        });
      },
    );

    it(
      "requires an organization name and valid contact email",
      () => {
        const result = organizationSettingsSchema.safeParse({
          organizationName: " ",
          contactEmail: "not-an-email",
          billingEmail: "",
          phoneNumber: "",
          address: "",
          logoUrl: "",
          profilePictureUrl: "",
          timezone: "Africa/Lagos",
          language: "en",
        });

        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.flatten().fieldErrors.organizationName).toBeDefined();
          expect(result.error.flatten().fieldErrors.contactEmail).toBeDefined();
        }
      },
    );

    it(
      "accepts only PNG or JPEG images up to 2 MB",
      () => {
        expect(isValidOrganizationImage(new File(
          ["image"],
          "logo.png",
          { type: "image/png" },
        ))).toBe(true);
        expect(isValidOrganizationImage(new File(
          ["image"],
          "logo.webp",
          { type: "image/webp" },
        ))).toBe(false);
        expect(isValidOrganizationImage(new File(
          [new Uint8Array(MAX_ORGANIZATION_IMAGE_SIZE + 1)],
          "large.jpg",
          { type: "image/jpeg" },
        ))).toBe(false);
      },
    );

    it(
      "accepts PNG, JPEG, SVG or WebP profile images up to 2 MB",
      () => {
        expect(isValidProfileImage(new File(
          ["image"],
          "photo.webp",
          { type: "image/webp" },
        ))).toBe(true);
        expect(isValidProfileImage(new File(
          ["image"],
          "photo.gif",
          { type: "image/gif" },
        ))).toBe(false);
        expect(isValidProfileImage(new File(
          [new Uint8Array(MAX_ORGANIZATION_IMAGE_SIZE + 1)],
          "large.svg",
          { type: "image/svg+xml" },
        ))).toBe(false);
      },
    );

    it(
      "builds the PATCH payload, clearing an empty billing email",
      () => {
        const payload = organizationSettingsToPayload({
          organizationName: "Truckmoov Logistics",
          contactEmail: "ops@truckmoov.test",
          billingEmail: "",
          phoneNumber: "+2348000000000",
          address: "Lagos",
          state: "Lagos",
          city: "",
          firstName: "",
          middleName: "",
          lastName: "",
          logoUrl: "https://cdn.test/logo.png",
          profilePictureUrl: "https://cdn.test/profile.png",
          timezone: "Africa/Lagos",
          language: "en",
        });

        expect(payload).toEqual({
          data: {
            branding: {
              organizationName: "Truckmoov Logistics",
              contactEmail: "ops@truckmoov.test",
              billingEmail: null,
              phoneNumber: "+2348000000000",
              address: "Lagos",
              logoUrl: "https://cdn.test/logo.png",
              profilePictureUrl: "https://cdn.test/profile.png",
            },
            defaults: {
              timezone: "Africa/Lagos", language: "en",
            },
          },
        });
      },
    );
  },
);

describe(
  "person name parts",
  () => {
    it(
      "splits a full name and joins it back without blank parts",
      () => {
        expect(splitPersonName("Ada Ngozi Okafor")).toEqual({
          firstName: "Ada", middleName: "Ngozi", lastName: "Okafor",
        });
        expect(splitPersonName("Ada")).toEqual({
          firstName: "Ada", middleName: "", lastName: "",
        });
        expect(joinPersonName({
          firstName: " Ada ", middleName: "", lastName: "Okafor",
        })).toBe("Ada Okafor");
      },
    );

    it(
      "fills an owner operator's name from their own full name, never the placeholder",
      () => {
        expect(organizationSettingsToFormValues(
          {
            tenantId: "tenant-1",
            branding: { organizationName: "Owner Operator" },
          } as never,
          "Ada Chioma Okafor",
        )).toMatchObject({
          firstName: "Ada", middleName: "Chioma", lastName: "Okafor",
        });
        expect(organizationSettingsToFormValues(
          {
            tenantId: "tenant-1",
            branding: { organizationName: "Owner Operator" },
          } as never,
          null,
        )).toMatchObject({
          firstName: "", lastName: "",
        });
      },
    );

    it(
      "sends state and city only from the owner operator profile",
      () => {
        const values = {
          ...organizationSettingsToFormValues(),
          organizationName: "Ada Obi",
          contactEmail: "ada@x.test",
          state: "Lagos",
          city: "",
        };
        expect(organizationSettingsToPayload(
          values,
          true,
        ).data.branding).toMatchObject({
          state: "Lagos", city: null,
        });
        expect(organizationSettingsToPayload(values).data.branding).not.toHaveProperty("state");
      },
    );
  },
);
