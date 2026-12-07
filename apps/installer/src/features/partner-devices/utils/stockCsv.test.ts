import {
  describe, expect, it,
} from "vitest";
import { imeiCheckDigitOk } from "@/features/partner-devices/utils/stockCsv";

describe(
  "imeiCheckDigitOk",
  () => {
    it(
      "accepts a real IMEI and refuses one digit off",
      () => {
        expect(imeiCheckDigitOk("490154203237518")).toBe(true);
        expect(imeiCheckDigitOk("490154203237517")).toBe(false);
      },
    );
  },
);
