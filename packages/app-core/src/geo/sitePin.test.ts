import { afterEach, describe, expect, it, vi } from "vitest";
import { findSiteStart, PIN_NOT_CONFIRMED, PIN_OUTSIDE_NIGERIA, sitePinError, sitePinKey } from "./sitePin";

const place = (lng: number, lat: number, countrycode = "NG") => ({ geometry: { coordinates: [lng, lat] }, properties: { countrycode } });
/** Answers each search by its text; anything else finds nothing. */
function photon(answers: Record<string, object[]>) {
  const searches: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    const q = new URL(url).searchParams.get("q")!;
    searches.push(q);
    return Response.json({ features: answers[q] ?? [] });
  });
  return searches;
}
afterEach(() => vi.unstubAllGlobals());

describe("site pin", () => {
  it("counts only for the address and state it was confirmed for", () => {
    const pin = { lat: 6.6, lng: 3.35, key: sitePinKey("12  Adeola Close ", "Lagos") };
    expect(sitePinError(pin, "12 adeola close", "Lagos")).toBeNull();
    expect(sitePinError(pin, "14 Adeola Close", "Lagos")).toBe(PIN_NOT_CONFIRMED);
    expect(sitePinError(pin, "12 Adeola Close", "Ogun")).toBe(PIN_NOT_CONFIRMED);
    expect(sitePinError(null, "12 Adeola Close", "Lagos")).toBe(PIN_NOT_CONFIRMED);
    expect(sitePinError({ ...pin, lng: 1.2 }, "12 Adeola Close", "Lagos")).toBe(PIN_OUTSIDE_NIGERIA);
  });

  it("starts at the address when the search knows it, ignoring places abroad", async () => {
    photon({ "12 Adeola Close, Lagos": [place(2.4, 6.4, "BJ"), place(3.35, 6.6)] });
    expect(await findSiteStart({ address: "12 Adeola Close", lga: "Ikeja", state: "Lagos" })).toEqual({ point: { lat: 6.6, lng: 3.35 } });
  });

  it("falls back to the LGA, then the state, and names the area", async () => {
    photon({ "Ikeja, Lagos": [place(3.34, 6.59)] });
    expect(await findSiteStart({ address: "Nowhere", lga: "Ikeja", state: "Lagos" })).toEqual({ point: { lat: 6.59, lng: 3.34 }, area: "Ikeja" });
    const searches = photon({ "Lagos, Nigeria": [place(3.4, 6.5)] });
    expect(await findSiteStart({ lga: "Ikeja", state: "Lagos" })).toEqual({ point: { lat: 6.5, lng: 3.4 }, area: "Lagos" });
    expect(searches).toEqual(["Ikeja, Lagos", "Lagos, Nigeria"]);
    photon({});
    expect(await findSiteStart({ state: "Lagos" })).toBeNull();
  });

  it("gives up on a search that hangs, so the person can place the pin", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", (_: string, { signal }: RequestInit) => new Promise((_resolve, reject) => {
      if (signal!.aborted)
        reject(signal!.reason);
      signal!.addEventListener("abort", () => reject(signal!.reason));
    }));
    const gaveUp = expect(findSiteStart({ address: "12 Adeola Close", lga: "Ikeja", state: "Lagos" })).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(8000);
    await gaveUp;
    vi.useRealTimers();
  });
});
