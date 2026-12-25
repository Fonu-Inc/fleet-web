import type {
  InstallerCapability, SystemInstallerReportReason,
} from "@truckmoov/api/auth";
import type { PartnerInstallerReport } from "@truckmoov/api/auth/device-partner";
import type {
  Installation, Installer, JobStatus,
} from "@/shared/utils/partnerDemoSeed";

const CAPABILITY_LABELS: Record<InstallerCapability, string> = {
  tracker_installation_wiring: "Tracker installation & wiring",
  sim_installation_activation: "SIM installation & activation",
  device_configuration_provisioning: "Device configuration & provisioning",
  fuel_sensor_installation_calibration: "Fuel sensor installation & calibration",
  camera_accessory_installation: "Camera & accessory installation",
  diagnostics_repairs_troubleshooting: "Diagnostics, repairs & troubleshooting",
  device_replacement_deinstallation: "Device replacement & de-installation",
  onsite_customer_training_handover: "On-site customer training & handover",
};

export const INSTALLER_CAPABILITIES = Object.values(CAPABILITY_LABELS);

export const capabilityLabel = (value: string) => CAPABILITY_LABELS[value as InstallerCapability] ?? value;
export const capabilityValue = (label: string) => (Object.keys(CAPABILITY_LABELS) as InstallerCapability[]).find(k => CAPABILITY_LABELS[k] === label) as InstallerCapability;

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

export const REPORT_REASON_LABEL: Record<SystemInstallerReportReason, string> = {
  no_show: "No-show",
  late: "Late arrival",
  poor_workmanship: "Poor workmanship",
  misconduct: "Misconduct",
  damaged_vehicle: "Damaged vehicle",
  other: "Other",
};

/** How long the Acknowledged tag stays beside the status after the partner acknowledges. */
export const ACKNOWLEDGED_TAG_MS = 5 * 60 * 1000;

/** Reported until every report is acknowledged, then Acknowledged for five minutes after the latest one, then none. */
export function installerReportState(
  reports: Pick<PartnerInstallerReport, "installerId" | "acknowledgedAt">[],
  installerId: string,
  now = Date.now(),
): "Reported" | "Acknowledged" | undefined {
  const own = reports.filter(r => r.installerId === installerId);
  if (!own.length)
    return undefined;
  if (own.some(r => !r.acknowledgedAt))
    return "Reported";
  const latest = Math.max(...own.map(r => new Date(r.acknowledgedAt as string).getTime()));
  return now - latest < ACKNOWLEDGED_TAG_MS ? "Acknowledged" : undefined;
}
