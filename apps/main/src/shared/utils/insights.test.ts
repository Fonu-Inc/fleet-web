import type { InsightDay } from "./insights";
import {
  describe, expect, it,
} from "vitest";
import {
  formatMinutes,
  habitScores,
  habitsFromBehaviorTypes,
  highlights,
  mergeHistories,
  personalInsights,
  scoreMethod,
  summarize,
  summaryLines,
  trendSeries,
  usageOf,
  usagePatterns,
  vehicleComparisons,
  vehicleHeadline,
  vehicleSignals,
} from "./insights";
import { demoHistory } from "./insights.fixture";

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
          "vehicle",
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
      "scores one driver as the design does",
      () => {
        const history = demoHistory(
          "D-005",
          NOW,
        );
        const s = summarize(
          history,
          "week",
          NOW,
        );
        expect(summaryLines(
          s,
          "driver",
        )).toEqual([
          "672 km covered across 22 trips on 6 days, with 14 h 39 min of driving.",
          "That is 13% more distance than the previous week.",
          "14 safety events recorded, 10 more than the previous week.",
          "Performance score 95 out of 100 (Excellent), down 4 points.",
        ]);
        expect(s.scores).toMatchObject({
          braking: 93, acceleration: 98, cornering: 99, speeding: 93,
        });
        expect(s.trend).toBe("declining");
        expect(highlights(
          s,
          "driver",
        )).toEqual([
          expect.objectContaining({ title: "Excellent driving" }),
          expect.objectContaining({
            title: "Score down 4 points", detail: "The performance score fell from 99 to 95. Most points were lost on hard braking.",
          }),
          expect.objectContaining({ title: "36% of trips were at night" }),
        ]);
        expect(usagePatterns(
          history,
          s,
          "driver",
          NOW,
        ).map(i => i.detail)).toEqual(["29% of distance over the last eight weeks fell on Fridays. Plan fuel stops and rest ahead of it."]);
      },
    );

    it(
      "merges all drivers as the design does",
      () => {
        const all = mergeHistories([
          "D-001",
          "D-002",
          "D-003",
          "D-004",
          "D-005",
        ].map(id => demoHistory(
          id,
          NOW,
        )));
        const s = summarize(
          all,
          "week",
          NOW,
        );
        expect(summaryLines(
          s,
          "driver",
        )).toEqual([
          "4,078 km covered across 139 trips on 7 days, with 88 h 02 min of driving.",
          "That is 8% less distance than the previous week.",
          "40 safety events recorded, 25 fewer than the previous week.",
          "Performance score 98 out of 100 (Excellent), up 1 point.",
        ]);
        expect(highlights(
          s,
          "driver",
        ).map(i => i.title)).toEqual([
          "Excellent driving",
          "Hard braking is falling",
          "Hard acceleration is falling",
          "Sharp cornering is falling",
          "31% of trips were at night",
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

describe(
  "personal insights",
  () => {
    it(
      "words an owner-operator's week as their own",
      () => {
        const day = {
          date: "2026-12-07", distanceKm: 24, drivingMinutes: 60, idleMinutes: 20, trips: 6, nightTrips: 2, harshBraking: 0, harshAcceleration: 0, harshCornering: 0, overspeeding: 0,
        };
        const p = personalInsights(summarize(
          [day],
          "week",
          NOW,
        ));
        expect(p.sentences).toEqual([
          "You covered 24 km across 6 trips this week.",
          "You drove for 1 h 00 min and spent 20 min stationary with the engine on.",
        ]);
        expect(p.advice.map(a => `${a.id}:${a.tone}`)).toEqual([
          "personal-idle:improve",
          "personal-short-trips:improve",
          "personal-night:improve",
        ]);
      },
    );
  },
);

describe(
  "vehicle signals",
  () => {
    const day = (date: string, over: Partial<InsightDay> = {}): InsightDay => ({
      date, distanceKm: 240, drivingMinutes: 320, idleMinutes: 40, trips: 8, nightTrips: 1, harshBraking: 0, harshAcceleration: 0, harshCornering: 0, overspeeding: 0, ...over,
    });
    const signals = (history: InsightDay[]) => vehicleSignals(summarize(
      history,
      "day",
      NOW,
      true,
    )).map(s => `${s.id}:${s.tone}`);

    it(
      "puts every check under going well on a healthy day",
      () => {
        expect(signals([
          day("2026-12-06"),
          day("2026-12-07"),
        ])).toEqual([
          "in-use:good",
          "idling:good",
          "trip-length:good",
          "speed:good",
          "engine-hours:good",
          "night:good",
          "workload:good",
        ]);
      },
    );

    it(
      "puts the opposite of each check under needs attention",
      () => {
        expect(signals([
          day("2026-12-06"),
          day(
            "2026-12-07",
            {
              distanceKm: 100, drivingMinutes: 430, idleMinutes: 300, trips: 12, nightTrips: 6,
            },
          ),
        ])).toEqual([
          "in-use:good",
          "idling:watch",
          "trip-length:watch",
          "speed:watch",
          "engine-hours:watch",
          "night:watch",
          "workload:watch",
        ]);
        expect(vehicleSignals(
          summarize(
            [
              day(
                "2026-12-07",
                {
                  distanceKm: 900, drivingMinutes: 600,
                },
              ),
            ],
            "day",
            NOW,
            true,
          ),
          3,
        ).map(s => `${s.id}:${s.tone}`)).toEqual([
          "in-use:watch",
          "idling:good",
          "trip-length:good",
          "speed:watch",
          "engine-hours:watch",
          "night:good",
        ]);
      },
    );

    it(
      "compares with the calendar window before and colours only idling",
      () => {
        const s = summarize(
          [
            day(
              "2026-12-06",
              { idleMinutes: 20 },
            ),
            day("2026-12-07"),
          ],
          "day",
          NOW,
          true,
        );
        expect(vehicleComparisons(s).map(c => [
          c.id,
          c.change,
          c.good,
        ])).toEqual([
          [
            "distance",
            0,
            null,
          ],
          [
            "trips",
            0,
            null,
          ],
          [
            "engine",
            6,
            null,
          ],
          [
            "idle",
            100,
            false,
          ],
        ]);
        expect(Object.is(
          vehicleComparisons(summarize(
            [
              day(
                "2026-12-06",
                { distanceKm: 240.4 },
              ),
              day("2026-12-07"),
            ],
            "day",
            NOW,
            true,
          ))[0].change,
          -0,
        )).toBe(false);
        expect(vehicleHeadline(
          s,
          7,
          0,
        ).title).toBe("Activity looks healthy today");
        expect(summarize(
          [],
          "week",
          NOW,
          true,
        )).toMatchObject({
          spanDays: 1, previousFrom: "2026-11-30", from: "2026-12-07", to: "2026-12-08",
        });
      },
    );

    it(
      "keeps the before figures when last week only idled",
      () => {
        const s = summarize(
          [
            day(
              "2026-12-06",
              {
                distanceKm: 0, drivingMinutes: 0, trips: 0,
              },
            ),
            day("2026-12-07"),
          ],
          "day",
          NOW,
          true,
        );
        expect(vehicleComparisons(s).map(c => c.before)).toEqual([
          "0 km",
          "0",
          "40 min",
          "40 min",
        ]);
      },
    );

    it(
      "scores zero events on recorded distance, but not missing behaviour data",
      () => {
        expect(summarize(
          [day("2026-12-07")],
          "day",
          NOW,
          true,
        ).scores?.overall).toBe(100);
        const missing = {
          ...day("2026-12-07"), harshBraking: undefined,
        } as unknown as InsightDay;
        expect(summarize(
          [missing],
          "day",
          NOW,
          true,
        ).scores).toBeNull();
        expect(summarize(
          mergeHistories([
            [missing],
            [day("2026-12-07")],
          ]),
          "day",
          NOW,
          true,
        ).scores).toBeNull();
        expect(summarize(
          [
            day(
              "2026-12-07",
              {
                distanceKm: 0, trips: 0,
              },
            ),
          ],
          "day",
          NOW,
          true,
        ).scores).toBeNull();
      },
    );
  },
);

describe(
  "switched-on habits",
  () => {
    const day: InsightDay = {
      date: "2026-12-07",
      distanceKm: 100,
      drivingMinutes: 120,
      idleMinutes: 10,
      trips: 2,
      nightTrips: 0,
      harshBraking: 0,
      harshAcceleration: 0,
      harshCornering: 0,
      overspeeding: 10,
    };
    const totals = {
      ...day,
      events: 10,
      activeDays: 1,
      activeUnitDays: 1,
      behaviourMissing: false,
    };

    it(
      "scores the overall over the switched-on habits only",
      () => {
        const speedOnly = habitScores(
          totals,
          habitsFromBehaviorTypes(["overspeeding"]),
        );
        expect(speedOnly).toMatchObject({
          speeding: 0, overall: 0, habits: ["speeding"],
        });
        expect(habitScores(totals)?.overall).toBe(70);
      },
    );

    it(
      "has no score when no habit is switched on",
      () => {
        expect(habitScores(
          totals,
          habitsFromBehaviorTypes([]),
        )).toBeNull();
      },
    );

    it(
      "lists only the counted habits' weights",
      () => {
        expect(scoreMethod(["speeding"])).toContain("Overall: speed 100%.");
        expect(scoreMethod([
          "braking",
          "speeding",
        ])).toContain("Overall: braking 50%, speed 50%.");
      },
    );
  },
);
