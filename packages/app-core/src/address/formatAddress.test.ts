import { describe, expect, it } from "vitest";
import { formatAddress } from "./formatAddress";

describe("formatAddress", () => {
  it("names each part once", () => {
    expect(formatAddress("Obafemi Awolowo Way, Ikeja, Ikeja, Lagos", "Ikeja", "Lagos")).toBe("Obafemi Awolowo Way, Ikeja, Lagos");
    expect(formatAddress("14 Kudirat Abiola Way", null, "", "Lagos")).toBe("14 Kudirat Abiola Way, Lagos");
  });
});
