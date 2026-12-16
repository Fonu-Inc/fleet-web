import type { PartnerModel } from "@truckmoov/api/auth/device-partner";
import type { ModelDraft } from "@/shared/utils/partnerDemoSeed";
import {
  describe, expect, it,
} from "vitest";
import {
  toDeviceModel, toModelInput,
} from "@/shared/stores/partnerStore";

const draft: ModelDraft = {
  brand: "Teltonika",
  manufacturer: "Teltonika",
  model: "FMB920",
  deviceType: "Vehicle Tracker",
  features: [
    "OBD",
    "SOS",
    "Bluetooth",
  ],
  photos: [],
  wiringNotes: "Red to +12V",
  installGuide: "Mount under the dash",
  smsPassword: "",
  commands: [
    {
      id: "c0", label: "Set APN", text: "setparam 2001:{apn}", purpose: "apn", description: "Network",
    },
  ],
  sequence: [
    {
      id: "s0", kind: "command", commandId: "c0",
    },
    {
      id: "s1", kind: "wait", seconds: 30,
    },
    {
      id: "s2", kind: "action", instruction: "Check the LED is green",
    },
  ],
  variables: [],
};

describe(
  "partner model mapping",
  () => {
    it(
      "survives a round trip through the API shape",
      () => {
        const input = toModelInput(draft);
        expect(input.features).toEqual([
          "obd",
          "sos",
          "bluetooth",
        ]);
        expect(input.setupSequence).toEqual([
          "Send command: Set APN",
          "Wait 30 seconds",
          "Installer action: Check the LED is green",
        ]);

        const back = toDeviceModel({
          ...input,
          id: "m1",
          photos: 0,
          status: "waiting",
          rejectionReason: null,
          available: 0,
          createdAt: "2026-12-07T00:00:00Z",
          reviewedAt: null,
        } as PartnerModel);
        expect(back.status).toBe("Waiting for Approval");
        expect(back.features).toEqual(draft.features);
        expect(back.wiringNotes).toBe(draft.wiringNotes);
        expect(back.installGuide).toBe(draft.installGuide);
        expect(back.sequence.map(s => s.kind)).toEqual([
          "command",
          "wait",
          "action",
        ]);
        expect(back.sequence[0]).toMatchObject({
          kind: "command", commandId: back.commands[0].id,
        });
        expect(back.commands[0]).toMatchObject({
          purpose: "apn", description: "Network",
        });
      },
    );
  },
);
