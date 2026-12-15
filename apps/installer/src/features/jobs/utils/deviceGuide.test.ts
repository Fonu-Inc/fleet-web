import {
  describe, expect, it,
} from "vitest";
import {
  describeStep, featureLabel, inputLabel, needsDetails,
} from "@/features/jobs/utils/deviceGuide";

describe(
  "device guide",
  () => {
    const commands = [
      {
        name: "Check heartbeat", command: "HBT#", description: null,
      },
    ];

    it(
      "shows the command a saved step sends",
      () => {
        expect(describeStep(
          "Send command: Check heartbeat",
          commands,
        )).toEqual({
          text: "Send command: Check heartbeat", command: "HBT#", saved: commands[0], waitSeconds: null,
        });
        expect(describeStep(
          "Installer action: Turn the ignition on",
          commands,
        )).toEqual({
          text: "Turn the ignition on", command: null, saved: null, waitSeconds: null,
        });
        expect(describeStep(
          "Wait 20 seconds",
          commands,
        )).toEqual({
          text: "Wait 20 seconds", command: null, saved: null, waitSeconds: 20,
        });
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
