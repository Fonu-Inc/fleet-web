import type { DeviceModel } from "@/shared/utils/partnerDemoSeed";
import {
  describe, expect, it,
} from "vitest";
import {
  checkStockRows, imeiCheckDigitOk, parseStockCsv,
} from "@/features/partner-devices/utils/stockCsv";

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

describe(
  "checkStockRows",
  () => {
    const models = [
      {
        id: "m2", brand: "Cncote", manufacturer: "CNCOTE", model: "CTV3A", status: "Approved",
      },
    ] as DeviceModel[];
    it(
      "matches a model whatever the spacing, dashes or case, and names the models on an unknown one",
      () => {
        const rows = parseStockCsv("IMEI Number;Device Model\n490154203237518;cncote ctv-3a\n353456789012344,CTV 3A\n359881234567892,TK003\n");
        const checked = checkStockRows(
          rows,
          models,
          [],
        );
        expect(checked[0].modelId).toBe("m2");
        expect(checked[1].modelId).toBe("m2");
        expect(checked[2].errors).toContain("Unknown Model (yours: CNCOTE CTV3A)");
      },
    );
  },
);
