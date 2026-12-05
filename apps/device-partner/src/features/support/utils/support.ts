import type { LucideIcon } from "lucide-react";
import { hoursAgo } from "@truckmoov/app-core/utils/time-utils";
import {
  Boxes, CircleHelp, Cpu, CreditCard, HardHat, Wifi,
} from "lucide-react";

export type TicketStatus = "open" | "in_progress" | "resolved" | "closed";
export type TicketPriority = "low" | "medium" | "high" | "critical";
export type TicketCategory = "device_tracking" | "sim_connectivity" | "billing" | "billing_subscription" | "account_access" | "other";

export type TicketAttachment = {
  name: string;
  size: number;
};

export type SupportTicket = {
  id: string;
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  installationId?: string;
  /** The Report an Issue category the ticket was raised under, e.g. "Stock & Inventory". */
  partnerCategory?: string;
  issueType?: string;
  attachments: TicketAttachment[];
};

export type SupportCategory = {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  ticketCategory: TicketCategory;
  issues: string[];
};

export const SUPPORT_CATEGORIES: SupportCategory[] = [
  {
    id: "models_approval",
    label: "Device Models & Approval",
    description: "Model reviews, rejected submissions, setup commands and documentation.",
    icon: Cpu,
    ticketCategory: "device_tracking",
    issues: [
      "Model approval is taking longer than expected",
      "I need clarification on a rejected model",
      "Model setup commands or documentation need updating",
      "Approved model details are incorrect",
    ],
  },
  {
    id: "stock_inventory",
    label: "Stock & Inventory",
    description: "Stock imports, unit availability, faulty devices and waiting customers.",
    icon: Boxes,
    ticketCategory: "device_tracking",
    issues: [
      "Stock upload contains errors",
      "Available stock does not match my inventory",
      "A unit needs to be marked faulty or replaced",
      "A customer stock allocation needs reviewing",
    ],
  },
  {
    id: "installers_installations",
    label: "Installers & Installations",
    description: "Installer invitations, job assignment, scheduling and installation escalations.",
    icon: HardHat,
    ticketCategory: "other",
    issues: [
      "An installer invitation needs help",
      "An installation has no suitable installer",
      "A job needs to be rescheduled or reassigned",
      "An installer reported an issue that needs escalation",
    ],
  },
  {
    id: "sim_connectivity",
    label: "SIM & Connectivity",
    description: "Device SIM records, connectivity and installation reporting issues.",
    icon: Wifi,
    ticketCategory: "sim_connectivity",
    issues: [
      "A device SIM number is incorrect",
      "An assigned device is not reporting",
      "An installer reported a SIM connectivity problem",
      "A device replacement needs connectivity checks",
    ],
  },
  {
    id: "billing",
    label: "Billing & Payments",
    description: "Partner billing records, payment queries and invoice discrepancies.",
    icon: CreditCard,
    ticketCategory: "billing",
    issues: [
      "I have a question about a payment record",
      "An invoice or charge needs clarification",
      "A payment confirmation needs reviewing",
      "There is a discrepancy in my billing records",
    ],
  },
  {
    id: "partner_account",
    label: "Partner Account",
    description: "Sign-in, company details, notifications and account access.",
    icon: CircleHelp,
    ticketCategory: "account_access",
    issues: [
      "I cannot sign in or my session keeps expiring",
      "I am not receiving partner notifications",
      "My company or contact details need updating",
      "I need help with my partner account",
    ],
  },
];

/** The "Other" choice offered in the Log Ticket dialog. */
export const OTHER_CATEGORY: SupportCategory = {
  id: "other",
  label: "Other",
  description: "Something not listed above.",
  icon: CircleHelp,
  ticketCategory: "other",
  issues: [],
};

export const SUPPORT_TIPS = [
  "Include the manufacturer, model and affected IMEIs for device or stock issues.",
  "Keep the rejected model feedback or stock upload error ready to share.",
  "Include the installation reference and assigned installer for job escalations.",
  "Check your company contact details when reporting invitation or notification issues.",
];

export const URGENCY_OPTIONS: {
  value: TicketPriority;
  label: string;
}[] = [
  {
    value: "low",
    label: "Low, not blocking",
  },
  {
    value: "medium",
    label: "Medium, affecting partner operations",
  },
  {
    value: "high",
    label: "High, stock or installations are blocked",
  },
  {
    value: "critical",
    label: "Critical, multiple customers or urgent escalation",
  },
];

export const TICKET_STATUSES: TicketStatus[] = [
  "open",
  "in_progress",
  "resolved",
  "closed",
];

export const TICKET_PRIORITIES: TicketPriority[] = [
  "low",
  "medium",
  "high",
  "critical",
];

/** Categories offered in the My Tickets filter. */
export const TICKET_FILTER_CATEGORIES: TicketCategory[] = [
  "device_tracking",
  "sim_connectivity",
  "billing_subscription",
  "account_access",
  "other",
];

export const DETAILS_PLACEHOLDER = "Describe the model, stock or account issue, affected IMEIs or installation reference, and what you have checked...";

/** Names and sizes of picked files. ponytail: files are not uploaded anywhere yet. */
export function filesToAttachments(files: FileList | null): TicketAttachment[] {
  return Array.from(files ?? []).map(f => ({
    name: f.name,
    size: f.size,
  }));
}

/** "in_progress" → "in progress". Callers capitalise with CSS, like the design. */
export function humanize(value: string) {
  return value.replace(
    /_/g,
    " ",
  );
}

/** "#DP-TK-00" style reference shown in the ticket dialog title. */
export function ticketRef(id: string) {
  return id.replace(
    "demo-",
    "",
  ).slice(
    0,
    8,
  ).toUpperCase();
}

function ticket(
  n: number,
  subject: string,
  description: string,
  category: TicketCategory,
  priority: TicketPriority,
  status: TicketStatus,
  createdHoursAgo: number,
  updatedHoursAgo: number,
  installationId?: string,
): SupportTicket {
  return {
    id: `demo-dp-tk-000${n}`,
    subject,
    description,
    category,
    priority,
    status,
    createdAt: hoursAgo(createdHoursAgo),
    updatedAt: hoursAgo(updatedHoursAgo),
    installationId,
    attachments: [],
  };
}

/** ponytail: mock data from fleetflow parity port — wire to packages/api. */
export function seedTickets(): SupportTicket[] {
  return [
    ticket(
      1,
      "FMB140 model rejected, need guidance",
      "The FMB140 model was rejected for missing immobiliser relay wiring. Please confirm the diagram format you accept.",
      "device_tracking",
      "high",
      "open",
      4,
      2,
    ),
    ticket(
      2,
      "No device report on INS-3031",
      "Commands were delivered to OTA-554MN but no report arrived after two retries at the Ota site.",
      "sim_connectivity",
      "critical",
      "in_progress",
      26,
      5,
      "INS-3031",
    ),
    ticket(
      3,
      "Stock upload shows duplicate IMEI",
      "The restock file was rejected for a duplicate IMEI, but the unit is not listed in Available Stock.",
      "device_tracking",
      "medium",
      "in_progress",
      72,
      30,
    ),
    ticket(
      4,
      "No installer covering Ibadan",
      "INS-3045 is on the waitlist because no active installer covers Ibadan. We are onboarding one this week.",
      "other",
      "medium",
      "open",
      50,
      48,
      "INS-3045",
    ),
    ticket(
      5,
      "Installer invitation email not received",
      "Aisha Bello has not received her invitation email after two days.",
      "account_access",
      "low",
      "resolved",
      190,
      140,
    ),
    ticket(
      6,
      "Update company contact number",
      "Please update our support contact number shown to customers.",
      "account_access",
      "low",
      "closed",
      300,
      260,
    ),
  ];
}
