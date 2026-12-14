import {
  describe, expect, it,
} from "vitest";
import { maskDestination } from "./maskDestination";

describe("maskDestination", () => {
  it("masks a phone number like the server", () => {
    expect(maskDestination("phone", "+2347041234599")).toBe("+234704****99");
  });

  it("masks an email address like the server", () => {
    expect(maskDestination("email", "victor@arne.com")).toBe("vi****@arne.com");
  });

  it("leaves an already masked value alone", () => {
    expect(maskDestination("phone", "+234704****99")).toBe("+234704****99");
  });

  it("never shows a short number whole", () => {
    expect(maskDestination("phone", "0704123")).toBe("****23");
  });
});
