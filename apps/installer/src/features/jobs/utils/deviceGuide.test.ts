import {
  describe, expect, it,
} from "vitest";
import {
  describeStep, featureLabel,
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
          text: "Send command: Check heartbeat", command: "HBT#",
        });
        expect(describeStep(
          "Installer action: Turn the ignition on",
          commands,
        )).toEqual({
          text: "Turn the ignition on", command: null,
        });
        expect(describeStep(
          "Wait 20 seconds",
          commands,
        )).toEqual({
          text: "Wait 20 seconds", command: null,
        });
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
