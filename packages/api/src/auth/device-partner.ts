import { keepPreviousData, queryOptions, useMutation } from "@tanstack/react-query";
import { useAuthStore } from "../lib/auth-store";
import { axiosInstance } from "../lib/axios-instance";
import { queryClient } from "../lib/query-client";
import type { ServerResponse } from "../lib/types";
import type { StockOffer, StockWaitlistRow } from "./device-stock";
import type {
  AuthSession, InstallerJobStatus, SessionTimeoutMinutes, SupportTicketPriority, SystemInstallationJob, SystemInstallationJobDetail,
  InstallerCapability, SystemInstallationJobsQuery, SystemInstaller, SystemInstallerKycStatus, SystemInstallerReport, SystemInstallerStatus,
  TicketFile, TicketHistoryEvent, TicketMessage,
} from "./types";
import type { INSTALLER_KYC_TIME_SLOTS, INSTALLER_KYC_WORKING_DAYS } from "./installer-kyc";

/*
 * Device partners (services-ts e394cb24). A partner signs in through the installer portal
 * (`useInstallerLogin`) with role DEVICE_PARTNER. Until its KYC is verified only get-started,
 * profile and KYC answer; every other partner route answers 404 on purpose.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export type DevicePartnerStatus = "invited" | "active" | "suspended" | "terminated";
export type KycStatus = SystemInstallerKycStatus;
export type PartnerModelStatus = "waiting" | "approved" | "rejected";
export type PartnerUnitState = "pending" | "available" | "held" | "deployed" | "unavailable" | "rejected";
export type RestockStatus = "pending" | "approved" | "rejected";
export const PARTNER_MODEL_FEATURES = ["obd", "fuel_monitoring", "sos", "immobiliser", "can_bus", "temperature_sensor", "bluetooth"] as const;
export type PartnerModelFeature = (typeof PARTNER_MODEL_FEATURES)[number];
export const PARTNER_KYC_DOCUMENTS = ["certificate_of_incorporation", "proof_of_address", "contact_id", "tin_certificate"] as const;
export type PartnerKycDocumentType = (typeof PARTNER_KYC_DOCUMENTS)[number];

export type DevicePartner = {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phoneNumber: string;
  status: DevicePartnerStatus;
  kycStatus: KycStatus;
  createdAt: string;
};

export type KycDocumentInfo = { fileName: string; mimeType: string; size: number; uploadedAt: string };

export type KycView = {
  status: KycStatus;
  requiredItems: number;
  completedItems: number;
  /** Required field names and document types still empty. */
  missing: string[];
  fields: Record<string, unknown>;
  documents: Record<string, KycDocumentInfo | null>;
  submittedAt: string | null;
  verifiedAt: string | null;
  decisionReason: string | null;
};

export type KycCheck = { check: string; label: string; verdict: string };
export type KycDecidedBy = { kind: "system" } | { kind: "admin"; id: string; email: string } | null;

/** The admin's KYC view (partner detail, installer KYC, both decision answers). */
export type AdminKycView = KycView & {
  /** Rejected by the automated registry checks. */
  failed: boolean;
  checks: KycCheck[];
  decidedBy: KycDecidedBy;
  decidedAt: string | null;
};

export type KycSubjectType = "partner" | "installer" | "owner_operator" | "enterprise";

export type OwnerOperatorIdCheckReason =
  | "reader_not_configured"
  | "reader_unavailable"
  | "unreadable"
  | "name_mismatch"
  | "registry_mismatch"
  | "registry_not_found"
  | "provider_unavailable"
  | "registry_unsupported"
  | "duplicate_id";

export type OwnerOperatorIdCheckStep = {
  step: "ocr" | "name_match" | "registry";
  verdict: "passed" | "failed" | "unavailable";
  summary: string;
  provider: string | null;
};

/** One ID card upload and what the checks made of it. `review`: no registry checks the type, an admin decides. */
export type OwnerOperatorIdCheckAttempt = {
  id: string;
  documentId: string;
  outcome: "passed" | "failed" | "review";
  reason: OwnerOperatorIdCheckReason | null;
  reasonLabel: string | null;
  summary: string;
  identificationType: string | null;
  /** Masked to the last four. */
  identificationNumber: string | null;
  applicantName: string;
  cardName: string | null;
  registryName: string | null;
  provider: string | null;
  steps: OwnerOperatorIdCheckStep[];
  /** False for uploads from before each attempt's file was kept. */
  hasFile: boolean;
  verifiedBy: { id: string; email: string } | null;
  verifiedAt: string | null;
  createdAt: string;
};

export type VehicleCheckStep = {
  step: "ocr" | "details_match" | "owner_match" | "expiry" | "registry";
  label: string;
  verdict: "passed" | "failed" | "unavailable" | "skipped";
  summary: string;
  provider: string | null;
};

/** One vehicle licence upload and what the checks made of it. */
export type VehicleCheckAttempt = {
  id: string;
  vehicleId: string;
  documentId: string;
  outcome: "passed" | "failed" | "review";
  reason: string | null;
  reasonLabel: string | null;
  summary: string;
  mismatchedFields: string[];
  /** As typed when the check ran. */
  registrationNumber: string;
  make: string;
  model: string;
  expectedOwner: string;
  licencePlate: string | null;
  licenceMake: string | null;
  licenceModel: string | null;
  licenceOwner: string | null;
  /** YYYY-MM-DD. */
  licenceExpiry: string | null;
  registryOwner: string | null;
  provider: string | null;
  steps: VehicleCheckStep[];
  hasFile: boolean;
  verifiedBy: { id: string; email: string } | null;
  verifiedAt: string | null;
  createdAt: string;
};

/** One vehicle's licence checks, newest first. */
export type VehicleCheckGroup = {
  vehicleId: string;
  registrationNumber: string;
  make: string;
  model: string;
  /** The attempt "Mark as Verified" applies to. */
  latestCheckId: string;
  status: KycStatus;
  attemptCount: number;
  attempts: VehicleCheckAttempt[];
};

/**
 * An applicant's upload-time checks: ID card attempts (owner operators) and each vehicle's licence attempts.
 * The latest ID card attempt's fields are spread on top when there is one.
 */
export type OwnerOperatorIdCheck = Partial<OwnerOperatorIdCheckAttempt> & {
  applicationId: string;
  applicationReference: string;
  applicantType: "owner_operator" | "enterprise";
  /** The ID card attempt "Mark as Verified" applies to. */
  latestCheckId: string | null;
  attemptCount: number;
  attempts: OwnerOperatorIdCheckAttempt[];
  vehicles: VehicleCheckGroup[];
};

/** One row of GET /auth/system/device-partners/kyc: submitted KYC only. */
export type AdminKycSubmission = {
  subjectType: KycSubjectType;
  subjectId: string;
  /** The company for a partner, the full name for an installer. */
  name: string;
  email: string | null;
  phone: string | null;
  /** The partner itself, or the installer's partner. */
  partner: { id: string; companyName: string } | null;
  status: KycStatus;
  failed: boolean;
  submittedAt: string | null;
  decidedAt: string | null;
  decidedBy: KycDecidedBy;
  decisionReason: string | null;
  checks: KycCheck[];
  /** Applicant rows only (owner operators and enterprises): their upload-time checks. */
  ownerOperator?: OwnerOperatorIdCheck;
};

export type AdminKycQuery = {
  subjectType?: KycSubjectType;
  /** One applicant's row, by application id. */
  subjectId?: string;
  /** Any of these; none means every submitted KYC. */
  statuses?: (KycStatus | "failed")[];
  /** ISO, on the submission time. */
  dateFrom?: string;
  dateTo?: string;
  /** Name, company or email. */
  search?: string;
  page?: number;
  /** Up to 100. */
  limit?: number;
};

export type PartnerProfile = DevicePartner & {
  supportEmail: string | null;
  supportPhone: string | null;
  address: string | null;
  contactFirstName: string | null;
  contactMiddleName: string | null;
  contactLastName: string | null;
  state: string | null;
  city: string | null;
  lga: string | null;
  logoUrl: string | null;
  branding: { primaryColor?: string; secondaryColor?: string; accentColor?: string } | null;
};

export type PartnerGetStarted = {
  partner: DevicePartner;
  kyc: KycView;
  /** models: an approved model; installers: an active installer; stock: any unit uploaded. */
  steps: { kyc: boolean; models: boolean; installers: boolean; stock: boolean };
  ready: boolean;
};

export const PARTNER_COMMAND_PURPOSES = [
  "server_setup", "reporting_interval", "heartbeat", "apn", "settings_read", "restart", "engine_cut", "engine_restore", "other",
] as const;
export type PartnerCommandPurpose = (typeof PARTNER_COMMAND_PURPOSES)[number];
export const REQUIRED_COMMAND_PURPOSES: PartnerCommandPurpose[] = ["server_setup", "reporting_interval", "heartbeat"];
export const COMMAND_PURPOSE_LABELS: Record<PartnerCommandPurpose, string> = {
  server_setup: "Server setup",
  reporting_interval: "Reporting interval",
  heartbeat: "Heartbeat",
  apn: "APN",
  settings_read: "Settings read",
  restart: "Restart",
  engine_cut: "Cut engine",
  engine_restore: "Restore engine",
  other: "Other",
};
export const LOCATION_COMMAND_ERROR = "Commands that report the tracker's location are not allowed";

/** WHERE, URL and POSITION make a tracker report where it is; the platform refuses them. */
export function isLocationCommand(text: string) {
  return /^(?:WHERE|URL|POSITION)/.test(text.replace(/\s+/g, "").toUpperCase());
}

/** Filled by the platform when the command is sent; any other placeholder is typed by the installer. */
export const PLATFORM_COMMAND_PLACEHOLDERS = [
  "{server_address}", "{server_port}", "{imei}", "{password}", "{interval_moving}", "{interval_parked}", "{heartbeat_minutes}", "{apn}",
] as const;

export type PartnerModelCommand = { name: string; command: string; purpose: PartnerCommandPurpose; description?: string };

export type PlatformValueKey = "interval_moving" | "interval_parked" | "heartbeat_minutes" | "apn";
/** A value the platform fills into a placeholder; numbers carry the recommended value and allowed range. */
export type PlatformValue = {
  key: PlatformValueKey;
  label: string;
  unit: "seconds" | "minutes" | null;
  value: number | string;
  recommended: number | string;
  min: number | null;
  max: number | null;
  /** Admin set this model's own value. */
  overridden: boolean;
};
/** null puts a value back to the recommended one. */
export type PlatformValuesInput = Partial<Record<PlatformValueKey, number | string | null>>;

const withUnit = (value: number | string, unit: PlatformValue["unit"]) => (unit ? `${value} ${unit}` : String(value));

/** "30 seconds (recommended; 10–60)", or the plain value when there is no range. */
export function platformValueText(v: PlatformValue) {
  const range = v.min != null && v.max != null ? `; ${v.min}–${v.max}` : "";
  const note = String(v.value) === String(v.recommended) ? `recommended${range}` : `recommended ${withUnit(v.recommended, v.unit)}${range}`;
  return `${withUnit(v.value, v.unit)} (${note})`;
}

/** "Recommended: 30 seconds, allowed 10–60". */
export function platformValueAdvice(v: PlatformValue) {
  const range = v.min != null && v.max != null ? `, allowed ${v.min}–${v.max}` : "";
  return `Recommended: ${withUnit(v.recommended, v.unit)}${range}`;
}

/** Why a typed value cannot be saved; null when it can. */
export function platformValueError(v: PlatformValue, typed: string) {
  const text = typed.trim();
  if (!text)
    return `Enter a value for ${v.label.toLowerCase()}`;
  if (v.unit === null)
    return null;
  const n = Number(text);
  if (!Number.isInteger(n))
    return "Enter a whole number";
  if ((v.min != null && n < v.min) || (v.max != null && n > v.max))
    return `Use between ${v.min} and ${v.max}${v.unit ? ` ${v.unit}` : ""}; we recommend ${v.recommended}`;
  return null;
}

/** Required purposes no saved command covers, in the order they are required. */
export const missingCommandPurposes = (commands: Pick<PartnerModelCommand, "purpose">[]) =>
  REQUIRED_COMMAND_PURPOSES.filter(p => !commands.some(c => c.purpose === p));

export type PartnerModel = {
  id: string;
  brand: string;
  manufacturer: string;
  model: string;
  deviceType: string;
  features: PartnerModelFeature[];
  /** Number of photos; `photoUrls` on the detail route. */
  photos: number;
  wiringNotes: string | null;
  commands: PartnerModelCommand[];
  setupSequence: string[];
  status: PartnerModelStatus;
  rejectionReason: string | null;
  version: number;
  /** The password itself never leaves the server. */
  smsPasswordSet: boolean;
  /** Changes to an approved model, waiting for admin approval as the next version. */
  pendingRevision: {
    version: number; wiringNotes: string | null; commands: PartnerModelCommand[]; setupSequence: string[];
    smsPasswordSet: boolean; submittedAt: string;
  } | null;
  revisionRejectionReason: string | null;
  missingRequiredPurposes: PartnerCommandPurpose[];
  platformValues?: PlatformValue[];
  /** Units available now; null on create/update answers. */
  available: number | null;
  sampleImei: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

export type PartnerModelDetail = PartnerModel & { photoUrls: string[] };

export type PartnerModelInput = Partial<Pick<PartnerModel, "brand" | "manufacturer" | "model" | "deviceType" | "features" | "wiringNotes" | "commands" | "setupSequence">> & {
  /** Leave out to keep the current one; "" removes it. */
  smsPassword?: string;
};

/** unavailable: faulty, suspended, decommissioned or missing from the fleet; rejected: refused by the platform. */
export type PartnerStockCounts = { pending: number; available: number; held: number; deployed: number; unavailable: number; rejected: number };

export type PartnerStock = {
  items: (PartnerStockCounts & { model: { id: string; manufacturer: string; model: string; status: PartnerModelStatus } })[];
  totals: PartnerStockCounts;
};

export type PartnerUnit = {
  id: string;
  imei: string;
  state: PartnerUnitState;
  model: { id: string; manufacturer: string; model: string };
  brand: string;
  deviceType: string;
  rejectionReason: string | null;
  /** Why the partner marked it faulty. */
  faultReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

export type Paged<T> = { items: T[]; total: number; page: number; limit: number };

/** `position`: place in the queue for this manufacturer and model, oldest first; null once nothing is waiting. */
export type PartnerWaitlistRow = Omit<StockWaitlistRow, "partners" | "supplier"> & { organisationEmail: string | null; position: number | null };
export type PartnerWaitlistDetail = PartnerWaitlistRow & {
  offers: Omit<StockOffer, "emailStatus" | "emailError">[];
  /** Paid units of this partner's stock still to reach the customer; `id` is what assign takes. */
  paidUnits: { id: string; imei: string; offerId: string }[];
};

export type PartnerUnitLock = "none" | "set_out" | "being_fitted" | "fitted";

export type PartnerOrderUnit = {
  deviceId: string;
  imei: string;
  addedAt?: string;
  lock?: PartnerUnitLock;
  swappable: boolean;
  installationStarted: boolean;
  installation?: {
    jobId: string;
    status: string;
    scheduledAt: string | null;
    timeSlot?: string | null;
    installerName: string | null;
    vehicle: { registration: string; make: string | null; model: string | null } | null;
  } | null;
};

export type PartnerOrderStatus = "new" | "in_progress" | "finished" | "transfer_failed";

/** A paid customer order; `units` are only this partner's trackers in it. */
export type PartnerOrder = {
  id: string;
  state: string;
  status?: PartnerOrderStatus;
  customer: { name: string; type?: "enterprise" | "owner_operator" | null; city?: string | null; state?: string | null };
  manufacturer: string;
  model: string;
  quantity: number;
  pickup: { id: string; name: string | null; city?: string | null; state: string | null };
  paidAt: string | null;
  allocatedAt: string | null;
  lastFittedAt?: string | null;
  transferFailedAt?: string | null;
  transferProblem?: string | null;
  units: PartnerOrderUnit[];
};

export type PartnerReplacementUnit = { deviceId: string; imei: string; addedAt: string };

export type PartnerWaitlist = {
  requests: PartnerWaitlistRow[];
  counts: { customersWaiting: number; unitsStillNeeded: number; offersAwaitingPayment: number; paidReadyToAssign: number };
};

export type PartnerDashboard = {
  installers: { total: number; active: number; invited: number; suspended: number };
  models: { approved: number; waiting: number; rejected: number };
  stock: PartnerStockCounts;
  activeJobs: number;
  waitlist: PartnerWaitlist["counts"];
  alerts: { type: "model_rejected" | "out_of_stock" | "waitlist"; modelId: string | null; message: string; createdAt: string }[];
};

export const PARTNER_DEVICE_STATUSES = ["active", "inactive", "suspended", "failed"] as const;
export type PartnerDeviceStatus = (typeof PARTNER_DEVICE_STATUSES)[number];

/** A unit now with a customer, or paid for by one whose automatic assignment failed (status failed). */
export type PartnerDevice = {
  id: string;
  imei: string;
  /** Fleet device id. */
  deviceId: string | null;
  model: { id: string; manufacturer: string; model: string };
  status: PartnerDeviceStatus;
  lifecycleStatus: string | null;
  tenant: { id: string; name: string; type: "enterprise" | "owner_operator" | null } | null;
  assignedAt: string | null;
  lastSeenAt: string | null;
  signalStrength: number | null;
  batteryLevel: number | null;
  protocol: string | null;
  firmwareVersion: string | null;
  sim: { iccid: string; msisdn: string | null; carrier: string | null; imsi: string | null; dataUsageMb: number | null; networkType: string | null; lastActiveAt: string | null } | null;
  /** The waitlist request a failed unit was paid on. */
  waitlistRequestId: string | null;
  createdAt: string;
};

export type PartnerDevicesQuery = {
  modelId?: string; search?: string; status?: PartnerDeviceStatus; tenantId?: string; seenWithinDays?: number; page?: number; limit?: number;
};
export type PartnerDevicesPage = Paged<PartnerDevice> & {
  summary: Record<"total" | PartnerDeviceStatus, number>;
  tenants: { id: string; name: string }[];
};

export type PartnerInstaller = SystemInstaller;

export type PartnerInstallersPage = Paged<PartnerInstaller> & {
  summary: { total: number; active: number; invited: number; suspended: number };
};

/** `search`: IMEI, brand, manufacturer or model; `deviceType`: exact, ignoring case. */
export type PartnerUnitsQuery = { state?: PartnerUnitState; modelId?: string; deviceType?: string; search?: string; page?: number; limit?: number };
/** `POST .../installers`. Capabilities, working days and hours are required and use the installer KYC lists. */
export type PartnerInstallerInvite = {
  firstName: string;
  middleName?: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  capabilities: InstallerCapability[];
  workingDays: (typeof INSTALLER_KYC_WORKING_DAYS)[number][];
  timeSlots: (typeof INSTALLER_KYC_TIME_SLOTS)[number][];
};
/** `PATCH .../installers/:id`: only the device partner sets an installer's schedule. */
export type PartnerInstallerSchedule = Partial<Pick<PartnerInstallerInvite, "workingDays" | "timeSlots">>;

/** A report Platform Admin sent about one of the partner's installers. */
export type PartnerInstallerReport = SystemInstallerReport;
export type PartnerInstallerReportsQuery = { installerId?: string; page?: number; limit?: number };

export type PartnerInstallersQuery = { search?: string; status?: SystemInstallerStatus; page?: number; limit?: number };
/** `status`: one or more, comma-separated. Dates are inclusive Lagos days. */
export type PartnerInstallationsQuery = Omit<SystemInstallationJobsQuery, "installerId" | "assignment">;
export type PartnerInstallationsPage = Paged<SystemInstallationJob> & { countsByStatus: Record<InstallerJobStatus, number> };

export const PARTNER_NOTIFICATION_PREFERENCES = [
  "modelDecisions", "lowStock", "stockWaitlist", "newInstallations", "requiresAttention", "installationIssues",
  "installationsCompleted", "installerVerification", "offerResponses", "support", "email", "inPlatform",
] as const;
export type PartnerNotificationPreferences = Record<(typeof PARTNER_NOTIFICATION_PREFERENCES)[number], boolean>;
export type PartnerDisplayPreferences = { timezone: string; language: "en" | "ha" | "yo" | "ig" | "pcm" };

export type PartnerNotification = { id: string; type: string; title: string; message: string; href: string; createdAt: string; read: boolean };
export type PartnerNotificationsPage = Paged<PartnerNotification> & { unread: number };

export const PARTNER_SUPPORT_CATEGORIES = {
  models_approval: "Device Models & Approval",
  stock_inventory: "Stock & Inventory",
  installers_installations: "Installers & Installations",
  sim_connectivity: "SIM & Connectivity",
  billing: "Billing & Payments",
  partner_account: "Partner Account",
  other: "Other",
} as const;
export type PartnerSupportCategory = keyof typeof PARTNER_SUPPORT_CATEGORIES;
export type PartnerTicketStatus = "open" | "in_progress" | "waiting_on_tenant" | "escalated" | "resolved" | "closed";

export type PartnerTicket = {
  id: string;
  displayId: string;
  title: string;
  description: string;
  category: PartnerSupportCategory;
  categoryLabel: string;
  issueType: string | null;
  priority: SupportTicketPriority;
  status: PartnerTicketStatus;
  statusLabel: string;
  installation: { id: string; jobNumber: string | null } | null;
  createdAt: string;
  updatedAt: string;
};
export type PartnerTicketDetail = PartnerTicket & { attachments: TicketFile[]; messages: TicketMessage[]; history: TicketHistoryEvent[] };
export type PartnerTicketsPage = Paged<PartnerTicket> & { counts: Record<"total" | PartnerTicketStatus, number> };
/** Comma-separated lists; dates are inclusive Lagos days. */
export type PartnerTicketsQuery = {
  status?: string; category?: string; priority?: string; search?: string; createdFrom?: string; createdTo?: string; page?: number; limit?: number;
};
export type CreatePartnerTicketInput = {
  title: string; description: string; category: PartnerSupportCategory; priority: SupportTicketPriority; issueType?: string; installationId?: string;
};

export type AdminDevicePartnersPage = Paged<DevicePartner> & {
  summary: { total: number; active: number; invited: number; suspended: number; terminated: number };
};
export type AdminDevicePartnersQuery = {
  search?: string; status?: DevicePartnerStatus; kycStatus?: KycStatus; dateFrom?: string; dateTo?: string; page?: number; limit?: number;
};
export type DevicePartnerDetailsInput = { fullName: string; companyName: string; email: string; phoneNumber: string };
export type AdminKycPage = Paged<AdminKycSubmission> & {
  summary: { total: number; verifying: number; manual_review: number; verified: number; rejected: number; failed: number };
};
export type AdminPartnerModel = PartnerModel & { partner: { id: string; companyName: string } };
export type AdminRestock = {
  id: string;
  partner: { id: string; companyName: string };
  partnerModelId: string;
  manufacturer: string;
  model: string;
  modelStatus: PartnerModelStatus;
  imei: string;
  status: RestockStatus;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

// ── Requests ─────────────────────────────────────────────────────────────────

const P = "/auth/installer/partner";
const A = "/auth/system/device-partners";
const id = encodeURIComponent;

async function get<T>(url: string, params?: object) {
  return (await axiosInstance.get<ServerResponse<T>>(url, { params })).data.data;
}
async function post<T>(url: string, body?: unknown) {
  return (await axiosInstance.post<ServerResponse<T>>(url, body)).data.data;
}
async function patch<T>(url: string, body: unknown) {
  return (await axiosInstance.patch<ServerResponse<T>>(url, body)).data.data;
}
async function del<T>(url: string) {
  return (await axiosInstance.delete<ServerResponse<T>>(url)).data.data;
}
async function uploadFiles<T>(url: string, files: File[], params?: object) {
  const form = new FormData();
  files.forEach(file => form.append("files", file));
  return (await axiosInstance.post<ServerResponse<T>>(url, form, { params, headers: { "Content-Type": "multipart/form-data" } })).data.data;
}
async function upload<T>(url: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return (await axiosInstance.post<ServerResponse<T>>(url, form, { headers: { "Content-Type": "multipart/form-data" } })).data.data;
}

export const partnerRequests = {
  getStarted: () => get<PartnerGetStarted>(`${P}/get-started`),
  profile: () => get<PartnerProfile>(`${P}/profile`),
  updateProfile: (body: Partial<Pick<PartnerProfile, "supportEmail" | "supportPhone" | "address" | "state" | "city" | "lga" | "branding">>) => patch<PartnerProfile>(`${P}/profile`, body),
  uploadLogo: (file: File) => upload<PartnerProfile>(`${P}/profile/logo`, file),
  kyc: () => get<KycView>(`${P}/kyc`),
  saveKyc: (fields: Record<string, unknown>) => patch<KycView>(`${P}/kyc`, fields),
  uploadKycDocument: ({ type, file }: { type: PartnerKycDocumentType; file: File }) => upload<KycView>(`${P}/kyc/documents/${id(type)}`, file),
  kycDocumentLink: (type: PartnerKycDocumentType) => get<{ url: string }>(`${P}/kyc/documents/${id(type)}`),
  submitKyc: () => post<KycView>(`${P}/kyc/submit`),
  dashboard: () => get<PartnerDashboard>(`${P}/dashboard`),
  installers: (q?: PartnerInstallersQuery) => get<PartnerInstallersPage>(`${P}/installers`, q),
  installer: (installerId: string) => get<PartnerInstaller & { kyc: KycView }>(`${P}/installers/${id(installerId)}`),
  inviteInstaller: (body: PartnerInstallerInvite) => post<SystemInstaller>(`${P}/installers`, body),
  updateInstallerSchedule: ({ id: installerId, data }: { id: string; data: PartnerInstallerSchedule }) =>
    patch<PartnerInstaller & { kyc: KycView }>(`${P}/installers/${id(installerId)}`, data),
  installerReports: (q?: PartnerInstallerReportsQuery) => get<Paged<PartnerInstallerReport>>(`${P}/installer-reports`, q),
  acknowledgeInstallerReport: (reportId: string) => post<PartnerInstallerReport>(`${P}/installer-reports/${id(reportId)}/acknowledge`),
  suspendInstaller: (installerId: string) => post<SystemInstaller>(`${P}/installers/${id(installerId)}/suspend`),
  reactivateInstaller: (installerId: string) => post<SystemInstaller>(`${P}/installers/${id(installerId)}/reactivate`),
  resendInstallerInvite: (installerId: string) => post<SystemInstaller>(`${P}/installers/${id(installerId)}/resend-invite`),
  /** platformDefaults: the recommended platform values, for a model not saved yet. */
  models: (status?: PartnerModelStatus) => get<{ items: PartnerModel[]; platformDefaults?: PlatformValue[] }>(`${P}/models`, { status }),
  model: (modelId: string) => get<PartnerModelDetail>(`${P}/models/${id(modelId)}`),
  createModel: (body: PartnerModelInput) => post<PartnerModel>(`${P}/models`, body),
  updateModel: ({ id: modelId, data }: { id: string; data: PartnerModelInput }) => patch<PartnerModel>(`${P}/models/${id(modelId)}`, data),
  addModelPhoto: ({ id: modelId, file }: { id: string; file: File }) => upload<PartnerModel>(`${P}/models/${id(modelId)}/photos`, file),
  removeModelPhoto: ({ id: modelId, index }: { id: string; index: number }) =>
    axiosInstance.delete<ServerResponse<PartnerModel>>(`${P}/models/${id(modelId)}/photos/${index}`).then(r => r.data.data),
  stock: () => get<PartnerStock>(`${P}/stock`),
  units: (q?: PartnerUnitsQuery) => get<Paged<PartnerUnit>>(`${P}/stock/units`, q),
  addStock: (rows: { modelId: string; imei: string }[]) => post<{ added: number }>(`${P}/stock`, { rows }),
  addStockCsv: (file: File) => upload<{ added: number }>(`${P}/stock/csv`, file),
  waitlist: () => get<PartnerWaitlist>(`${P}/waitlist`),
  devices: (q?: PartnerDevicesQuery) => get<PartnerDevicesPage>(`${P}/devices`, q),
  updateDevice: ({ imei, data }: { imei: string; data: { firmwareVersion?: string | null; protocol?: "tcp" | "udp" } }) =>
    patch<PartnerDevice>(`${P}/devices/${id(imei)}`, data),
  suspendDevice: ({ imei, reason }: { imei: string; reason: string }) => post<PartnerDevice>(`${P}/devices/${id(imei)}/suspend`, { reason }),
  reactivateDevice: (imei: string) => post<PartnerDevice>(`${P}/devices/${id(imei)}/reactivate`),
  markUnitFaulty: ({ imei, reason }: { imei: string; reason: string }) => post<PartnerUnit>(`${P}/stock/units/${id(imei)}/faulty`, { reason }),
  deleteModel: (modelId: string) => del<{ deleted: true }>(`${P}/models/${id(modelId)}`),
  waitlistRequest: (requestId: string) => get<PartnerWaitlistDetail>(`${P}/waitlist/${id(requestId)}`),
  orders: () => get<{ orders: PartnerOrder[]; total?: number; page?: number }>(`${P}/orders`, { page: 1, limit: 100 }),
  resendOrder: (orderId: string) => post<PartnerOrder>(`${P}/orders/${id(orderId)}/resend`),
  swapUnits: ({ orderId, swaps }: { orderId: string; swaps: { deviceId: string; replacementDeviceId: string; reason?: string }[] }) =>
    post<PartnerOrder>(`${P}/orders/${id(orderId)}/swaps`, { swaps }),
  /** Free units of the same model in this partner's stock, oldest first. */
  assignWaitlistRequest: ({ id: requestId, deviceIds }: { id: string; deviceIds: string[] }) =>
    post<PartnerWaitlistDetail>(`${P}/waitlist/${id(requestId)}/assign`, { deviceIds }),
  replacements: ({ orderId, deviceId, q }: { orderId: string; deviceId: string; q?: string }) =>
    get<{ units: PartnerReplacementUnit[]; total?: number }>(`${P}/orders/${id(orderId)}/units/${id(deviceId)}/replacements`, { ...(q ? { q } : {}), page: 1, limit: 100 }),
  swapUnit: ({ orderId, deviceId, replacementDeviceId, reason }: { orderId: string; deviceId: string; replacementDeviceId: string; reason?: string }) =>
    post<PartnerOrder>(`${P}/orders/${id(orderId)}/units/${id(deviceId)}/swap`, { replacementDeviceId, ...(reason ? { reason } : {}) }),
  installations: (q?: PartnerInstallationsQuery) => get<PartnerInstallationsPage>(`${P}/installations`, q),
  installation: (orderId: string) => get<SystemInstallationJobDetail>(`${P}/installations/${id(orderId)}`),
  assignInstallation: ({ id: orderId, installerId }: { id: string; installerId: string }) =>
    post<{ id: string; jobNumber: string; status: string; installer: { id: string; code: string; fullName: string } }>(
      `${P}/installations/${id(orderId)}/assign`,
      { installerId },
    ),
  changePassword: (body: { currentPassword: string; newPassword: string }) => post<AuthSession>(`${P}/password`, body),
  security: () => get<{ sessionTimeoutMinutes: SessionTimeoutMinutes }>(`${P}/preferences/security`),
  updateSecurity: (body: { sessionTimeoutMinutes: SessionTimeoutMinutes }) =>
    patch<{ sessionTimeoutMinutes: SessionTimeoutMinutes }>(`${P}/preferences/security`, body),
  displayPreferences: () => get<PartnerDisplayPreferences>(`${P}/preferences/display`),
  updateDisplayPreferences: (body: Partial<PartnerDisplayPreferences>) =>
    patch<PartnerDisplayPreferences>(`${P}/preferences/display`, body),
  notificationPreferences: () => get<PartnerNotificationPreferences>(`${P}/preferences/notifications`),
  updateNotificationPreferences: (body: Partial<PartnerNotificationPreferences>) =>
    patch<PartnerNotificationPreferences>(`${P}/preferences/notifications`, body),
  notifications: (q?: { unread?: boolean; page?: number; limit?: number }) => get<PartnerNotificationsPage>(`${P}/notifications`, q),
  readNotification: (notificationId: string) => post<{ read: true }>(`${P}/notifications/${id(notificationId)}/read`),
  readAllNotifications: () => post<{ read: true }>(`${P}/notifications/read-all`),
  tickets: (q?: PartnerTicketsQuery) => get<PartnerTicketsPage>(`${P}/support/tickets`, q),
  ticket: (ticketId: string) => get<PartnerTicketDetail>(`${P}/support/tickets/${id(ticketId)}`),
  createTicket: (body: CreatePartnerTicketInput) => post<PartnerTicketDetail>(`${P}/support/tickets`, body),
  replyTicket: ({ id: ticketId, message }: { id: string; message: string }) => post<PartnerTicketDetail>(`${P}/support/tickets/${id(ticketId)}/messages`, { message }),
  attachTicketFiles: ({ id: ticketId, files, messageId }: { id: string; files: File[]; messageId?: string }) =>
    uploadFiles<PartnerTicketDetail>(`${P}/support/tickets/${id(ticketId)}/attachments`, files, { messageId }),
  ticketAttachmentLink: ({ id: ticketId, attachmentId }: { id: string; attachmentId: string }) =>
    get<{ url: string }>(`${P}/support/tickets/${id(ticketId)}/attachments/${id(attachmentId)}`),
};

export const adminPartnerRequests = {
  list: (q?: AdminDevicePartnersQuery) => get<AdminDevicePartnersPage>(A, q),
  get: (partnerId: string) => get<DevicePartner & { kyc: AdminKycView; logoUrl: string | null }>(`${A}/${id(partnerId)}`),
  kyc: ({ statuses, ...q }: AdminKycQuery = {}) => get<AdminKycPage>(`${A}/kyc`, { ...q, status: statuses?.join(",") || undefined }),
  invite: (body: DevicePartnerDetailsInput) => post<DevicePartner>(A, body),
  update: ({ id: partnerId, data }: { id: string; data: Partial<DevicePartnerDetailsInput> }) => patch<DevicePartner>(`${A}/${id(partnerId)}`, data),
  suspend: (partnerId: string) => post<DevicePartner>(`${A}/${id(partnerId)}/suspend`),
  terminate: (partnerId: string) => post<DevicePartner>(`${A}/${id(partnerId)}/terminate`),
  reactivate: (partnerId: string) => post<DevicePartner>(`${A}/${id(partnerId)}/reactivate`),
  resendInvite: (partnerId: string) => post<DevicePartner>(`${A}/${id(partnerId)}/resend-invite`),
  kycDocumentLink: ({ partnerId, type }: { partnerId: string; type: string }) => get<{ url: string }>(`${A}/${id(partnerId)}/kyc/documents/${id(type)}`),
  decideKyc: ({ partnerId, approve, reason }: { partnerId: string; approve: boolean; reason?: string }) =>
    post<AdminKycView>(`${A}/${id(partnerId)}/kyc/decision`, { approve, reason }),
  models: (status?: PartnerModelStatus) => get<{ items: AdminPartnerModel[] }>(`${A}/models`, { status }),
  model: (modelId: string) => get<AdminPartnerModel & { photoUrls: string[] }>(`${A}/models/${id(modelId)}`),
  approveModel: (modelId: string) => post<PartnerModel>(`${A}/models/${id(modelId)}/approve`),
  rejectModel: ({ id: modelId, reason }: { id: string; reason: string }) => post<PartnerModel>(`${A}/models/${id(modelId)}/reject`, { reason }),
  setPlatformValues: ({ id: modelId, values }: { id: string; values: PlatformValuesInput }) =>
    patch<PartnerModel>(`/auth/system/device-models/${id(modelId)}/platform-values`, values),
  restocks: (status?: RestockStatus) => get<{ items: AdminRestock[] }>(`${A}/restocks`, { status }),
  approveRestocks: (ids: string[]) => post<{ approved: number; rejected: number }>(`${A}/restocks/approve`, { ids }),
  rejectRestocks: ({ ids, reason }: { ids: string[]; reason: string }) => post<{ rejected: number }>(`${A}/restocks/reject`, { ids, reason }),
  installerKyc: (installerId: string) => get<AdminKycView>(`${A}/installers/${id(installerId)}/kyc`),
  installerKycDocumentLink: ({ installerId, type }: { installerId: string; type: string }) =>
    get<{ url: string }>(`${A}/installers/${id(installerId)}/kyc/documents/${id(type)}`),
  verifyOwnerOperatorIdCheck: (checkId: string) => post<AdminKycSubmission>(`${A}/kyc/owner-operators/${id(checkId)}/verify`),
  ownerOperatorIdCheckFile: (checkId: string) => get<{ url: string }>(`${A}/kyc/owner-operators/checks/${id(checkId)}/file`),
  verifyVehicleCheck: (checkId: string) => post<AdminKycSubmission>(`${A}/kyc/applicants/vehicle-checks/${id(checkId)}/verify`),
  vehicleCheckFile: (checkId: string) => get<{ url: string }>(`${A}/kyc/applicants/vehicle-checks/${id(checkId)}/file`),
  decideInstallerKyc: ({ installerId, approve, reason }: { installerId: string; approve: boolean; reason?: string }) =>
    post<AdminKycView>(`${A}/installers/${id(installerId)}/kyc/decision`, { approve, reason }),
};

// ── Query keys and options ───────────────────────────────────────────────────

export const DEVICE_PARTNER_QUERY_KEY = {
  partner: ["devicePartner"],
  getStarted: ["devicePartner", "getStarted"],
  profile: ["devicePartner", "profile"],
  kyc: ["devicePartner", "kyc"],
  dashboard: ["devicePartner", "dashboard"],
  installers: (q?: PartnerInstallersQuery) => ["devicePartner", "installers", q],
  installer: (installerId: string) => ["devicePartner", "installer", installerId],
  installerReports: (q?: PartnerInstallerReportsQuery) => ["devicePartner", "installerReports", q],
  models: (status?: PartnerModelStatus) => ["devicePartner", "models", status],
  model: (modelId: string) => ["devicePartner", "model", modelId],
  stock: ["devicePartner", "stock"],
  units: (q?: PartnerUnitsQuery) => ["devicePartner", "units", q],
  devices: (q?: PartnerDevicesQuery) => ["devicePartner", "devices", q],
  orders: ["devicePartner", "orders"],
  replacements: (orderId: string, deviceId: string, q = "") => ["devicePartner", "orders", orderId, "replacements", deviceId, q] as const,
  waitlist: ["devicePartner", "waitlist"],
  waitlistRequest: (requestId: string) => ["devicePartner", "waitlist", requestId],
  security: ["devicePartner", "security"],
  displayPreferences: ["devicePartner", "displayPreferences"],
  notificationPreferences: ["devicePartner", "notificationPreferences"],
  notifications: (q?: object) => ["devicePartner", "notifications", q],
  tickets: (q?: PartnerTicketsQuery) => ["devicePartner", "tickets", q],
  ticket: (ticketId: string) => ["devicePartner", "ticket", ticketId],
  installations: (q?: PartnerInstallationsQuery) => ["devicePartner", "installations", q],
  installation: (orderId: string) => ["devicePartner", "installation", orderId],
  admin: ["systemDevicePartners"],
  adminList: (q?: object) => ["systemDevicePartners", "list", q],
  adminPartner: (partnerId: string) => ["systemDevicePartners", "partner", partnerId],
  adminKyc: (q?: AdminKycQuery) => ["systemDevicePartners", "kyc", q],
  adminModels: (status?: PartnerModelStatus) => ["systemDevicePartners", "models", status],
  adminModel: (modelId: string) => ["systemDevicePartners", "model", modelId],
  adminRestocks: (status?: RestockStatus) => ["systemDevicePartners", "restocks", status],
  adminInstallerKyc: (installerId: string) => ["systemDevicePartners", "installerKyc", installerId],
} as const;

const K = DEVICE_PARTNER_QUERY_KEY;

export const partnerGetStartedQueryOptions = () => queryOptions({ queryKey: K.getStarted, queryFn: partnerRequests.getStarted });
export const partnerProfileQueryOptions = () => queryOptions({ queryKey: K.profile, queryFn: partnerRequests.profile });
export const partnerKycQueryOptions = () => queryOptions({ queryKey: K.kyc, queryFn: partnerRequests.kyc });
export const partnerDashboardQueryOptions = () => queryOptions({ queryKey: K.dashboard, queryFn: partnerRequests.dashboard });
export const partnerInstallersQueryOptions = (q?: PartnerInstallersQuery) =>
  queryOptions({ queryKey: K.installers(q), queryFn: () => partnerRequests.installers(q) });
export const partnerInstallerQueryOptions = (installerId: string) =>
  queryOptions({ queryKey: K.installer(installerId), queryFn: () => partnerRequests.installer(installerId), enabled: !!installerId });
export const partnerInstallerReportsQueryOptions = (q?: PartnerInstallerReportsQuery) =>
  queryOptions({ queryKey: K.installerReports(q), queryFn: () => partnerRequests.installerReports(q) });
export const partnerModelsQueryOptions = (status?: PartnerModelStatus) =>
  queryOptions({ queryKey: K.models(status), queryFn: () => partnerRequests.models(status) });
export const partnerModelQueryOptions = (modelId: string) =>
  queryOptions({ queryKey: K.model(modelId), queryFn: () => partnerRequests.model(modelId), enabled: !!modelId });
export const partnerStockQueryOptions = () => queryOptions({ queryKey: K.stock, queryFn: partnerRequests.stock });
export const partnerUnitsQueryOptions = (q?: PartnerUnitsQuery) =>
  queryOptions({ queryKey: K.units(q), queryFn: () => partnerRequests.units(q), placeholderData: keepPreviousData });
export const partnerDevicesQueryOptions = (q?: PartnerDevicesQuery) =>
  queryOptions({ queryKey: K.devices(q), queryFn: () => partnerRequests.devices(q), placeholderData: keepPreviousData });
export const partnerWaitlistRequestQueryOptions = (requestId: string) =>
  queryOptions({ queryKey: K.waitlistRequest(requestId), queryFn: () => partnerRequests.waitlistRequest(requestId), enabled: !!requestId });
export const partnerSecurityQueryOptions = () => queryOptions({ queryKey: K.security, queryFn: partnerRequests.security });
export const partnerDisplayPreferencesQueryOptions = () =>
  queryOptions({ queryKey: K.displayPreferences, queryFn: partnerRequests.displayPreferences });
export const partnerNotificationPreferencesQueryOptions = () =>
  queryOptions({ queryKey: K.notificationPreferences, queryFn: partnerRequests.notificationPreferences });
export const partnerNotificationsQueryOptions = (q?: { unread?: boolean; page?: number; limit?: number }) =>
  queryOptions({ queryKey: K.notifications(q), queryFn: () => partnerRequests.notifications(q), refetchInterval: 60_000 });
export const partnerTicketsQueryOptions = (q?: PartnerTicketsQuery) =>
  queryOptions({ queryKey: K.tickets(q), queryFn: () => partnerRequests.tickets(q), placeholderData: keepPreviousData });
export const partnerTicketQueryOptions = (ticketId: string) =>
  queryOptions({ queryKey: K.ticket(ticketId), queryFn: () => partnerRequests.ticket(ticketId), enabled: !!ticketId });
export const partnerOrdersQueryOptions = () =>
  queryOptions({ queryKey: K.orders, queryFn: partnerRequests.orders, refetchInterval: 60_000 });
export const partnerReplacementsQueryOptions = (orderId: string, deviceId: string, q = "") =>
  queryOptions({
    queryKey: K.replacements(orderId, deviceId, q),
    queryFn: () => partnerRequests.replacements({ orderId, deviceId, q }),
    placeholderData: keepPreviousData,
    enabled: !!orderId && !!deviceId,
  });
export const partnerWaitlistQueryOptions = () => queryOptions({ queryKey: K.waitlist, queryFn: partnerRequests.waitlist });
export const partnerInstallationsQueryOptions = (q?: PartnerInstallationsQuery) =>
  queryOptions({ queryKey: K.installations(q), queryFn: () => partnerRequests.installations(q), placeholderData: keepPreviousData });
export const partnerInstallationQueryOptions = (orderId: string) =>
  queryOptions({ queryKey: K.installation(orderId), queryFn: () => partnerRequests.installation(orderId), enabled: !!orderId });

export const adminDevicePartnersQueryOptions = (q?: AdminDevicePartnersQuery) =>
  queryOptions({ queryKey: K.adminList(q), queryFn: () => adminPartnerRequests.list(q), placeholderData: keepPreviousData });
export const adminDevicePartnerQueryOptions = (partnerId: string) =>
  queryOptions({ queryKey: K.adminPartner(partnerId), queryFn: () => adminPartnerRequests.get(partnerId), enabled: !!partnerId });
export const adminKycQueryOptions = (q?: AdminKycQuery) =>
  queryOptions({ queryKey: K.adminKyc(q), queryFn: () => adminPartnerRequests.kyc(q), placeholderData: keepPreviousData });
export const adminPartnerModelsQueryOptions = (status?: PartnerModelStatus) =>
  queryOptions({ queryKey: K.adminModels(status), queryFn: () => adminPartnerRequests.models(status) });
export const adminPartnerModelQueryOptions = (modelId: string) =>
  queryOptions({ queryKey: K.adminModel(modelId), queryFn: () => adminPartnerRequests.model(modelId), enabled: !!modelId });
export const adminPartnerRestocksQueryOptions = (status?: RestockStatus) =>
  queryOptions({ queryKey: K.adminRestocks(status), queryFn: () => adminPartnerRequests.restocks(status) });
export const adminInstallerKycQueryOptions = (installerId: string) =>
  queryOptions({ queryKey: K.adminInstallerKyc(installerId), queryFn: () => adminPartnerRequests.installerKyc(installerId), enabled: !!installerId });

// ── Mutations ────────────────────────────────────────────────────────────────

/** Every partner write can move counters on several screens, so it refreshes the partner's whole cache. */
const refreshPartner = () => queryClient.invalidateQueries({ queryKey: K.partner });
const refreshAdmin = () => queryClient.invalidateQueries({ queryKey: K.admin });
const partnerMutation = <A, R>(fn: (a: A) => Promise<R>) => () => useMutation({ mutationFn: fn, onSuccess: refreshPartner });
const adminMutation = <A, R>(fn: (a: A) => Promise<R>) => () => useMutation({ mutationFn: fn, onSuccess: refreshAdmin });

export const useUpdatePartnerProfile = partnerMutation(partnerRequests.updateProfile);
export const useUploadPartnerLogo = partnerMutation(partnerRequests.uploadLogo);
export const useSavePartnerKyc = partnerMutation(partnerRequests.saveKyc);
export const useUploadPartnerKycDocument = partnerMutation(partnerRequests.uploadKycDocument);
export const useSubmitPartnerKyc = partnerMutation(partnerRequests.submitKyc);
export const useInvitePartnerInstaller = partnerMutation(partnerRequests.inviteInstaller);
export const useUpdatePartnerInstallerSchedule = partnerMutation(partnerRequests.updateInstallerSchedule);
export const useSuspendPartnerInstaller = partnerMutation(partnerRequests.suspendInstaller);
export const useReactivatePartnerInstaller = partnerMutation(partnerRequests.reactivateInstaller);
export const useResendPartnerInstallerInvite = partnerMutation(partnerRequests.resendInstallerInvite);
export const useAcknowledgePartnerInstallerReport = partnerMutation(partnerRequests.acknowledgeInstallerReport);
export const useCreatePartnerModel = partnerMutation(partnerRequests.createModel);
export const useUpdatePartnerModel = partnerMutation(partnerRequests.updateModel);
export const useAddPartnerModelPhoto = partnerMutation(partnerRequests.addModelPhoto);
export const useRemovePartnerModelPhoto = partnerMutation(partnerRequests.removeModelPhoto);
export const useAddPartnerStock = partnerMutation(partnerRequests.addStock);
export const useAddPartnerStockCsv = partnerMutation(partnerRequests.addStockCsv);
/** Every other session ends, so the new token pair replaces the stored one. */
export const useChangePartnerPassword = () =>
  useMutation({ mutationFn: partnerRequests.changePassword, onSuccess: session => useAuthStore.getState().setSession(session) });
export const useUpdatePartnerDevice = partnerMutation(partnerRequests.updateDevice);
export const useSuspendPartnerDevice = partnerMutation(partnerRequests.suspendDevice);
export const useReactivatePartnerDevice = partnerMutation(partnerRequests.reactivateDevice);
export const useMarkPartnerUnitFaulty = partnerMutation(partnerRequests.markUnitFaulty);
export const useDeletePartnerModel = partnerMutation(partnerRequests.deleteModel);
export const useAssignPartnerWaitlistRequest = partnerMutation(partnerRequests.assignWaitlistRequest);
export const useAssignPartnerInstallation = partnerMutation(partnerRequests.assignInstallation);
export const useUpdatePartnerSecurity = partnerMutation(partnerRequests.updateSecurity);
export const useUpdatePartnerDisplayPreferences = partnerMutation(partnerRequests.updateDisplayPreferences);
export const useUpdatePartnerNotificationPreferences = partnerMutation(partnerRequests.updateNotificationPreferences);
export const useReadPartnerNotification = partnerMutation(partnerRequests.readNotification);
export const useReadAllPartnerNotifications = partnerMutation(partnerRequests.readAllNotifications);
export const useCreatePartnerTicket = partnerMutation(partnerRequests.createTicket);
export const useReplyPartnerTicket = partnerMutation(partnerRequests.replyTicket);
export const useAttachPartnerTicketFiles = partnerMutation(partnerRequests.attachTicketFiles);

export const useInviteDevicePartner = adminMutation(adminPartnerRequests.invite);
export const useUpdateDevicePartner = adminMutation(adminPartnerRequests.update);
export const useSuspendDevicePartner = adminMutation(adminPartnerRequests.suspend);
export const useTerminateDevicePartner = adminMutation(adminPartnerRequests.terminate);
export const useReactivateDevicePartner = adminMutation(adminPartnerRequests.reactivate);
export const useResendDevicePartnerInvite = adminMutation(adminPartnerRequests.resendInvite);
export const useDecideDevicePartnerKyc = adminMutation(adminPartnerRequests.decideKyc);
export const useApprovePartnerModel = adminMutation(adminPartnerRequests.approveModel);
export const useRejectPartnerModel = adminMutation(adminPartnerRequests.rejectModel);
export const useSetModelPlatformValues = adminMutation(adminPartnerRequests.setPlatformValues);
export const useApprovePartnerRestocks = adminMutation(adminPartnerRequests.approveRestocks);
export const useRejectPartnerRestocks = adminMutation(adminPartnerRequests.rejectRestocks);
export const useDecideInstallerKyc = adminMutation(adminPartnerRequests.decideInstallerKyc);
export const useVerifyOwnerOperatorIdCheck = adminMutation(adminPartnerRequests.verifyOwnerOperatorIdCheck);
export const useVerifyVehicleCheck = adminMutation(adminPartnerRequests.verifyVehicleCheck);
