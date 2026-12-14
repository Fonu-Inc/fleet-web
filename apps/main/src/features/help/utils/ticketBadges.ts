import type {
  SupportTicket, SupportTicketPriority, SupportTicketStatus,
} from "@truckmoov/api/auth";

/**
 * Badge looks copied from the design app's /help (fleetflow-pro). Render them on
 * `<Badge variant="outline" className={cn(TICKET_BADGE, tone)}>` so the design's
 * rounded-full pill wins over the shared Badge's rounded-md.
 */
export const TICKET_BADGE = "rounded-full px-2.5";

export const TICKET_STATUS: Record<SupportTicketStatus, {
  label: string;
  /** The table's status pill. */
  className: string;
  /** The View Ticket dialog's header pill. */
  softClassName: string;
}> = {
  open: {
    label: "Open",
    className: "border-transparent bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
    softClassName: "border-border bg-primary/10 text-primary",
  },
  in_progress: {
    label: "In Progress",
    className: "shadow-none border-info/20 bg-info/10 text-info hover:bg-info/10 dark:border-info/20 dark:bg-info/10 dark:text-info",
    softClassName: "border-border bg-info/10 text-info",
  },
  waiting_on_tenant: {
    label: "Awaiting Response",
    className: "shadow-none border-muted-foreground/20 bg-muted-foreground/10 text-muted-foreground hover:bg-muted-foreground/10 dark:border-muted-foreground/20 dark:bg-muted-foreground/10 dark:text-muted-foreground",
    softClassName: "border-border bg-muted text-muted-foreground",
  },
  escalated: {
    label: "Escalated",
    className: "border-transparent bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
    softClassName: "border-border bg-destructive/10 text-destructive",
  },
  resolved: {
    label: "Resolved",
    className: "shadow-none border-success/20 bg-success/10 text-success hover:bg-success/10 dark:border-success/20 dark:bg-success/10 dark:text-success",
    softClassName: "border-border bg-success/10 text-success",
  },
  closed: {
    label: "Closed",
    className: "text-foreground border-border",
    softClassName: "border-border bg-muted text-muted-foreground",
  },
};

export const TICKET_PRIORITY: Record<SupportTicketPriority, {
  label: string; className: string;
}> = {
  low: {
    label: "Low", className: "border-border bg-muted text-muted-foreground",
  },
  medium: {
    label: "Medium", className: "border-border bg-primary/10 text-primary",
  },
  high: {
    label: "High", className: "border-border bg-chart-5/10 text-chart-5",
  },
  critical: {
    label: "Critical", className: "border-border bg-destructive/10 text-destructive",
  },
};

/** The label from GET /auth/support-tickets/options, else "device_tracking" -> "Device Tracking". */
export function formatTicketCategory(category: string, options?: {
  value: string; label: string;
}[]) {
  const label = options?.find(option => option.value === category)?.label;
  if (label)
    return label;
  return category.replace(
    /_/g,
    " ",
  ).replace(
    /\b\w/g,
    letter => letter.toUpperCase(),
  );
}

const CHANNEL_LABELS: Record<string, string> = {
  device: "Device",
  sim: "SIM",
  vehicle: "Vehicle",
  messaging: "WhatsApp",
  whatsapp: "WhatsApp",
  billing: "Billing",
};

export function channelName(ticket: Pick<SupportTicket, "channel" | "otherChannel" | "contextType">) {
  const channel = ticket.channel ?? ticket.contextType;
  if (!channel || channel === "none")
    return "-";
  if (channel === "other")
    return ticket.otherChannel || "Other";
  return CHANNEL_LABELS[channel] ?? formatTicketCategory(channel);
}
