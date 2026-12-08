import type { KycView } from "@truckmoov/api/auth/device-partner";
import type { VerificationDraft } from "@/shared/stores/onboardingStore";
import {
  describe, expect, it,
} from "vitest";
import {
  draftFromKyc, toKycInput,
} from "@/features/get-started/utils/verification";

const draft: VerificationDraft = {
  firstName: "Ada",
  middleName: "Ngozi",
  lastName: "Obi",
  email: "ada@example.com",
  phone: "08031234567",
  state: "Lagos",
  city: "Ikeja",
  lga: "Ikeja",
  serviceAreas: ["Ikeja"],
  capabilities: [
    "Tracker installation & wiring",
    "On-site customer training & handover",
  ],
  workingDays: [
    "Mon",
    "Sat",
  ],
  timeSlots: ["08:00 - 10:00"],
  idType: "Driver's Licence",
  idNumber: " ABC123456 ",
  idDocument: {
    name: "id.pdf", size: 10, uploadedAt: "2026-12-01T00:00:00.000Z",
  },
};

describe(
  "installer KYC mapping",
  () => {
    it(
      "sends the API's keys for labels, days and slots",
      () => {
        expect(toKycInput(draft)).toEqual({
          state: "Lagos",
          city: "Ikeja",
          lga: "Ikeja",
          serviceAreas: ["Ikeja"],
          capabilities: [
            "tracker_installation_wiring",
            "onsite_customer_training_handover",
          ],
          workingDays: [
            "mon",
            "sat",
          ],
          timeSlots: ["08:00-10:00"],
          idType: "drivers_licence",
          idNumber: "ABC123456",
        });
      },
    );

    it(
      "reads the saved KYC back into the same form, dropping unknown values",
      () => {
        const input = toKycInput(draft);
        const kyc: KycView = {
          status: "in_progress",
          requiredItems: 14,
          completedItems: 14,
          missing: [],
          fields: {
            ...input,
            capabilities: [
              ...input.capabilities!,
              "device_installation",
            ],
            firstName: "Ada",
            lastName: "Obi",
            email: "ada@example.com",
            phoneNumber: "08031234567",
          },
          documents: {
            id_copy: {
              fileName: "id.pdf", mimeType: "application/pdf", size: 10, uploadedAt: "2026-12-01T00:00:00.000Z",
            },
          },
          submittedAt: null,
          verifiedAt: null,
          decisionReason: null,
        };
        expect(draftFromKyc(kyc)).toEqual({
          ...draft,
          idNumber: "ABC123456",
        });
      },
    );
  },
);
