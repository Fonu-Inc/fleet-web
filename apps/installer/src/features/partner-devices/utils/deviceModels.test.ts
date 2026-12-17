import type { PlatformValue } from "@truckmoov/api/auth/device-partner";
import { isLocationCommand } from "@truckmoov/api/auth/device-partner";
import {
  describe, expect, it,
} from "vitest";
import { placeholderNote } from "@/features/partner-devices/utils/deviceModels";

const moving: PlatformValue = {
  key: "interval_moving", label: "Interval while moving", unit: "seconds", value: 30, recommended: 30, min: 10, max: 60, overridden: false,
};

describe(
  "placeholder notes",
  () => {
    it(
      "shows a platform value with its recommended value and range",
      () => {
        expect(placeholderNote(
          "{interval_moving}",
          [moving],
        )).toBe(" — 30 seconds (recommended; 10–60)");
        expect(placeholderNote(
          "{interval_moving}",
          [
            {
              ...moving, value: 20, overridden: true,
            },
          ],
        )).toBe(" — 20 seconds (recommended 30 seconds; 10–60)");
      },
    );

    it(
      "keeps the SMS password optional",
      () => {
        expect(placeholderNote("{password}")).toBe(" — only if this model uses an SMS password");
        expect(placeholderNote("{custom}")).toBe("");
      },
    );
  },
);

describe(
  "location commands",
  () => {
    it(
      "flags WHERE, URL and POSITION whatever the case or spacing",
      () => {
        expect([
          "WHERE#",
          " where,123456#",
          "u r l#",
          "Position#",
          "SERVER,1,{server_address},{server_port},0#",
          "STATUS#",
        ].map(isLocationCommand)).toEqual([
          true,
          true,
          true,
          true,
          false,
          false,
        ]);
      },
    );
  },
);
