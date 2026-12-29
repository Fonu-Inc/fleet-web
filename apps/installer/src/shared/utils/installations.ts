import type { Installation, JobStatus } from "@/shared/utils/partnerDemoSeed";
import type { InstallationAttentionReason } from "@truckmoov/api/auth";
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

/** An unassigned job needs attention once the system says it could not find an installer. */
export function waitlistJobStatus(job: Installation): WaitlistJobStatus {
  return job.attentionReason ? "Requires Attention" : "Awaiting Assignment";
}

const ATTENTION_HELP: Record<InstallationAttentionReason, { problem: string; solution: string }> = {
  no_ready_installer: {
    problem: "None of your installers is ready to take jobs yet.",
    solution: "Finish verifying an installer, or choose one for this job.",
  },
  no_installer_in_area: {
    problem: "None of your installers covers this location",
    solution: "Add this state to an installer's service areas, invite an installer there, or choose one for this job.",
  },
  no_free_installer: {
    problem: "Every installer in the area was busy, fully booked or said no.",
    solution: "Choose an installer for this job.",
  },
};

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
  if (!job.attentionReason)
    return null;
  const help = ATTENTION_HELP[job.attentionReason];
  if (job.attentionReason !== "no_installer_in_area")
    return help;
  const place = [
    job.city,
    job.state,
  ].filter(Boolean).join(", ");
  return {
    ...help, problem: `${help.problem}${place ? ` (${place})` : ""}.`,
  };
}
