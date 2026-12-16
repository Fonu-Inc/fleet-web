import {
  describe, expect, it,
} from "vitest";
import {
  featureLabel, inputLabel, needsDetails, stepSent,
} from "@/features/jobs/utils/deviceGuide";

describe(
  "device guide",
  () => {
    it(
      "counts a step as sent once it was opened on the phone",
      () => {
        const sends = [
          {
            command: "Heartbeat", status: "opened_on_phone" as const,
          },
          {
            command: "Server settings", status: "opened_on_phone" as const,
          },
          {
            command: "Interval", status: "failed" as const,
          },
        ];
        expect(stepSent(
          { name: "Heartbeat" },
          sends,
        )).toBe(true);
        expect(stepSent(
          {
            name: "Set server", purpose: "server_setup",
          },
          sends,
        )).toBe(true);
        expect(stepSent(
          { name: "Interval" },
          sends,
        )).toBe(false);
      },
    );

    it(
      "asks for typed values or a missing SIM number before sending",
      () => {
        expect(inputLabel("server_port")).toBe("Server port");
        expect(needsDetails(
          { inputs: [] },
          "+2348031234567",
        )).toBe(false);
        expect(needsDetails(
          { inputs: ["apn"] },
          "+2348031234567",
        )).toBe(true);
        expect(needsDetails(
          {},
          null,
        )).toBe(true);
      },
    );

    it(
      "labels partner features",
      () => {
        expect(featureLabel("can_bus")).toBe("CAN Bus");
        expect(featureLabel("new_thing")).toBe("new thing");
      },
    );
  },
);
