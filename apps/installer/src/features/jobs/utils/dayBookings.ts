import type { InstallerJobListItem } from "@truckmoov/api/auth";
import {
  formatPatternInTimezone,
  formatTime12InTimezone,
} from "@truckmoov/app-core/utils/time-utils";

/** The booked Lagos day, "YYYY-MM-DD", whatever zone the installer reads times in. */
export function lagosDay(scheduledAt: string) {
  return formatPatternInTimezone(
    scheduledAt,
    "yyyy-MM-dd",
    "Africa/Lagos",
  );
}

/** What the installer already has on an offer's day. `short` leaves out which job it is. */
export function dayNote(booked: InstallerJobListItem[], scheduledAt: string, zone: string, short = false) {
  const day = lagosDay(scheduledAt);
  const jobs = booked.filter(j => j.scheduledDate === day);
  if (!jobs.length)
    return "You are free that day";
  if (jobs.length > 1)
    return `You have ${jobs.length} jobs that day`;
  if (short)
    return "You have a job that day";
  const which = [
    jobs[0].companyName,
    formatTime12InTimezone(
      jobs[0].scheduledAt,
      zone,
    ),
  ].filter(Boolean).join(", ");
  return `You have a job that day: ${which}`;
}
