import type {
  Installation, Installer, JobStatus, WaitlistEntry,
} from "@/shared/utils/partnerDemoSeed";
import { formatDayMonthYear } from "@truckmoov/app-core/utils/time-utils";

/** How a job status reads to the partner ("Offered" is still "Scheduled" to them). */
export const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  "Unassigned": "Unassigned",
  "Offered": "Scheduled",
  "Scheduled": "Scheduled",
  "In Progress": "In Progress",
  "Problem": "Needs Attention",
  "Done": "Completed",
};

/** Statuses folded together for counting and filtering ("Offered" counts as "Scheduled"). */
export const jobStatusGroup = (status: JobStatus): JobStatus => (status === "Offered" ? "Scheduled" : status);

/** Status order of the dashboard's Installation Overview bars. */
export const JOB_STATUS_ORDER: JobStatus[] = [
  "Unassigned",
  "Offered",
  "Scheduled",
  "In Progress",
  "Problem",
  "Done",
];

/** Jobs shown under Active Installations. */
export function isActiveJob(job: Installation) {
  return [
    "Offered",
    "Scheduled",
    "In Progress",
  ].includes(job.status);
}

/** Devices on a job: the reserved IMEIs, or one per vehicle until they are reserved. */
export const jobDeviceCount = (job: Installation) => job.imeis.length || job.vehicles.length;

/** "07 Dec 2026, 08:00 - 10:00". */
export const jobScheduleLabel = (job: Installation) => `${formatDayMonthYear(job.date)}, ${job.slot}`;

/** 1-based place in the queue among entries still waiting, or null once fully allocated. */
export function waitlistPosition(entries: WaitlistEntry[], id: string): number | null {
  const index = entries
    .filter(e => e.allocated < e.quantity)
    .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
    .findIndex(e => e.id === id);
  return index < 0 ? null : index + 1;
}

/** The waitlist status pill for an entry. */
export function waitlistStatus(entry: WaitlistEntry): "Allocated" | "Partly Allocated" | "Waiting" {
  if (entry.allocated >= entry.quantity)
    return "Allocated";
  return entry.allocated ? "Partly Allocated" : "Waiting";
}

/** Jobs on the Installation Waitlist: nobody assigned yet, or flagged with a problem. */
export const isWaitlistedJob = (job: Installation) => job.status === "Unassigned" || job.status === "Problem";

export type WaitlistJobStatus = "Awaiting Assignment" | "Requires Attention";

/** A waitlisted job needs attention when it has a problem or no active installer covers its city. */
export function waitlistJobStatus(job: Installation, installers: Installer[]): WaitlistJobStatus {
  if (job.status === "Problem")
    return "Requires Attention";
  return installers.some(i => i.status === "Active" && i.cities.includes(job.city)) ? "Awaiting Assignment" : "Requires Attention";
}

/** What went wrong with a job that requires attention, and what the partner can do about it. */
export function attentionHelp(job: Installation) {
  if (job.status === "Problem") {
    return {
      problem: job.problem || "This installation needs attention. No further issue details have been recorded.",
      solution: "Contact the assigned installer to review the issue and complete the outstanding installation checks.",
    };
  }
  const place = [
    job.city,
    job.state,
  ].filter(Boolean).join(", ");
  return {
    problem: `No installer is currently available for this location${place ? ` (${place})` : ""}.`,
    solution: `Edit an active installer's details to cover ${job.city || "this location"}, or invite a new installer there, so the system can assign the job.`,
  };
}

/** Devices confirmed so far, from the job's progress percentage. */
export function confirmedDevices(progress: number, total: number) {
  return Math.min(
    total,
    Math.max(
      0,
      Math.round(progress / 100 * total),
    ),
  );
}

/** When the installer started the job, from its log. */
export const jobStartedAt = (job: Installation) => job.logs.find(l => /^Job started/i.test(l.text))?.at;

/** When a finished job was completed: its last log entry. */
export const jobCompletedAt = (job: Installation) => (job.status === "Done" && job.logs.length ? job.logs[job.logs.length - 1].at : undefined);
