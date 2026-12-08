import {
  describe, expect, it,
} from "vitest";
import {
  daysOfPeriod, hoursOfSlots, periodOfDays, slotsOfHours, TIME_SLOTS,
} from "./workSchedule";

describe(
  "work schedule",
  () => {
    it(
      "maps preferred periods to days and back",
      () => {
        expect(daysOfPeriod("weekdays")).toEqual([
          "Mon",
          "Tue",
          "Wed",
          "Thu",
          "Fri",
        ]);
        expect(periodOfDays([
          "Sun",
          "Sat",
        ])).toBe("weekends");
        expect(periodOfDays(daysOfPeriod("all_days"))).toBe("all_days");
        expect(periodOfDays([
          "Mon",
          "Wed",
        ])).toBeNull();
        expect(periodOfDays([])).toBeNull();
      },
    );

    it(
      "shows the slots that overlap the working hours",
      () => {
        expect(slotsOfHours({
          start: "08:00", end: "18:00",
        })).toEqual(TIME_SLOTS);
        expect(slotsOfHours({
          start: "09:00", end: "12:00",
        })).toEqual([
          "08:00 - 10:00",
          "10:00 - 12:00",
        ]);
      },
    );

    it(
      "turns a run of slots into one span of hours",
      () => {
        expect(hoursOfSlots([
          "12:00 - 14:00",
          "10:00 - 12:00",
        ])).toEqual({
          start: "10:00", end: "14:00",
        });
        expect(hoursOfSlots([
          "08:00 - 10:00",
          "12:00 - 14:00",
        ])).toBeNull();
        expect(hoursOfSlots([])).toBeNull();
      },
    );
  },
);
