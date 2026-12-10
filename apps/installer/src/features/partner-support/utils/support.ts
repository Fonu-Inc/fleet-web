import type { SupportTicketPriority } from "@truckmoov/api/auth";
import type {
  PartnerSupportCategory, PartnerTicket, PartnerTicketStatus,
} from "@truckmoov/api/auth/device-partner";
import type { LucideIcon } from "lucide-react";
import { PARTNER_SUPPORT_CATEGORIES } from "@truckmoov/api/auth/device-partner";
import {
  Boxes, CircleHelp, Cpu, CreditCard, HardHat, Wifi,
} from "lucide-react";

export type TicketPriority = SupportTicketPriority;

export type SupportCategory = {
  id: PartnerSupportCategory;
  label: string;
  description: string;
  icon: LucideIcon;
  issues: string[];
};

export const SUPPORT_CATEGORIES: SupportCategory[] = [
  {
    id: "models_approval",
    label: "Device Models & Approval",
    description: "Model reviews, rejected submissions, setup commands and documentation.",
    icon: Cpu,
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

export const TICKET_STATUSES: {
  value: PartnerTicketStatus;
  label: string;
}[] = [
  {
    value: "open", label: "Open",
  },
  {
    value: "in_progress", label: "In Progress",
  },
  {
    value: "waiting_on_tenant", label: "Awaiting Response",
  },
  {
    value: "escalated", label: "Escalated",
  },
  {
    value: "resolved", label: "Resolved",
  },
  {
    value: "closed", label: "Closed",
  },
];

export const TICKET_PRIORITIES: TicketPriority[] = [
  "low",
  "medium",
  "high",
  "critical",
];

export const TICKET_CATEGORIES = Object.entries(PARTNER_SUPPORT_CATEGORIES).map(([
  value,
  label,
]) => ({
  value: value as PartnerSupportCategory,
  label,
}));

export const DETAILS_PLACEHOLDER = "Describe the model, stock or account issue, affected IMEIs or installation reference, and what you have checked...";

/** Five files of up to 10 MB each go with a ticket. */
export const MAX_TICKET_FILES = 5;
export const TICKET_FILE_ACCEPT = ".jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt";

/** "Other" tickets carry the partner's own category name in issueType. */
export function ticketCategoryLabel(t: Pick<PartnerTicket, "category" | "categoryLabel" | "issueType">) {
  return t.category === "other" && t.issueType ? `${t.categoryLabel} — ${t.issueType}` : t.categoryLabel;
}

export const isClosedTicket = (status: PartnerTicketStatus) => status === "resolved" || status === "closed";
