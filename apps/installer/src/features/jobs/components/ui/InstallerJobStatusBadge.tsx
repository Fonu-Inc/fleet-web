import type { InstallerJobStatus } from "@truckmoov/api/auth";
import { cn } from "@/lib/utils";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

/**
 * The design app's installation status pill (`iD`): labels and tints keyed by status.
 * `assigned` is the design's `offered`, `unassigned` its `awaiting_assignment`. `overdue` has no
 * design status; it keeps the issue tint.
 */
const STATUS: Record<InstallerJobStatus, {
  label: string; className: string;
}> = {
  unassigned: {
    label: "Awaiting assignment", className: "bg-muted text-muted-foreground",
  },
  assigned: {
    label: "Offer pending", className: "bg-primary/10 text-primary",
  },
  scheduled: {
    label: "Scheduled", className: "bg-secondary text-secondary-foreground",
  },
  in_progress: {
    label: "In progress", className: "bg-warning/10 text-warning",
  },
  overdue: {
    label: "Overdue", className: "bg-destructive/10 text-destructive",
  },
  issue_reported: {
    label: "Issue reported", className: "bg-destructive/10 text-destructive",
  },
  completed: {
    label: "Completed", className: "bg-success/10 text-success",
  },
  cancelled: {
    label: "Cancelled", className: "bg-muted text-muted-foreground",
  },
};

/** Status of an installer-portal job. */
export function InstallerJobStatusBadge({
  status, className,
}: {
  status: InstallerJobStatus;
  className?: string;
}) {
  const s = STATUS[status];
  return (
    <ToneBadge
      variant="outline"
      className={cn(
        "rounded-full border-transparent",
        s.className,
        className,
      )}
    >
      {s.label}
    </ToneBadge>
  );
}
