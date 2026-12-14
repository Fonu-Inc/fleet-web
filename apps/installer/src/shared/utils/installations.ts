import type {
  Installation, Installer, JobStatus,
} from "@/shared/utils/partnerDemoSeed";
import {
  daysUntil, formatDayMonthYear,
} from "@truckmoov/app-core/utils/time-utils";

/** How a job status reads to the partner ("Offered" is still "Scheduled" to them). */
export const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  "Unassigned": "Unassigned",
  "Offered": "Scheduled",
  "Scheduled": "Scheduled",
  "On the Way": "On the Way",
  "In Progress": "In Progress",
  "Overdue": "Overdue",
  "Issue Reported": "Issue Reported",
  "Completed": "Completed",
  "Cancelled": "Cancelled",
};

/** Statuses folded together for counting and filtering ("Offered" and "On the Way" count as "Scheduled"). */
export const jobStatusGroup = (status: JobStatus): JobStatus => (status === "Offered" || status === "On the Way" ? "Scheduled" : status);

/** Status order of the dashboard's Installation Overview bars. */
export const JOB_STATUS_ORDER: JobStatus[] = [
  "Unassigned",
  "Scheduled",
  "In Progress",
  "Overdue",
  "Issue Reported",
  "Completed",
  "Cancelled",
];

/** API statuses of jobs under Active Installations: the server's active set. */
export const ACTIVE_JOB_API_STATUSES = [
  "assigned",
  "scheduled",
  "in_progress",
  "overdue",
  "issue_reported",
] as const;

/** Jobs shown under Active Installations. */
export function isActiveJob(job: Installation) {
  return [
    "Offered",
    "Scheduled",
    "In Progress",
    "Overdue",
    "Issue Reported",
  ].includes(job.status);
}

/** "07 Dec 2026, 08:00 - 12:00" in Lagos time. */
export const jobScheduleLabel = (job: Installation) => `${formatDayMonthYear(job.date)}, ${job.slot}`;

/** Booked between today and seven days from now. */
export function scheduledWithinWeek(job: Installation) {
  const days = daysUntil(job.date);
  return days !== null && days >= 0 && days <= 7;
}

export type WaitlistJobStatus = "Awaiting Assignment" | "Requires Attention";

/** An unassigned job needs attention when no active installer covers its state. */
export function waitlistJobStatus(job: Installation, installers: Installer[]): WaitlistJobStatus {
  const state = job.state.trim().toLowerCase();
  return installers.some(i => i.status === "Active" && i.serviceAreas.some(a => a.trim().toLowerCase() === state))
    ? "Awaiting Assignment"
    : "Requires Attention";
}

/** What went wrong with a job that requires attention, and what the partner can do about it. */
export function attentionHelp(job: Installation) {
  if (job.status === "Overdue") {
    return {
      problem: "The booked time has passed and the installation has not been completed.",
      solution: "Contact the assigned installer to finish the job or agree a new date with the customer.",
    };
  }
  if (job.status === "Issue Reported") {
    return {
      problem: job.problem || "The installer reported an issue on this installation.",
      solution: "Review the issue with the assigned installer and complete the outstanding installation checks.",
    };
  }
  const place = [
    job.city,
    job.state,
  ].filter(Boolean).join(", ");
  return {
    problem: `No active installer covers this location${place ? ` (${place})` : ""}.`,
    solution: `Add ${job.state || "this state"} to an active installer's service areas, or invite a new installer there, so the system can assign the job.`,
  };
}
