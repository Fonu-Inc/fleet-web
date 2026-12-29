import type { InstallationAttentionReason } from "@truckmoov/api/auth";
/* The partner screens' view types; usePartnerStore maps the API onto them. */

import type {
  PartnerCommandPurpose, PlatformValue,
} from "@truckmoov/api/auth/device-partner";

export type ModelStatus = "Draft" | "Waiting for Approval" | "Approved" | "Rejected" | "Blocked";

export type ModelCommand = {
  id: string;
  label: string;
  text: string;
  purpose: PartnerCommandPurpose;
  description: string;
};

export type ModelSequenceStep
  = | {
    id: string;
    kind: "command";
    commandId: string;
  }
  | {
    id: string;
    kind: "wait";
    seconds: number;
  }
  | {
    id: string;
    kind: "action";
    instruction: string;
  };

export type DeviceModel = {
  id: string;
  brand: string;
  manufacturer: string;
  model: string;
  deviceType: string;
  status: ModelStatus;
  features: string[];
  photos: string[];
  wiringNotes: string;
  installGuide: string;
  smsPassword: string;
  commands: ModelCommand[];
  sequence: ModelSequenceStep[];
  version: number;
  addedAt: string;
  rejectionReason?: string;
  /** Partner-defined command variables, e.g. `{report_interval}` = 30. */
  variables?: ModelVariable[];
  /** Edits to an approved model, waiting for platform approval as the next version. */
  pendingRevision?: ModelDraft & {
    version: number; smsPasswordSet?: boolean;
  };
  /** Whether an SMS password is saved; the server never sends it back. */
  smsPasswordSet?: boolean;
  /** Why the platform turned down the last proposed version. */
  revisionRejectionReason?: string;
  /** Required command purposes the saved commands do not cover yet. */
  missingRequiredPurposes?: PartnerCommandPurpose[];
  /** What the platform fills into its numeric and APN placeholders for this model. */
  platformValues?: PlatformValue[];
};

export type ModelVariable = {
  name: string;
  value: string;
};

/** The fields of a model the partner fills in. */
export type ModelDraft = Pick<DeviceModel, "brand" | "manufacturer" | "model" | "deviceType" | "features" | "photos" | "wiringNotes" | "installGuide" | "smsPassword" | "commands" | "sequence"> & { variables: ModelVariable[] };

/** With Customers: moved to a customer; Unavailable: faulty, suspended or missing from the fleet; Rejected: refused by the platform. */
export type StockStatus = "Pending Approval" | "In Stock" | "Reserved" | "With Customers" | "Unavailable" | "Rejected";

export type StockDevice = {
  imei: string;
  modelId: string;
  status: StockStatus;
  jobId?: string;
  faultReason?: string;
  updatedAt: string;
  /** When it was uploaded (seed devices only have `updatedAt`). */
  addedAt?: string;
  /** Seed device. Stock by Model shows one sample device per model, like the design. */
  sample?: boolean;
};

export type InstallerStatus = "Active" | "Invited" | "Suspended" | "Removed";

export type Installer = {
  id: string;
  name: string;
  /** Short-lived link to the installer's profile photo. */
  photoUrl?: string;
  email: string;
  phone: string;
  states: string[];
  cities: string[];
  completedJobs: number;
  /** Jobs offered, scheduled, in progress, overdue or with an issue now. */
  activeJobs: number;
  rating: number | null;
  ratingCount: number;
  status: InstallerStatus;
  addedAt: string;
  lga: string;
  serviceAreas: string[];
  capabilities: string[];
  workingDays: string[];
  timeSlots: string[];
  maxJobs: number;
  lastActivity?: string;
  kycCompleted?: boolean;
};

export type JobStatus = "Unassigned" | "Offered" | "Scheduled" | "On the Way" | "In Progress" | "Overdue" | "Issue Reported" | "Completed" | "Cancelled";

export type JobLog = {
  at: string;
  text: string;
};

export type Installation = {
  id: string;
  jobNumber: string;
  tenantType: "Enterprise" | "Owner-Operator" | "Not recorded";
  createdAt: string;
  customer: string;
  customerEmail?: string;
  status: JobStatus;
  installerId?: string;
  installerName?: string;
  address: string;
  state: string;
  city: string;
  siteContact: string;
  sitePhone: string;
  /** Scheduled day, `yyyy-MM-dd`. */
  date: string;
  /** Lagos wall-clock window, e.g. "08:00-12:00". */
  slot: string;
  vehicles: string[];
  vehicleCount: number;
  deviceCount: number;
  modelId: string;
  problem?: string;
  startedAt?: string;
  completedAt?: string;
  /** Why the system could not find an installer; null while it still can. */
  attentionReason?: InstallationAttentionReason | null;
  /** Only true once the system has run out of installers to ask. */
  canPickInstaller?: boolean;
};

export type WaitlistEntry = {
  id: string;
  reference: string;
  customer: string;
  email: string;
  modelId: string;
  quantity: number;
  offered: number;
  paid: number;
  assigned: number;
  waiting: number;
  optedOut: boolean;
  /** The API's status, e.g. "Waiting for stock". */
  status: string;
  /** Place in the queue for this manufacturer and model; null when nothing is waiting. */
  position: number | null;
  joinedAt: string;
};

export type PartnerNotice = {
  id: string;
  at: string;
  text: string;
  href: string;
};
