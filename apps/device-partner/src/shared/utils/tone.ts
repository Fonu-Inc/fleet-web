/**
 * How the design app colours a status word. Copied from the design bundle; keep the word lists
 * in step with it.
 */
export type Tone = "scheduled" | "progress" | "success" | "attention" | "neutral" | "danger";

export const TONE_CLASSES: Record<Tone, string> = {
  scheduled: "shadow-none border-installation-scheduled/20 bg-installation-scheduled/10 text-installation-scheduled hover:bg-installation-scheduled/10 dark:border-installation-scheduled/20 dark:bg-installation-scheduled/10 dark:text-installation-scheduled",
  progress: "shadow-none border-info/20 bg-info/10 text-info hover:bg-info/10 dark:border-info/20 dark:bg-info/10 dark:text-info",
  success: "shadow-none border-success/20 bg-success/10 text-success hover:bg-success/10 dark:border-success/20 dark:bg-success/10 dark:text-success",
  attention: "shadow-none border-warning/30 bg-warning/10 text-warning hover:bg-warning/10 dark:border-warning/30 dark:bg-warning/10 dark:text-warning",
  neutral: "shadow-none border-muted-foreground/20 bg-muted-foreground/10 text-muted-foreground hover:bg-muted-foreground/10 dark:border-muted-foreground/20 dark:bg-muted-foreground/10 dark:text-muted-foreground",
  danger: "shadow-none border-destructive/20 bg-destructive/10 text-destructive hover:bg-destructive/10 dark:border-destructive/20 dark:bg-destructive/10 dark:text-destructive",
};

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

function normalize(s: string) {
  return s.toLowerCase().replace(
    /[_-]+/g,
    " ",
  ).replace(
    /\s+/g,
    " ",
  ).trim().replace(
    / request$/,
    "",
  );
}

/** The tone the design app gives a status word, or null for none. */
export function toneFor(text: string | null | undefined): Tone | null {
  if (!text)
    return null;
  const s = normalize(text);
  if (!s)
    return null;
  if (s === "scheduled")
    return "scheduled";
  if (s === "in progress")
    return "progress";
  if (SUCCESS.has(s))
    return "success";
  if (ATTENTION.has(s))
    return "attention";
  if (DANGER.has(s))
    return "danger";
  if (NEUTRAL.has(s) || s.startsWith("pending") || s.startsWith("awaiting"))
    return "neutral";
  return null;
}
