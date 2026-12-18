/**
 * The design app's Vehicle / Driver Insights maths, ported as-is: a subject's
 * day-by-day history in, period summaries, scores, trend points and the
 * rule-based highlights out. Dates are local "YYYY-MM-DD" strings, as in the design.
 */

export type InsightKind = "vehicle" | "driver";

/** One vehicle's or driver's (or, merged, the whole fleet's) driving on one day. */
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
  /** Subjects that drove that day; set when histories are merged. */
  activeUnits?: number;
};

export type InsightPeriod = "day" | "week" | "month";

export type InsightTotals = Omit<InsightDay, "date" | "activeUnits"> & {
  events: number;
  activeDays: number;
  activeUnitDays: number;
  /** A day with driving came without behaviour event counts. */
  behaviourMissing: boolean;
};

export type Habit = "braking" | "acceleration" | "cornering" | "speeding";
export type HabitScores = Record<Habit, number> & {
  overall: number;
  /** The habits behind overall: those whose violation type is switched on. */
  habits: Habit[];
};
export type InsightTrend = "improving" | "stable" | "declining" | "unknown";

export type InsightSummary = {
  period: InsightPeriod;
  current: InsightTotals;
  previous: InsightTotals;
  scores: HabitScores | null;
  previousScores: HabitScores | null;
  /** The habits scored: those whose violation type is switched on. */
  habits: Habit[];
  /** Overall score change on the previous period. */
  scoreChange: number | null;
  distanceChangePct: number | null;
  trend: InsightTrend;
  /** Days in the current window, and its bounds with the previous one: [previousFrom, from) and [from, to). */
  spanDays: number;
  previousFrom: string;
  from: string;
  to: string;
};

export type InsightTrendPoint = {
  label: string;
  start: string;
  score: number | null;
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
export const TREND_LABEL: Record<InsightTrend, string> = {
  improving: "Improving", stable: "Stable", declining: "Declining", unknown: "—",
};

export const SCORE_NAME = "Performance score";
export const SCORE_TITLE = "Performance Score";

export function toPeriod(value: string | null): InsightPeriod {
  return value === "day" || value === "month" ? value : "week";
}

export const periodNoun = (period: InsightPeriod) => PERIOD_NOUN[period];

/** The design's rating bands for a score. */
export function ratingOf(score: number | null) {
  if (score == null)
    return "—";
  if (score >= 90)
    return "Excellent";
  if (score >= 80)
    return "Good";
  return score >= 60 ? "Fair" : "Poor";
}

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
const HABIT_TIP: Record<InsightKind, Record<Habit, string>> = {
  driver: {
    braking: "Leave a wider gap to the vehicle ahead and ease off the accelerator early so braking stays gentle.",
    acceleration: "Build speed gradually from a standstill; smooth starts are safer and use less fuel.",
    cornering: "Slow down before a bend rather than in it, and take roundabouts at a steady, lower speed.",
    speeding: "Keep to the posted limit, especially on highways and through towns where most speeding is recorded.",
  },
  vehicle: {
    braking: "Frequent hard braking wears brake pads and tyres faster; ask for a brake check at the next service.",
    acceleration: "Hard acceleration raises fuel use and strains the engine and gearbox; smoother starts protect both.",
    cornering: "Sharp cornering wears tyres and suspension unevenly; check tyre condition and wheel alignment.",
    speeding: "Sustained high speed raises fuel use and tyre heat; keep this vehicle within the posted limits.",
  },
};
const HABITS = Object.keys(HABIT_EVENT) as Habit[];
/** Each habit's share of the overall score before switched-off habits are dropped. */
const HABIT_OVERALL_WEIGHT: Record<Habit, number> = {
  braking: 30, acceleration: 20, cornering: 20, speeding: 30,
};
const HABIT_BY_BEHAVIOR_TYPE: Record<string, Habit> = {
  harsh_braking: "braking",
  harsh_acceleration: "acceleration",
  harsh_cornering: "cornering",
  overspeeding: "speeding",
};

/** The habits an account scores, from the server's switched-on behaviour types; every habit when it sent none. */
export function habitsFromBehaviorTypes(types?: readonly string[] | null): Habit[] {
  if (!types)
    return [...HABITS];
  return HABITS.filter(h => types.some(t => HABIT_BY_BEHAVIOR_TYPE[t] === h));
}

/** The Score Breakdown rows, in the design's order. */
export const SCORE_HABITS: {
  key: Habit; label: string;
}[] = [
  {
    key: "braking", label: "Braking",
  },
  {
    key: "acceleration", label: "Acceleration",
  },
  {
    key: "cornering", label: "Cornering",
  },
  {
    key: "speeding", label: "Speed",
  },
];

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
  return m < 60
    ? `${m} min`
    : `${Math.floor(m / 60)} h ${String(m % 60).padStart(
      2,
      "0",
    )} min`;
}

export function formatKm(km: number) {
  return `${Math.round(km).toLocaleString("en-NG")} km`;
}
export function formatPct(pct: number | null) {
  return pct == null ? "—" : `${pct}%`;
}
function plural(n: number, word: string) {
  return `${n.toLocaleString("en-NG")} ${word}${n === 1 ? "" : "s"}`;
}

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
    behaviourMissing: false,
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
      if (!Number.isFinite(day[key])) {
        if (day.distanceKm > 0)
          t.behaviourMissing = true;
        continue;
      }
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

/** Each counted habit's share of the overall, in whole percent. */
function overallWeights(habits: readonly Habit[]) {
  const total = habits.reduce(
    (sum, h) => sum + HABIT_OVERALL_WEIGHT[h],
    0,
  );
  return habits.map(h => [
    h,
    Math.round(HABIT_OVERALL_WEIGHT[h] / total * 100),
  ] as const);
}

/** How the Score Breakdown is worked out, shown under its title, naming only the habits that count. */
export function scoreMethod(habits: readonly Habit[] = HABITS) {
  const ordered = SCORE_HABITS.filter(h => habits.includes(h.key)).map(h => h.key);
  const weights = overallWeights(ordered)
    .map(([
      h,
      pct,
    ]) => `${SCORE_HABITS.find(x => x.key === h)!.label.toLowerCase()} ${pct}%`)
    .join(", ");
  return `Each habit starts at 100 and loses points for its events per 100 km, weighted. Overall: ${weights}.`;
}

export const SCORE_METHOD = scoreMethod();

/** Habit scores out of 100: events per 100 km, weighted per habit. Null without distance, behaviour data or a switched-on habit. */
export function habitScores(t: InsightTotals, habits: readonly Habit[] = HABITS): HabitScores | null {
  if (t.distanceKm <= 0 || t.behaviourMissing || habits.length === 0)
    return null;
  const per100 = 100 / t.distanceKm;
  const score = (h: Habit) => Math.max(
    0,
    Math.min(
      100,
      Math.round(100 - t[HABIT_EVENT[h]] * per100 * HABIT_WEIGHT[h]),
    ),
  );
  const total = habits.reduce(
    (sum, h) => sum + HABIT_OVERALL_WEIGHT[h],
    0,
  );
  return {
    braking: score("braking"),
    acceleration: score("acceleration"),
    cornering: score("cornering"),
    speeding: score("speeding"),
    overall: Math.round(habits.reduce(
      (sum, h) => sum + score(h) * HABIT_OVERALL_WEIGHT[h],
      0,
    ) / total),
    habits: [...habits],
  };
}

/** The usage KPIs. `units` is how many subjects the totals cover. */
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

/**
 * Calendar window for the Vehicle Insights filter: today, this week from Monday or this
 * month from the 1st, up to and including today, against the same number of days at the
 * start of the previous day, week or month.
 */
export function periodWindow(period: InsightPeriod, now = new Date()) {
  const today = startOfDay(now);
  const end = addDays(
    today,
    1,
  );
  const start = period === "day"
    ? today
    : period === "week"
      ? addDays(
          today,
          -((today.getDay() + 6) % 7),
        )
      : new Date(
          today.getFullYear(),
          today.getMonth(),
          1,
        );
  const spanDays = Math.round((end.getTime() - start.getTime()) / DAY_MS);
  const previousStart = period === "day"
    ? addDays(
        start,
        -1,
      )
    : period === "week"
      ? addDays(
          start,
          -7,
        )
      : new Date(
          start.getFullYear(),
          start.getMonth() - 1,
          1,
        );
  const previousEnd = new Date(Math.min(
    addDays(
      previousStart,
      spanDays,
    ).getTime(),
    start.getTime(),
  ));
  return {
    start, end, previousStart, previousEnd, spanDays,
  };
}

/** The last n days (ending today) against the n before them. */
function rollingWindow(period: InsightPeriod, now: Date) {
  const n = PERIOD_DAYS[period];
  const end = addDays(
    startOfDay(now),
    1,
  );
  const start = addDays(
    end,
    -n,
  );
  return {
    start,
    end,
    previousStart: addDays(
      start,
      -n,
    ),
    previousEnd: start,
    spanDays: n,
  };
}

/** This period (ending today) against the one before it; `calendar` uses `periodWindow`. `habits` are the ones scored. */
export function summarize(history: InsightDay[], period: InsightPeriod, now = new Date(), calendar = false, habits: readonly Habit[] = HABITS): InsightSummary {
  const {
    start, end, previousStart, previousEnd, spanDays,
  } = calendar
    ? periodWindow(
        period,
        now,
      )
    : rollingWindow(
        period,
        now,
      );
  const current = tally(
    history,
    start,
    end,
  );
  const previous = tally(
    history,
    previousStart,
    previousEnd,
  );
  const scores = habitScores(
    current,
    habits,
  );
  const previousScores = habitScores(
    previous,
    habits,
  );
  const scoreChange = scores && previousScores ? scores.overall - previousScores.overall : null;
  let trend: InsightTrend = "unknown";
  if (scoreChange != null)
    trend = scoreChange >= 3 ? "improving" : scoreChange <= -3 ? "declining" : "stable";
  return {
    period,
    current,
    previous,
    scores,
    previousScores,
    habits: [...habits],
    scoreChange,
    distanceChangePct: previous.distanceKm > 0
      ? Math.round((current.distanceKm - previous.distanceKm) / previous.distanceKm * 100)
      : null,
    trend,
    spanDays,
    previousFrom: isoDay(previousStart),
    from: isoDay(start),
    to: isoDay(end),
  };
}

/** One point per period for the trend chart, oldest first. */
export function trendSeries(history: InsightDay[], period: InsightPeriod, now = new Date(), habits: readonly Habit[] = HABITS): InsightTrendPoint[] {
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
      score: habitScores(
        t,
        habits,
      )?.overall ?? null,
      distanceKm: Math.round(t.distanceKm),
      events: t.events,
      drivingMinutes: Math.round(t.drivingMinutes),
      idleMinutes: Math.round(t.idleMinutes),
      trips: t.trips,
    });
  }
  return points;
}

/** A day's event count; NaN when a day with driving has none, so the merged day stays unscored. */
function eventCount(day: InsightDay, key: typeof EVENT_KEYS[number]) {
  if (Number.isFinite(day[key]))
    return day[key];
  return day.distanceKm > 0 ? Number.NaN : 0;
}

/** Sums several subjects' histories day by day, counting the subjects that drove. */
export function mergeHistories(histories: InsightDay[][]) {
  const byDate = new Map<string, InsightDay>();
  for (const history of histories) {
    for (const day of history) {
      const units = day.activeUnits ?? (day.trips > 0 ? 1 : 0);
      const merged = byDate.get(day.date);
      if (!merged) {
        const first = {
          ...day, activeUnits: units,
        };
        for (const key of EVENT_KEYS) {
          first[key] = eventCount(
            day,
            key,
          );
        }
        byDate.set(
          day.date,
          first,
        );
        continue;
      }
      merged.activeUnits = (merged.activeUnits ?? 0) + units;
      merged.distanceKm += day.distanceKm;
      merged.drivingMinutes += day.drivingMinutes;
      merged.idleMinutes += day.idleMinutes;
      merged.trips += day.trips;
      merged.nightTrips += day.nightTrips;
      for (const key of EVENT_KEYS) {
        merged[key] = eventCount(
          merged,
          key,
        ) + eventCount(
          day,
          key,
        );
      }
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// ─── Wording ───────────────────────────────────────────────────────────────

/** The Summary card's sentences. */
export function summaryLines(s: InsightSummary, kind: InsightKind = "vehicle") {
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
  if (kind === "vehicle") {
    const u = usageOf(
      c,
      PERIOD_DAYS[period],
    );
    lines.push(`Engine ran for ${formatMinutes(u.engineMinutes)}${u.idlePct == null ? "" : `, ${u.idlePct}% of it idling`}${u.avgSpeedKmh == null ? "" : `, at an average of ${u.avgSpeedKmh} km/h on the move`}.`);
  }
  else if (s.scores) {
    const change = s.scoreChange != null && s.scoreChange !== 0
      ? `, ${s.scoreChange > 0 ? "up" : "down"} ${plural(
        Math.abs(s.scoreChange),
        "point",
      )}`
      : "";
    lines.push(`${SCORE_NAME} ${s.scores.overall} out of 100 (${ratingOf(s.scores.overall)})${change}.`);
  }
  return lines;
}

/** What Went Well (positive) and Recommendations / Safety Tips (improve). */
export function highlights(s: InsightSummary, kind: InsightKind = "vehicle"): InsightItem[] {
  const {
    current: c, previous: p, scores, previousScores, scoreChange, period,
  } = s;
  const noun = PERIOD_NOUN[period];
  const phrase = PERIOD_PHRASE[period];
  const driver = kind === "driver";
  const items: InsightItem[] = [];
  if (!scores)
    return items;
  if (driver && previousScores && scoreChange != null && scoreChange >= 3) {
    items.push({
      id: "score-up", tone: "positive", title: `Score up ${scoreChange} points`, detail: `The ${SCORE_NAME.toLowerCase()} rose from ${previousScores.overall} to ${scores.overall} ${phrase}. Keep it going.`,
    });
  }
  if (driver && scores.overall >= 90) {
    items.push({
      id: "excellent", tone: "positive", title: "Excellent driving", detail: `A score of ${scores.overall} puts ${phrase} in the Excellent band.`,
    });
  }
  for (const habit of scores.habits) {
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
  if (driver && previousScores && scoreChange != null && scoreChange <= -3) {
    const drop = (h: Habit) => scores[h] - previousScores[h];
    const worst = [...scores.habits].sort((a, b) => drop(a) - drop(b))[0];
    items.push({
      id: "score-down", tone: "improve", title: `Score down ${Math.abs(scoreChange)} points`, detail: `The ${SCORE_NAME.toLowerCase()} fell from ${previousScores.overall} to ${scores.overall}. Most points were lost on ${HABIT_LABEL[worst].toLowerCase()}.`,
    });
  }
  scores.habits
    .filter(h => scores[h] < 85 && c[HABIT_EVENT[h]] > 0)
    .sort((a, b) => scores[a] - scores[b])
    .slice(
      0,
      2,
    )
    .forEach(h => items.push({
      id: `tip-${h}`, tone: "improve", title: `${HABIT_LABEL[h]}: ${c[HABIT_EVENT[h]]} ${phrase}`, detail: HABIT_TIP[kind][h],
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
      id: "night",
      tone: "improve",
      title: `${Math.round(c.nightTrips / c.trips * 100)}% of trips were at night`,
      detail: driver
        ? "Night driving carries more risk. Plan rest before late trips and take a break every two hours."
        : "Night use carries more risk. Check headlights, brake lights and reflectors on this vehicle regularly.",
    });
  }
  if (driver && c.activeUnitDays > 0 && c.drivingMinutes / c.activeUnitDays > 8 * 60) {
    items.push({
      id: "long-days", tone: "improve", title: "Long driving days", detail: `Driving averaged ${formatMinutes(c.drivingMinutes / c.activeUnitDays)} on each active day. Schedule a 15-minute break every two hours.`,
    });
  }
  return items;
}

/** An owner-operator's own summary sentences and advice, worded for one person and independent of jobs. */
export function personalInsights(s: InsightSummary) {
  const {
    current: c, distanceChangePct, period,
  } = s;
  const when = PERIOD_PHRASE[period];
  const engine = c.drivingMinutes + c.idleMinutes;
  const idlePct = engine > 0 ? Math.round(c.idleMinutes / engine * 100) : null;
  const avgTripKm = c.trips > 0 ? c.distanceKm / c.trips : null;
  const nightPct = c.trips > 0 ? Math.round(c.nightTrips / c.trips * 100) : null;
  const sentences = c.trips > 0
    ? [
        `You covered ${formatKm(c.distanceKm)} across ${plural(
          c.trips,
          "trip",
        )} ${when}.`,
        `You drove for ${formatMinutes(c.drivingMinutes)} and spent ${formatMinutes(c.idleMinutes)} stationary with the engine on.`,
      ]
    : [`No personal trips were recorded ${when}.`];
  if (distanceChangePct != null)
    sentences.push(`Your distance is ${Math.abs(distanceChangePct)}% ${distanceChangePct >= 0 ? "higher" : "lower"} than the same span of the previous period.`);
  const advice: InsightItem[] = [];
  if (idlePct != null && c.trips > 0) {
    advice.push(idlePct >= 15
      ? {
          id: "personal-idle", tone: "improve", title: "Reduce time spent idling", detail: `${idlePct}% of your engine time was spent stationary. Switch off during long stops when safe to save fuel.`,
        }
      : {
          id: "personal-idle", tone: "positive", title: "Little time spent idling", detail: `${idlePct}% of your engine time was spent stationary ${when}.`,
        });
  }
  if (avgTripKm != null) {
    advice.push(avgTripKm < 5
      ? {
          id: "personal-short-trips", tone: "improve", title: "Combine short trips into one run", detail: `Your trips averaged ${Math.round(avgTripKm * 10) / 10} km ${when}. Short runs use more fuel per kilometre and drain the battery; group nearby errands together.`,
        }
      : {
          id: "personal-short-trips", tone: "positive", title: "Keep planning trips this way", detail: `Your trips averaged ${Math.round(avgTripKm)} km ${when}, long enough for the engine to warm up fully.`,
        });
  }
  if (nightPct != null && c.trips >= 5 && nightPct >= 30) {
    advice.push({
      id: "personal-night", tone: "improve", title: "Check your lights before driving at night", detail: `${nightPct}% of your trips were at night ${when}. Make sure headlights, brake lights and reflectors are working.`,
    });
  }
  return {
    sentences, advice,
  };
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
export function usagePatterns(history: InsightDay[], s: InsightSummary, kind: InsightKind = "vehicle", now = new Date()): InsightItem[] {
  const vehicle = kind === "vehicle";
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
    const against = `${formatKm(s.current.distanceKm)} ${phrase} against a usual ${formatKm(usual)}.`;
    if (ratio <= 0.6) {
      items.push({
        id: "usage-drop", tone: "engage", title: `Usage is ${Math.round((1 - ratio) * 100)}% below the usual`, detail: `${against} ${vehicle ? "If the vehicle is parked for long, check the battery and tyre pressure before the next trip." : "If this was planned time off, no action is needed."}`,
      });
    }
    else if (ratio >= 1.4) {
      items.push({
        id: "usage-spike", tone: "engage", title: `Usage is ${Math.round((ratio - 1) * 100)}% above the usual`, detail: `${against} ${vehicle ? "At this rate the next service will come round sooner; consider booking it early." : "Heavier weeks raise fatigue risk; build in extra rest."}`,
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
        id: "busiest-day", tone: "engage", title: `${WEEKDAYS[busiest]} is usually the busiest day`, detail: `${Math.round(share * 100)}% of distance over the last eight weeks fell on ${WEEKDAYS[busiest]}s. ${vehicle ? "Check fuel, tyres and fluids the day before." : "Plan fuel stops and rest ahead of it."}`,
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
        id: "quiet", tone: "engage", title: `No trips for ${idle} days`, detail: `The last recorded trip was on ${longDate(new Date(`${last.date}T12:00:00`))}. ${vehicle ? "Confirm the tracking device is still powered if the vehicle has been in use." : "Insights will resume with the next trip."}`,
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

// ─── Vehicle Insights story (the design's glance card and highlight lists) ─

export type VehicleSignal = {
  id: "in-use" | "idling" | "trip-length" | "speed" | "engine-hours" | "night" | "workload";
  tone: "good" | "watch";
  title: string;
  detail: string;
};

/** What the previous window is called next to a figure. */
export const PERIOD_BEFORE: Record<InsightPeriod, string> = {
  day: "yesterday", week: "the same days last week", month: "the same days last month",
};

/**
 * Each usage check as a good sign or one to watch; every check has both sides so a
 * problem is never left out. Empty when nothing was recorded.
 */
export function vehicleSignals(s: InsightSummary, vehicles = 1): VehicleSignal[] {
  const {
    current: c, period, distanceChangePct,
  } = s;
  if (c.trips === 0)
    return [];
  const u = usageOf(
    c,
    s.spanDays,
    vehicles,
  );
  const fleet = vehicles > 1;
  const subject = fleet ? "Your vehicles" : "This vehicle";
  const when = PERIOD_PHRASE[period];
  const out: VehicleSignal[] = [];

  out.push(u.utilisationPct >= 60
    ? {
        id: "in-use", tone: "good", title: fleet ? "Vehicles on the road regularly" : "On the road regularly", detail: fleet ? `Most of your vehicles made trips ${when}, so the work is being shared.` : `This vehicle made trips on most days ${when}.`,
      }
    : {
        id: "in-use", tone: "watch", title: fleet ? "Vehicles sitting parked" : "Sitting parked", detail: `${fleet ? "Many of your vehicles went without a trip" : "This vehicle had few days with a trip"} ${when}. Long spells parked drain the battery and flat-spot tyres.`,
      });

  if (u.idlePct != null) {
    out.push(u.idlePct < 15
      ? {
          id: "idling", tone: "good", title: `Low engine idling: ${u.idlePct}%`, detail: `${subject} spent almost all engine time moving, which keeps fuel use down.`,
        }
      : {
          id: "idling", tone: "watch", title: `High engine idling: ${u.idlePct}%`, detail: `${formatMinutes(c.idleMinutes)} with the engine on while stationary. Idling burns fuel and adds engine hours without covering distance.`,
        });
  }

  if (u.avgTripKm != null) {
    out.push(u.avgTripKm >= 10
      ? {
          id: "trip-length", tone: "good", title: `Healthy trip length: ${formatKm(u.avgTripKm)} on average`, detail: "Trips are long enough for the engine to reach working temperature and the battery to recharge.",
        }
      : {
          id: "trip-length", tone: "watch", title: `Mostly short trips: ${formatKm(u.avgTripKm)} on average`, detail: "Short runs stop the engine warming up fully and drain the battery. Combine nearby trips where possible.",
        });
  }

  if (u.avgSpeedKmh != null) {
    out.push(u.avgSpeedKmh > 80
      ? {
          id: "speed", tone: "watch", title: `High running speed: ${u.avgSpeedKmh} km/h on average`, detail: "Sustained high speed raises fuel use and tyre heat. Check tyre pressure and tread more often.",
        }
      : u.avgSpeedKmh < 20
        ? {
            id: "speed", tone: "watch", title: `Stop-start running: ${u.avgSpeedKmh} km/h on average`, detail: "Slow, congested running wears the clutch and brakes faster and uses more fuel per kilometre.",
          }
        : {
            id: "speed", tone: "good", title: `Steady running speed: ${u.avgSpeedKmh} km/h on average`, detail: "A moderate average speed is easier on fuel, tyres and brakes.",
          });
  }

  const hoursPerDay = c.activeUnitDays > 0 ? u.engineMinutes / c.activeUnitDays / 60 : 0;
  const perDay = `${Math.round(hoursPerDay * 10) / 10} hours ${fleet ? "per vehicle " : ""}on each day in use`;
  out.push(hoursPerDay > 10
    ? {
        id: "engine-hours", tone: "watch", title: "Long engine hours", detail: `The engine ran ${perDay}. Check oil and coolant levels more often, and expect the next service sooner.`,
      }
    : {
        id: "engine-hours", tone: "good", title: "Engine hours within a normal working day", detail: `The engine ran ${perDay}.`,
      });

  const nightPct = Math.round(c.nightTrips / c.trips * 100);
  out.push(nightPct >= 30
    ? {
        id: "night", tone: "watch", title: `Heavy night use: ${nightPct}% of trips`, detail: `Check headlights, brake lights and reflectors on ${fleet ? "these vehicles" : "this vehicle"} regularly.`,
      }
    : {
        id: "night", tone: "good", title: `Mostly daytime running: ${nightPct}% of trips at night`, detail: "Daytime use puts less strain on lights and the battery.",
      });

  if (distanceChangePct != null) {
    const before = PERIOD_BEFORE[period];
    out.push(distanceChangePct >= 40
      ? {
          id: "workload", tone: "watch", title: `Workload up ${distanceChangePct}%`, detail: `${formatKm(c.distanceKm)} covered ${when}, well above ${before}. Service and tyre checks will come round sooner.`,
        }
      : distanceChangePct <= -40
        ? {
            id: "workload", tone: "watch", title: `Workload down ${Math.abs(distanceChangePct)}%`, detail: `${formatKm(c.distanceKm)} covered ${when}, well below ${before}. Confirm ${fleet ? "the vehicles are" : "the vehicle is"} available and the tracking device is powered.`,
          }
        : {
            id: "workload", tone: "good", title: "Steady workload", detail: `${formatKm(c.distanceKm)} covered ${when}, within ${Math.abs(distanceChangePct)}% of ${before}.`,
          });
  }
  return out;
}

/** The glance card's headline and the activity behind it. */
export function vehicleHeadline(s: InsightSummary, good: number, watch: number) {
  const {
    current: c, period, distanceChangePct,
  } = s;
  const when = PERIOD_PHRASE[period];
  if (c.trips === 0) {
    return {
      title: `No trips recorded ${when}`, detail: "Insights appear here as soon as a trip is recorded.",
    };
  }
  const title = watch === 0
    ? `Activity looks healthy ${when}`
    : good > watch
      ? `A good ${PERIOD_NOUN[period]}, with ${plural(
        watch,
        "thing",
      )} to look at`
      : `${plural(
        watch,
        "thing",
      )} ${watch === 1 ? "needs" : "need"} your attention ${when}`;
  const change = !distanceChangePct
    ? ""
    : `, ${Math.abs(distanceChangePct)}% ${distanceChangePct > 0 ? "more" : "less"} distance than ${PERIOD_BEFORE[period]}`;
  const days = period === "day"
    ? ""
    : ` on ${plural(
      c.activeDays,
      "day",
    )}`;
  return {
    title, detail: `${formatKm(c.distanceKm)} covered across ${plural(
      c.trips,
      "trip",
    )}${days}${change}.`,
  };
}

export type PeriodComparison = {
  id: "distance" | "trips" | "engine" | "idle";
  label: string;
  now: string;
  /** The previous window's figure; null when it had no distance and no idle time. */
  before: string | null;
  /** Signed change; null when there is nothing to compare with. */
  change: number | null;
  unit: "%" | "";
  /** Whether the change is welcome; null when neither good nor bad, or flat. */
  good: boolean | null;
};

/** The glance card's four figures beside the previous window. Only more idling is bad. */
export function vehicleComparisons(s: InsightSummary): PeriodComparison[] {
  const {
    current: c, previous: p,
  } = s;
  const had = p.distanceKm > 0 || p.idleMinutes > 0;
  // `|| 0` turns a rounded -0 into 0 so a flat figure never reads "-0%".
  const pct = (now: number, before: number) => (had && before > 0 ? Math.round((now - before) / before * 100) || 0 : null);
  const row = (id: PeriodComparison["id"], label: string, now: string, before: string, change: number | null, unit: PeriodComparison["unit"], higherIsBetter: boolean | null): PeriodComparison => ({
    id,
    label,
    now,
    before: had ? before : null,
    change,
    unit,
    good: change == null || change === 0 || higherIsBetter == null ? null : (change > 0) === higherIsBetter,
  });
  const engineNow = c.drivingMinutes + c.idleMinutes;
  const engineBefore = p.drivingMinutes + p.idleMinutes;
  return [
    row(
      "distance",
      "Total Distance Covered",
      formatKm(c.distanceKm),
      formatKm(p.distanceKm),
      pct(
        c.distanceKm,
        p.distanceKm,
      ),
      "%",
      null,
    ),
    row(
      "trips",
      "Total Trips Completed",
      c.trips.toLocaleString("en-NG"),
      p.trips.toLocaleString("en-NG"),
      had ? c.trips - p.trips : null,
      "",
      null,
    ),
    row(
      "engine",
      "Total Engine Hours",
      formatMinutes(engineNow),
      formatMinutes(engineBefore),
      pct(
        engineNow,
        engineBefore,
      ),
      "%",
      null,
    ),
    row(
      "idle",
      "Total Idle Time",
      formatMinutes(c.idleMinutes),
      formatMinutes(p.idleMinutes),
      pct(
        c.idleMinutes,
        p.idleMinutes,
      ),
      "%",
      false,
    ),
  ];
}
