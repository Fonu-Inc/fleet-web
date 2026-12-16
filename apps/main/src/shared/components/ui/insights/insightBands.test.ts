import {
  describe, expect, it,
} from "vitest";
import {
  DISTANCE_BANDS, IDLE_PCT_BANDS, inBand, SCORE_BANDS,
} from "./insightBands";

describe(
  "inBand",
  () => {
    it(
      "treats 0–N options as inclusive ceilings and Over N as strictly above",
      () => {
        expect(inBand(
          10,
          "max:10",
        )).toBe(true);
        expect(inBand(
          11,
          "max:10",
        )).toBe(false);
        expect(inBand(
          1000,
          "over:1000",
        )).toBe(false);
        expect(inBand(
          1001,
          "over:1000",
        )).toBe(true);
      },
    );

    it(
      "puts a boundary value in exactly one band, the top band keeping 100",
      () => {
        const idleMatches = IDLE_PCT_BANDS.filter(b => inBand(
          20,
          b.value,
        ));
        expect(idleMatches.map(b => b.label)).toEqual(["20%–50%"]);
        expect(SCORE_BANDS.filter(b => inBand(
          100,
          b.value,
        )).map(b => b.label)).toEqual(["80–100"]);
      },
    );

    it(
      "matches nothing without a value",
      () => {
        expect(inBand(
          null,
          "max:10",
        )).toBe(false);
      },
    );

    it(
      "uses the design's distance labels",
      () => {
        expect(DISTANCE_BANDS.map(b => b.label)).toEqual([
          "0–10 km",
          "0–40 km",
          "0–60 km",
          "0–80 km",
          "0–100 km",
          "0–250 km",
          "0–500 km",
          "0–1000 km",
          "Over 1000 km",
        ]);
      },
    );
  },
);
