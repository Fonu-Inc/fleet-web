/**
 * The design app's Vehicle Insights maths, ported as-is: a vehicle's day-by-day
 * history in, period summaries, trend points, wear counts and the rule-based
 * highlights out. Dates are local "YYYY-MM-DD" strings, as in the design.
 */

/** One vehicle's (or, merged, the fleet's) driving on one day. */
export type InsightDay = {
  date: string;
  distanceKm: number;
  drivingMinutes: number;
  idleMinutes: number;
  trips: number;
  nightTrips: number;
  harshBraking: number;
  harshAcceleration: number;
  harshCornering: number;
  overspeeding: number;
  /** Vehicles that drove that day; set when histories are merged. */
  activeUnits?: number;
};

export type InsightPeriod = "day" | "week" | "month";

export type InsightTotals = Omit<InsightDay, "date" | "activeUnits"> & {
  events: number;
  activeDays: number;
  activeUnitDays: number;
};

type Habit = "braking" | "acceleration" | "cornering" | "speeding";
type Scores = Record<Habit, number> & { overall: number };

export type InsightSummary = {
  period: InsightPeriod;
  current: InsightTotals;
  previous: InsightTotals;
  scores: Scores | null;
  distanceChangePct: number | null;
};

export type InsightTrendPoint = {
  label: string;
  start: string;
  distanceKm: number;
  events: number;
  drivingMinutes: number;
  idleMinutes: number;
  trips: number;
};

export type InsightItem = {
  id: string;
  tone: "positive" | "improve" | "engage";
  title: string;
  detail: string;
};

export const PERIOD_DAYS: Record<InsightPeriod, number> = {
  day: 1, week: 7, month: 30,
};
const PERIOD_NOUN: Record<InsightPeriod, string> = {
  day: "day", week: "week", month: "month",
};
export const PERIOD_PHRASE: Record<InsightPeriod, string> = {
  day: "today", week: "this week", month: "this month",
};
export const PERIOD_ADJECTIVE: Record<InsightPeriod, string> = {
  day: "Daily", week: "Weekly", month: "Monthly",
};

export function toPeriod(value: string | null): InsightPeriod {
  return value === "day" || value === "month" ? value : "week";
}

export const periodNoun = (period: InsightPeriod) => PERIOD_NOUN[period];

const EVENT_KEYS = [
  "harshBraking",
  "harshAcceleration",
  "harshCornering",
  "overspeeding",
] as const;

const HABIT_EVENT: Record<Habit, typeof EVENT_KEYS[number]> = {
  braking: "harshBraking",
  acceleration: "harshAcceleration",
  cornering: "harshCornering",
  speeding: "overspeeding",
};
const HABIT_WEIGHT: Record<Habit, number> = {
  braking: 8, acceleration: 6, cornering: 6, speeding: 10,
};
const HABIT_LABEL: Record<Habit, string> = {
  braking: "Hard braking",
  acceleration: "Hard acceleration",
  cornering: "Sharp cornering",
  speeding: "Speeding",
};
const HABIT_TIP: Record<Habit, string> = {
  braking: "Frequent hard braking wears brake pads and tyres faster; ask for a brake check at the next service.",
  acceleration: "Hard acceleration raises fuel use and strains the engine and gearbox; smoother starts protect both.",
  cornering: "Sharp cornering wears tyres and suspension unevenly; check tyre condition and wheel alignment.",
  speeding: "Sustained high speed raises fuel use and tyre heat; keep this vehicle within the posted limits.",
};
const HABITS = Object.keys(HABIT_EVENT) as Habit[];

/** The Wear Indicators rows, in the design's order. */
export const WEAR_INDICATORS = [
  {
    key: "harshBraking", label: "Hard braking", affects: "Brake pads and tyres",
  },
  {
    key: "harshAcceleration", label: "Hard acceleration", affects: "Engine and gearbox",
  },
  {
    key: "harshCornering", label: "Sharp cornering", affects: "Tyres and suspension",
  },
  {
    key: "overspeeding", label: "Overspeeding", affects: "Fuel use and tyre heat",
  },
] as const;

const DAY_MS = 864e5;
const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function isoDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0",
  )}-${String(d.getDate()).padStart(
    2,
    "0",
  )}`;
}
function startOfDay(d: Date) {
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate(),
  );
}
function addDays(d: Date, n: number) {
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + n,
  );
}
function longDate(d: Date) {
  return d.toLocaleDateString(
    "en-NG",
    {
      day: "numeric", month: "long",
    },
  );
}

// ─── Formatting ────────────────────────────────────────────────────────────

/** 75 → "1 h 15 min"; 40 → "40 min". */
export function formatMinutes(minutes: number) {
  const m = Math.round(minutes);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(
    2,
    "0",
  )} min`;
}

export const formatKm = (km: number) => `${Math.round(km).toLocaleString("en-NG")} km`;
export const formatPct = (pct: number | null) => (pct == null ? "—" : `${pct}%`);
const plural = (n: number, word: string) => `${n.toLocaleString("en-NG")} ${word}${n === 1 ? "" : "s"}`;

// ─── Totals ────────────────────────────────────────────────────────────────

function emptyTotals(): InsightTotals {
  return {
    distanceKm: 0,
    drivingMinutes: 0,
    idleMinutes: 0,
    trips: 0,
    nightTrips: 0,
    harshBraking: 0,
    harshAcceleration: 0,
    harshCornering: 0,
    overspeeding: 0,
    events: 0,
    activeDays: 0,
    activeUnitDays: 0,
  };
}

/** Totals for the days in [from, to). */
export function tally(history: InsightDay[], from: Date, to: Date) {
  const start = isoDay(from);
  const end = isoDay(to);
  const t = emptyTotals();
  for (const day of history) {
    if (day.date < start || day.date >= end)
      continue;
    t.distanceKm += day.distanceKm;
    t.drivingMinutes += day.drivingMinutes;
    t.idleMinutes += day.idleMinutes;
    t.trips += day.trips;
    t.nightTrips += day.nightTrips;
    for (const key of EVENT_KEYS) {
      t[key] += day[key];
      t.events += day[key];
    }
    if (day.trips > 0) {
      t.activeDays += 1;
      t.activeUnitDays += day.activeUnits ?? 1;
    }
  }
  return t;
}

function habitScores(t: InsightTotals): Scores | null {
  if (t.distanceKm <= 0)
    return null;
  const per100 = 100 / t.distanceKm;
  const score = (h: Habit) => Math.max(
    0,
    Math.min(
      100,
      Math.round(100 - t[HABIT_EVENT[h]] * per100 * HABIT_WEIGHT[h]),
    ),
  );
  const braking = score("braking");
  const acceleration = score("acceleration");
  const cornering = score("cornering");
  const speeding = score("speeding");
  return {
    braking,
    acceleration,
    cornering,
    speeding,
    overall: Math.round(braking * 0.3 + acceleration * 0.2 + cornering * 0.2 + speeding * 0.3),
  };
}

/** The usage KPIs. `units` is how many vehicles the totals cover. */
export function usageOf(t: InsightTotals, days: number, units = 1) {
  const engineMinutes = t.drivingMinutes + t.idleMinutes;
  return {
    engineMinutes,
    idlePct: engineMinutes > 0 ? Math.round(t.idleMinutes / engineMinutes * 100) : null,
    avgSpeedKmh: t.drivingMinutes > 0 ? Math.round(t.distanceKm / (t.drivingMinutes / 60)) : null,
    avgTripKm: t.trips > 0 ? Math.round(t.distanceKm / t.trips) : null,
    utilisationPct: Math.min(
      100,
      Math.round(t.activeUnitDays / (Math.max(
        1,
        units,
      ) * days) * 100),
    ),
  };
}

/** This period (ending today) against the one before it. */
export function summarize(history: InsightDay[], period: InsightPeriod, now = new Date()): InsightSummary {
  const n = PERIOD_DAYS[period];
  const end = addDays(
    startOfDay(now),
    1,
  );
  const start = addDays(
    end,
    -n,
  );
  const current = tally(
    history,
    start,
    end,
  );
  const previous = tally(
    history,
    addDays(
      start,
      -n,
    ),
    start,
  );
  return {
    period,
    current,
    previous,
    scores: habitScores(current),
    distanceChangePct: previous.distanceKm > 0
      ? Math.round((current.distanceKm - previous.distanceKm) / previous.distanceKm * 100)
      : null,
  };
}

/** One point per period for the Usage Trend chart, oldest first. */
export function trendSeries(history: InsightDay[], period: InsightPeriod, now = new Date()): InsightTrendPoint[] {
  const count = period === "day" ? 14 : period === "week" ? 8 : 6;
  const n = PERIOD_DAYS[period];
  const end = addDays(
    startOfDay(now),
    1,
  );
  const points: InsightTrendPoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const to = addDays(
      end,
      -i * n,
    );
    const from = addDays(
      to,
      -n,
    );
    const t = tally(
      history,
      from,
      to,
    );
    points.push({
      label: from.toLocaleDateString(
        "en-NG",
        {
          day: "numeric", month: "short",
        },
      ),
      start: isoDay(from),
      distanceKm: Math.round(t.distanceKm),
      events: t.events,
      drivingMinutes: Math.round(t.drivingMinutes),
      idleMinutes: Math.round(t.idleMinutes),
      trips: t.trips,
    });
  }
  return points;
}

/** Sums several vehicles' histories day by day, counting the vehicles that drove. */
export function mergeHistories(histories: InsightDay[][]) {
  const byDate = new Map<string, InsightDay>();
  for (const history of histories) {
    for (const day of history) {
      const units = day.activeUnits ?? (day.trips > 0 ? 1 : 0);
      const merged = byDate.get(day.date);
      if (!merged) {
        byDate.set(
          day.date,
          {
            ...day, activeUnits: units,
          },
        );
        continue;
      }
      merged.activeUnits = (merged.activeUnits ?? 0) + units;
      merged.distanceKm += day.distanceKm;
      merged.drivingMinutes += day.drivingMinutes;
      merged.idleMinutes += day.idleMinutes;
      merged.trips += day.trips;
      merged.nightTrips += day.nightTrips;
      for (const key of EVENT_KEYS)
        merged[key] += day[key];
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// ─── Wording ───────────────────────────────────────────────────────────────

/** The Summary card's sentences. */
export function summaryLines(s: InsightSummary) {
  const {
    current: c, previous: p, period,
  } = s;
  const noun = PERIOD_NOUN[period];
  if (c.trips === 0)
    return [`No trips were recorded ${PERIOD_PHRASE[period]}.`];
  const lines = [
    `${formatKm(c.distanceKm)} covered across ${plural(
      c.trips,
      "trip",
    )} on ${plural(
      c.activeDays,
      "day",
    )}, with ${formatMinutes(c.drivingMinutes)} of driving.`,
  ];
  if (s.distanceChangePct != null && s.distanceChangePct !== 0)
    lines.push(`That is ${Math.abs(s.distanceChangePct)}% ${s.distanceChangePct > 0 ? "more" : "less"} distance than the previous ${noun}.`);
  const diff = c.events - p.events;
  lines.push(c.events === 0
    ? "No harsh driving or speeding events were recorded."
    : `${plural(
      c.events,
      "safety event",
    )} recorded${p.trips > 0 && diff !== 0 ? `, ${Math.abs(diff)} ${diff < 0 ? "fewer" : "more"} than the previous ${noun}` : ""}.`);
  const u = usageOf(
    c,
    PERIOD_DAYS[period],
  );
  lines.push(`Engine ran for ${formatMinutes(u.engineMinutes)}${u.idlePct == null ? "" : `, ${u.idlePct}% of it idling`}${u.avgSpeedKmh == null ? "" : `, at an average of ${u.avgSpeedKmh} km/h on the move`}.`);
  return lines;
}

/** What Went Well (positive) and Recommendations (improve). */
export function highlights(s: InsightSummary): InsightItem[] {
  const {
    current: c, previous: p, scores, period,
  } = s;
  const noun = PERIOD_NOUN[period];
  const phrase = PERIOD_PHRASE[period];
  const items: InsightItem[] = [];
  if (!scores)
    return items;
  for (const habit of HABITS) {
    const now = c[HABIT_EVENT[habit]];
    const before = p[HABIT_EVENT[habit]];
    if (now === 0 && before > 0) {
      items.push({
        id: `clean-${habit}`, tone: "positive", title: `No ${HABIT_LABEL[habit].toLowerCase()} ${phrase}`, detail: `Down from ${before} in the previous ${noun}. Well done.`,
      });
    }
    else if (before >= 4 && now <= before * 0.6) {
      items.push({
        id: `less-${habit}`, tone: "positive", title: `${HABIT_LABEL[habit]} is falling`, detail: `${now} ${phrase} against ${before} before, a ${Math.round((1 - now / before) * 100)}% drop.`,
      });
    }
  }
  HABITS
    .filter(h => scores[h] < 85 && c[HABIT_EVENT[h]] > 0)
    .sort((a, b) => scores[a] - scores[b])
    .slice(
      0,
      2,
    )
    .forEach(h => items.push({
      id: `tip-${h}`, tone: "improve", title: `${HABIT_LABEL[h]}: ${c[HABIT_EVENT[h]]} ${phrase}`, detail: HABIT_TIP[h],
    }));
  const engine = c.drivingMinutes + c.idleMinutes;
  const idleShare = engine > 0 ? c.idleMinutes / engine : 0;
  if (idleShare >= 0.15) {
    items.push({
      id: "idle", tone: "improve", title: `Idling is ${Math.round(idleShare * 100)}% of engine time`, detail: `${formatMinutes(c.idleMinutes)} spent stationary with the engine on. Switching off during long stops saves fuel.`,
    });
  }
  if (c.trips >= 5 && c.nightTrips / c.trips >= 0.3) {
    items.push({
      id: "night", tone: "improve", title: `${Math.round(c.nightTrips / c.trips * 100)}% of trips were at night`, detail: "Night use carries more risk. Check headlights, brake lights and reflectors on this vehicle regularly.",
    });
  }
  return items;
}

/** The table's Focus column: the first thing to improve, else the first good habit. */
export function focusOf(items: InsightItem[]) {
  return items.find(i => i.tone === "improve")?.title ?? items.find(i => i.tone === "positive")?.title ?? "—";
}

/** Whole weeks in a row, back from today, with trips and none of `key`. */
function cleanStreak(history: InsightDay[], key: typeof EVENT_KEYS[number], now: Date, max = 12) {
  const end = addDays(
    startOfDay(now),
    1,
  );
  let weeks = 0;
  for (let i = 0; i < max; i++) {
    const t = tally(
      history,
      addDays(
        end,
        -(i + 1) * 7,
      ),
      addDays(
        end,
        -i * 7,
      ),
    );
    if (t.trips === 0 || t[key] > 0)
      break;
    weeks += 1;
  }
  return weeks;
}

/** The Usage Patterns reminders. */
export function usagePatterns(history: InsightDay[], s: InsightSummary, now = new Date()): InsightItem[] {
  const items: InsightItem[] = [];
  const n = PERIOD_DAYS[s.period];
  const phrase = PERIOD_PHRASE[s.period];
  const end = addDays(
    startOfDay(now),
    1,
  );
  const start = addDays(
    end,
    -n,
  );

  const earlier: number[] = [];
  for (let i = 1; i <= 4; i++) {
    const t = tally(
      history,
      addDays(
        start,
        -i * n,
      ),
      addDays(
        start,
        -(i - 1) * n,
      ),
    );
    if (t.trips > 0)
      earlier.push(t.distanceKm);
  }
  if (earlier.length >= 2) {
    const usual = earlier.reduce(
      (a, b) => a + b,
      0,
    ) / earlier.length;
    const ratio = usual > 0 ? s.current.distanceKm / usual : 1;
    if (ratio <= 0.6) {
      items.push({
        id: "usage-drop", tone: "engage", title: `Usage is ${Math.round((1 - ratio) * 100)}% below the usual`, detail: `${formatKm(s.current.distanceKm)} ${phrase} against a usual ${formatKm(usual)}. If the vehicle is parked for long, check the battery and tyre pressure before the next trip.`,
      });
    }
    else if (ratio >= 1.4) {
      items.push({
        id: "usage-spike", tone: "engage", title: `Usage is ${Math.round((ratio - 1) * 100)}% above the usual`, detail: `${formatKm(s.current.distanceKm)} ${phrase} against a usual ${formatKm(usual)}. At this rate the next service will come round sooner; consider booking it early.`,
      });
    }
  }

  const byWeekday = Array.from<number>({ length: 7 }).fill(0);
  const from = isoDay(addDays(
    end,
    -56,
  ));
  const to = isoDay(end);
  let days = 0;
  for (const day of history) {
    if (day.date < from || day.date >= to)
      continue;
    days += 1;
    byWeekday[new Date(`${day.date}T12:00:00`).getDay()] += day.distanceKm;
  }
  const total = byWeekday.reduce(
    (a, b) => a + b,
    0,
  );
  if (days >= 28 && total > 0) {
    const busiest = byWeekday.indexOf(Math.max(...byWeekday));
    const share = byWeekday[busiest] / total;
    if (share >= 0.2) {
      items.push({
        id: "busiest-day", tone: "engage", title: `${WEEKDAYS[busiest]} is usually the busiest day`, detail: `${Math.round(share * 100)}% of distance over the last eight weeks fell on ${WEEKDAYS[busiest]}s. Check fuel, tyres and fluids the day before.`,
      });
    }
  }

  const last = history.reduce<InsightDay | null>(
    (found, day) => (day.trips > 0 && day.date < to && (!found || day.date > found.date) ? day : found),
    null,
  );
  if (last) {
    const idle = Math.round((startOfDay(now).getTime() - new Date(`${last.date}T00:00:00`).getTime()) / DAY_MS);
    if (idle >= 4) {
      items.push({
        id: "quiet", tone: "engage", title: `No trips for ${idle} days`, detail: `The last recorded trip was on ${longDate(new Date(`${last.date}T12:00:00`))}. Confirm the tracking device is still powered if the vehicle has been in use.`,
      });
    }
  }

  const streak = cleanStreak(
    history,
    "overspeeding",
    now,
  );
  if (streak >= 2) {
    items.push({
      id: "streak", tone: "engage", title: `${streak} weeks in a row without speeding`, detail: `A clean run since ${longDate(addDays(
        end,
        -streak * 7,
      ))}. One more week extends the streak.`,
    });
  }
  return items;
}
