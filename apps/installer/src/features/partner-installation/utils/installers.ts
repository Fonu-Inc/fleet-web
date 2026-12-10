import type {
  Installation, Installer, JobStatus,
} from "@/shared/utils/partnerDemoSeed";

export const WORKING_DAYS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
];

export const TIME_SLOTS = [
  "08:00 - 10:00",
  "10:00 - 12:00",
  "12:00 - 14:00",
  "14:00 - 16:00",
  "16:00 - 18:00",
];

export const INSTALLER_CAPABILITIES = [
  "Tracker installation & wiring",
  "SIM installation & activation",
  "Device configuration & provisioning",
  "Fuel sensor installation & calibration",
  "Camera & accessory installation",
  "Diagnostics, repairs & troubleshooting",
  "Device replacement & de-installation",
  "On-site customer training & handover",
];

/** Column headers, spelled as the design spells them ("KYC STAUS" included). */
export const INSTALLER_COLUMNS = [
  "Installer Name",
  "Email",
  "Phone Number",
  "Location/Coverage",
  "KYC STAUS",
  "Status",
  "Current Job",
  "Completed Job",
  "Average Rating",
  "Date Added",
];

const CURRENT_JOB_STATUSES: JobStatus[] = [
  "Offered",
  "Scheduled",
  "In Progress",
  "Overdue",
  "Issue Reported",
];

/** An installer has finished KYC unless they are still only invited. */
export const kycStatus = (i: Installer): "Completed" | "Incomplete" => (i.kycCompleted ?? i.status !== "Invited") ? "Completed" : "Incomplete";

export const kycDone = (i: Installer) => kycStatus(i) === "Completed";

export const currentJobCount = (installerId: string, jobs: Installation[]) => jobs.filter(j => j.installerId === installerId && CURRENT_JOB_STATUSES.includes(j.status)).length;

export function coverageLabel(i: Installer) {
  return [
    i.cities.join(", "),
    i.states.join(", "),
  ].filter(Boolean).join(" · ");
}

export function ratingLabel(i: Installer) {
  if (!kycDone(i))
    return "—";
  return i.rating ? `${i.rating.toFixed(1)} / 5` : "No ratings yet";
}

export function initialsOf(name: string) {
  return name.split(/\s+/).map(w => w[0]).join("").slice(
    0,
    2,
  ).toUpperCase();
}
