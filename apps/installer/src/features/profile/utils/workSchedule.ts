import type { InstallerWorkPreferences } from "@truckmoov/api/auth";

/**
 * The design's Work Preferences ask for working days and time slots; the installer API stores a
 * preferred period (weekdays, weekends or every day) and one span of working hours. These convert
 * between the two. ponytail: only the day sets and slot runs the API can hold are saved; save the
 * picks as they are once the work-preferences API takes days and slots.
 */

type Period = InstallerWorkPreferences["preferredPeriods"];
type Hours = InstallerWorkPreferences["workingHours"];

/** The design app's working days, in week order. */
export const WORKING_DAYS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
];

/** The design app's bookable time slots, in day order. */
export const TIME_SLOTS = [
  "08:00 - 10:00",
  "10:00 - 12:00",
  "12:00 - 14:00",
  "14:00 - 16:00",
  "16:00 - 18:00",
];

const PERIOD_DAYS: Record<Period, string[]> = {
  weekdays: WORKING_DAYS.slice(
    0,
    5,
  ),
  weekends: WORKING_DAYS.slice(5),
  all_days: WORKING_DAYS,
};

export function daysOfPeriod(period: Period) {
  return PERIOD_DAYS[period];
}

/** The period these days make up, or null when the API cannot store them. */
export function periodOfDays(days: string[]): Period | null {
  const picked = new Set(days);
  const match = (Object.keys(PERIOD_DAYS) as Period[]).find(p => PERIOD_DAYS[p].length === picked.size && PERIOD_DAYS[p].every(d => picked.has(d)));
  return match ?? null;
}

function bounds(slot: string) {
  const [
    start,
    end,
  ] = slot.split(" - ");
  return {
    start, end,
  };
}

/** The slots that overlap the working hours. Zero-padded HH:MM compares correctly as a string. */
export function slotsOfHours(hours: Hours) {
  return TIME_SLOTS.filter((slot) => {
    const b = bounds(slot);
    return b.start < hours.end && b.end > hours.start;
  });
}

/** One span from the first picked slot to the last, or null when none is picked or they have a gap. */
export function hoursOfSlots(slots: string[]): Hours | null {
  const picked = TIME_SLOTS.map((slot, i) => (slots.includes(slot) ? i : -1)).filter(i => i >= 0);
  if (!picked.length || picked.some((i, n) => n > 0 && i !== picked[n - 1] + 1))
    return null;
  return {
    start: bounds(TIME_SLOTS[picked[0]]).start,
    end: bounds(TIME_SLOTS[picked[picked.length - 1]]).end,
  };
}
