import type {
  SystemAuditCategory, SystemAuditLogEntry, SystemAuditOutcome, SystemAuditSeverity,
} from "@truckmoov/api/auth";

export type AuditCategory = SystemAuditCategory;
export type AuditOutcome = SystemAuditOutcome;
export type AuditSeverity = SystemAuditSeverity;

export type UnifiedAuditEntry = {
  id: string;
  timestamp: string;
  actorName: string;
  actorEmail?: string;
  eventType: string;
  action: string;
  category: AuditCategory;
  outcome: AuditOutcome;
  severity: AuditSeverity;
  resource: string;
  tenantId: string;
  tenantName: string;
  ipAddress?: string;
  location?: string;
  device?: string;
  /** The service that recorded the entry (auth, fleet, dispatch…). */
  source: string;
  description: string;
  details: Record<string, string>;
};

export const CATEGORY_LABELS: Record<AuditCategory, string> = {
  security: "Security & sign-in",
  sim: "SIM",
  kyc: "KYC",
  billing: "Invoices & billing",
  webhook: "Webhooks",
  api_key: "API keys",
  tenant: "Tenants & users",
  device: "Devices",
  other: "Other",
};
export const OUTCOME_LABELS: Record<AuditOutcome, string> = {
  success: "Success", failure: "Failure",
};
export const SEVERITY_LABELS: Record<AuditSeverity, string> = {
  info: "Info", low: "Low", medium: "Medium", high: "High", critical: "Critical",
};

export function sourceLabel(source: string) {
  return humanize(source);
}

/** Saved views — presets over the single audit log, sent to the server as `view`. */
export type AuditView = "all" | "security" | "sim";
export const VIEWS: AuditView[] = [
  "all",
  "security",
  "sim",
];
export const VIEW_LABELS: Record<AuditView, string> = {
  all: "All activity", security: "Security Events", sim: "SIM Audit",
};
/** The audit card's heading and line under it, per view (the design's per-tab card copy). */
export const VIEW_HEADINGS: Record<AuditView, {
  title: string; description: string;
}> = {
  all: {
    title: "All Activity",
    description: "Every recorded action across the platform, security, SIM and tenant activity, in one immutable audit trail.",
  },
  security: {
    title: "Security Events",
    description: "Authentication and security activity only: sign-ins, failed attempts, IP blocks, permission changes and policy enforcement.",
  },
  sim: {
    title: "SIM Audit",
    description: "SIM card lifecycle events only: activations, assignments, suspensions and inventory changes across tenants.",
  },
};
/** Categories each view covers; the server applies the same sets. */
export const VIEW_CATEGORIES: Record<AuditView, AuditCategory[] | null> = {
  all: null,
  security: [
    "security",
    "api_key",
  ],
  sim: ["sim"],
};

function humanize(t: string) {
  return t.replace(
    /[._]/g,
    " ",
  ).replace(
    /^\w/,
    c => c.toUpperCase(),
  );
}

/** Maps a row of GET /auth/system/audit-log; category, severity and outcome are recorded server-side. */
export function fromSystemAuditEntry(e: SystemAuditLogEntry): UnifiedAuditEntry {
  const details: Record<string, string> = {};
  if (e.actorRole)
    details["Actor role"] = e.actorRole;
  if (e.resourceId)
    details["Resource ID"] = e.resourceId;
  if (e.reason)
    details.Reason = e.reason;
  return {
    id: e.id,
    timestamp: e.occurredAt,
    actorName: e.actorName || "System",
    actorEmail: e.actorEmail || undefined,
    eventType: e.action,
    action: humanize(e.action),
    category: e.category,
    outcome: e.outcome,
    severity: e.severity,
    resource: e.resourceType,
    tenantId: e.tenantId || "none",
    tenantName: e.tenantName || (e.tenantId ? "Unknown tenant" : "Platform"),
    ipAddress: e.ipAddress || undefined,
    location: e.location || undefined,
    device: e.device || undefined,
    source: e.source,
    description: e.summary || humanize(e.action),
    details,
  };
}
