import type { InsightDay } from "./vehicleInsights";
import { isoDay } from "./vehicleInsights";

// The design app's seeded demo history (its `tpe`), kept as a test fixture so the
// ported maths can be checked against what the design shows. Not used by the app.

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(
      h,
      16777619,
    );
  }
  return h >>> 0;
}
const rand = (key: string) => hash(key) % 1e5 / 1e5;
function addDays(d: Date, n: number) {
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + n,
  );
}

export function demoHistory(id: string, now = new Date(), days = 180): InsightDay[] {
  const baseKm = 60 + rand(`${id}:km`) * 190;
  const busy = Math.floor(rand(`${id}:busy`) * 6) + 1;
  const off = (busy + 3) % 7;
  const risk = 0.15 + rand(`${id}:risk`) ** 2 * 1.8;
  const rates = {
    harshBraking: 0.6 * risk * (0.5 + rand(`${id}:b`)),
    harshAcceleration: 0.45 * risk * (0.5 + rand(`${id}:a`)),
    harshCornering: 0.3 * risk * (0.5 + rand(`${id}:c`)),
    overspeeding: 0.5 * risk * (0.5 + rand(`${id}:s`)),
  };
  const drift = rand(`${id}:drift`) * 2 - 1;
  const idle = 0.06 + rand(`${id}:idle`) * 0.16;
  const night = rand(`${id}:night`) * 0.4;
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const out: InsightDay[] = [];
  for (let m = days - 1; m >= 0; m--) {
    const day = addDays(
      today,
      -m,
    );
    const key = `${id}:${isoDay(day)}`;
    const weekday = day.getDay();
    if (weekday === off || rand(`${key}:off`) < 0.08) {
      out.push({
        date: isoDay(day), distanceKm: 0, drivingMinutes: 0, idleMinutes: 0, trips: 0, nightTrips: 0, harshBraking: 0, harshAcceleration: 0, harshCornering: 0, overspeeding: 0,
      });
      continue;
    }
    const km = Math.round(baseKm * (weekday === busy ? 1.7 : 1) * (0.7 + rand(`${key}:d`) * 0.6));
    const driving = Math.round(km / (38 + rand(`${key}:v`) * 14) * 60);
    const trips = Math.max(
      1,
      Math.round(km / (22 + rand(`${key}:t`) * 20)),
    );
    const age = m / days;
    const week = Math.floor(m / 7);
    const factor = (1 + drift * 0.8 * (age - 0.5) * 2) * (0.45 + rand(`${id}:w${week}`) * 1.1);
    const count = (k: keyof typeof rates) => {
      const expected = km / 100 * rates[k] * Math.max(
        0.1,
        factor,
      );
      return Math.floor(expected) + (rand(`${key}:${k}`) < expected % 1 ? 1 : 0);
    };
    out.push({
      date: isoDay(day),
      distanceKm: km,
      drivingMinutes: driving,
      idleMinutes: Math.round(driving * idle / (1 - idle)),
      trips,
      nightTrips: Math.round(trips * night * rand(`${key}:n`) * 2),
      harshBraking: count("harshBraking"),
      harshAcceleration: count("harshAcceleration"),
      harshCornering: count("harshCornering"),
      overspeeding: count("overspeeding"),
    });
  }
  return out;
}
