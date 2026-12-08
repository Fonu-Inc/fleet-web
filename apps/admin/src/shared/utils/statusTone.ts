/**
 * The design app's Badge picks its colour from its text (`E6e` / `D6e`): "Active"
 * reads green, "In Progress" blue, "Escalated" plain, and so on. Our shared Badge
 * does not, so pages ported from the design pass these classes with
 * `variant="outline"`.
 */

const SUCCESS = new Set([
  "active",
  "activated",
  "completed",
  "complete",
  "approved",
  "verified",
  "paid",
  "resolved",
  "delivered",
  "successful",
  "success",
  "succeeded",
  "fulfilled",
  "installed",
  "connected",
  "enabled",
  "compliant",
  "valid",
  "accepted",
  "confirmed",
  "stock reserved",
  "improving",
]);
const ATTENTION = new Set([
  "needs attention",
  "requires attention",
  "attention needed",
  "attention required",
  "action required",
  "action needed",
  "unassigned",
  "more information needed",
  "more info needed",
  "more information requested",
  "info requested",
  "incomplete",
  "partly reserved",
]);
const DANGER = new Set([
  "suspended",
  "removed",
  "rejected",
  "cancelled",
  "canceled",
  "failed",
  "terminated",
  "declined",
  "revoked",
  "blocked",
  "expired",
  "deactivated",
  "offboarded",
  "deleted",
  "denied",
  "error",
  "opted out",
  "declining",
]);
const NEUTRAL = new Set([
  "assigned",
  "under review",
  "in review",
  "inactive",
  "draft",
  "invited",
  "queued",
  "not started",
  "submitted",
  "waitlisted",
  "waiting for stock",
  "stable",
]);

const TONE_CLASSES = {
  scheduled: "shadow-none border-installation-scheduled/20 bg-installation-scheduled/10 text-installation-scheduled hover:bg-installation-scheduled/10 dark:border-installation-scheduled/20 dark:bg-installation-scheduled/10 dark:text-installation-scheduled",
  progress: "shadow-none border-info/20 bg-info/10 text-info hover:bg-info/10 dark:border-info/20 dark:bg-info/10 dark:text-info",
  success: "shadow-none border-success/20 bg-success/10 text-success hover:bg-success/10 dark:border-success/20 dark:bg-success/10 dark:text-success",
  attention: "shadow-none border-warning/30 bg-warning/10 text-warning hover:bg-warning/10 dark:border-warning/30 dark:bg-warning/10 dark:text-warning",
  neutral: "shadow-none border-muted-foreground/20 bg-muted-foreground/10 text-muted-foreground hover:bg-muted-foreground/10 dark:border-muted-foreground/20 dark:bg-muted-foreground/10 dark:text-muted-foreground",
  danger: "shadow-none border-destructive/20 bg-destructive/10 text-destructive hover:bg-destructive/10 dark:border-destructive/20 dark:bg-destructive/10 dark:text-destructive",
} as const;

/** The design badge's shape (rounded pill), on top of our Badge's base classes. */
const PILL = "rounded-full px-2.5";

function toneOf(label: string): keyof typeof TONE_CLASSES | null {
  const text = label.trim().toLowerCase();
  if (!text)
    return null;
  if (text === "scheduled")
    return "scheduled";
  if (text === "in progress")
    return "progress";
  if (SUCCESS.has(text))
    return "success";
  if (ATTENTION.has(text))
    return "attention";
  if (DANGER.has(text))
    return "danger";
  if (NEUTRAL.has(text) || text.startsWith("pending") || text.startsWith("awaiting"))
    return "neutral";
  return null;
}

/** Classes for an outline Badge showing `label`, coloured as the design colours it. */
export function statusToneClass(label: string): string {
  const tone = toneOf(label);
  return tone ? `${PILL} ${TONE_CLASSES[tone]}` : PILL;
}
