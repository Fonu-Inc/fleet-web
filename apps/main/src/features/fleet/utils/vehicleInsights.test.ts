import {
  describe, expect, it,
} from "vitest";
import {
  formatMinutes,
  highlights,
  mergeHistories,
  summarize,
  summaryLines,
  trendSeries,
  usageOf,
  usagePatterns,
} from "./vehicleInsights";
import { demoHistory } from "./vehicleInsights.fixture";

// Expected values were read off the design app on 7 Dec 2026 for the same demo history.
const NOW = new Date(
  2026,
  11,
  7,
  12,
);

describe(
  "vehicle insights",
  () => {
    it(
      "summarises one vehicle as the design does",
      () => {
        const history = demoHistory(
          "v3",
          NOW,
        );
        const s = summarize(
          history,
          "week",
          NOW,
        );
        expect(summaryLines(s)).toEqual([
          "1,189 km covered across 39 trips on 6 days, with 27 h 07 min of driving.",
          "That is 18% more distance than the previous week.",
          "7 safety events recorded, 4 fewer than the previous week.",
          "Engine ran for 34 h 17 min, 21% of it idling, at an average of 44 km/h on the move.",
        ]);
        expect(usageOf(
          s.current,
          7,
        )).toMatchObject({
          idlePct: 21, avgSpeedKmh: 44, avgTripKm: 30, utilisationPct: 86,
        });
        expect(highlights(s).map(i => i.title)).toEqual([
          "Hard braking is falling",
          "Idling is 21% of engine time",
        ]);
        expect(usagePatterns(
          history,
          s,
          NOW,
        ).map(i => i.title)).toEqual(["Saturday is usually the busiest day"]);
        expect(trendSeries(
          history,
          "week",
          NOW,
        ).map(p => p.label)).toEqual([
          "13 Oct",
          "20 Oct",
          "27 Oct",
          "3 Nov",
          "10 Nov",
          "17 Nov",
          "24 Nov",
          "1 Dec",
        ]);
      },
    );

    it(
      "merges the fleet as the design does",
      () => {
        const all = mergeHistories([
          "v1",
          "v2",
          "v3",
          "v4",
          "v5",
        ].map(id => demoHistory(
          id,
          NOW,
        )));
        const s = summarize(
          all,
          "week",
          NOW,
        );
        expect(summaryLines(s)[0]).toBe("6,102 km covered across 195 trips on 7 days, with 137 h 34 min of driving.");
        expect(usageOf(
          s.current,
          7,
          5,
        )).toMatchObject({
          engineMinutes: 9519, idlePct: 13, utilisationPct: 86,
        });
        expect(s.current.harshBraking - s.previous.harshBraking).toBe(8);
      },
    );

    it(
      "formats durations",
      () => {
        expect(formatMinutes(40)).toBe("40 min");
        expect(formatMinutes(75)).toBe("1 h 15 min");
      },
    );

    it(
      "says so when nothing was driven",
      () => {
        const s = summarize(
          [],
          "day",
          NOW,
        );
        expect(summaryLines(s)).toEqual(["No trips were recorded today."]);
        expect(highlights(s)).toEqual([]);
      },
    );
  },
);
