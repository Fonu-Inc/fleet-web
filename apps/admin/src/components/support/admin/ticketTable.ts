import type { TicketStatus } from "./AdminTicketSheet";

/** Status, priority, channel and category display shared by the ticket tables. */

export type TicketPriority = "low" | "medium" | "high" | "critical";

export const statusConfig: Record<TicketStatus, {
  label: string; variant: "default" | "secondary" | "destructive" | "outline";
}> = {
  open: {
    label: "Open", variant: "default",
  },
  in_progress: {
    label: "In Progress", variant: "secondary",
  },
  waiting_on_tenant: {
    label: "Awaiting Tenant", variant: "outline",
  },
  escalated: {
    label: "Escalated", variant: "destructive",
  },
  resolved: {
    label: "Resolved", variant: "secondary",
  },
  closed: {
    label: "Closed", variant: "outline",
  },
};

export const priorityConfig: Record<TicketPriority, {
  label: string; className: string;
}> = {
  low: {
    label: "Low", className: "bg-muted text-muted-foreground",
  },
  medium: {
    label: "Medium", className: "bg-primary/10 text-primary",
  },
  high: {
    label: "High", className: "bg-chart-5/10 text-chart-5",
  },
  critical: {
    label: "Critical", className: "bg-destructive/10 text-destructive",
  },
};

export function channelFromContext(c?: string): string {
  switch (c) {
    case "device": return "Device";
    case "sim": return "SIM";
    case "vehicle": return "Vehicle";
    case "whatsapp": return "WhatsApp";
    case "billing": return "Billing";
    default: return "Web";
  }
}

export function formatCategory(c: string) {
  return c.replace(
    /_/g,
    " ",
  ).replace(
    /\b\w/g,
    l => l.toUpperCase(),
  );
}

/** The recorded intake channel (the free text for "other"), else the context mapping. */
export function ticketChannel(ticket: {
  channel?: string | null; otherChannel?: string | null; contextType?: string | null;
}): string {
  if (ticket.channel === "other" && ticket.otherChannel)
    return ticket.otherChannel;
  return ticket.channel ? formatCategory(ticket.channel) : channelFromContext(ticket.contextType ?? undefined);
}
