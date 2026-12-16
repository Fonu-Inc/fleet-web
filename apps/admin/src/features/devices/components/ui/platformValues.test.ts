import type { PlatformValue } from "@truckmoov/api/auth/device-partner";
import {
  platformValueAdvice, platformValueError,
} from "@truckmoov/api/auth/device-partner";
import {
  describe, expect, it,
} from "vitest";

const parked: PlatformValue = {
  key: "interval_parked", label: "Interval while parked", unit: "seconds", value: 300, recommended: 300, min: 60, max: 3600, overridden: false,
};
const apn: PlatformValue = {
  key: "apn", label: "APN", unit: null, value: "web.gprs.mtnnigeria.net", recommended: "web.gprs.mtnnigeria.net", min: null, max: null, overridden: false,
};

describe(
  "platform values",
  () => {
    it(
      "advises the recommended value and range",
      () => {
        expect(platformValueAdvice(parked)).toBe("Recommended: 300 seconds, allowed 60–3600");
        expect(platformValueAdvice(apn)).toBe("Recommended: web.gprs.mtnnigeria.net");
      },
    );

    it(
      "refuses values outside the range before saving",
      () => {
        expect(platformValueError(
          parked,
          "600",
        )).toBeNull();
        expect(platformValueError(
          parked,
          "30",
        )).toBe("Use between 60 and 3600 seconds; we recommend 300");
        expect(platformValueError(
          parked,
          "1.5",
        )).toBe("Enter a whole number");
        expect(platformValueError(
          apn,
          " ",
        )).toBe("Enter a value for apn");
      },
    );
  },
);
