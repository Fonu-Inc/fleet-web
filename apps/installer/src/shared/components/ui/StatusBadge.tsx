import { cn } from "@/lib/utils";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

/** The design app's status pill colours, keyed by the exact label. */
const STATUS_CLASSES: Record<string, string> = {
  "Active": "bg-success/15 text-success",
  "Approved": "bg-success/15 text-success",
  "Verified": "bg-success/15 text-success",
  "Not verified": "bg-destructive/15 text-destructive",
  "Done": "bg-success/15 text-success",
  "In Stock": "bg-success/15 text-success",
  "Installed": "bg-success/15 text-success",
  "Completed": "bg-success/15 text-success",
  "Invited": "bg-primary/15 text-primary",
  "Scheduled": "bg-primary/15 text-primary",
  "Offered": "bg-primary/15 text-primary",
  "In Progress": "border-info/20 bg-info/10 text-info",
  "Assigned": "bg-primary/15 text-primary",
  "Reserved": "bg-primary/15 text-primary",
  "Allocated": "bg-primary/15 text-primary",
  "Waiting for Approval": "bg-warning/15 text-warning",
  "Pending Approval": "bg-warning/15 text-warning",
  "Unassigned": "bg-warning/15 text-warning",
  "Waiting": "bg-warning/15 text-warning",
  "Partly Allocated": "bg-warning/15 text-warning",
  "Problem": "bg-destructive/15 text-destructive",
  "Needs Attention": "bg-warning/15 text-warning",
  "New Offer": "bg-primary/15 text-primary",
  "Rejected": "bg-destructive/15 text-destructive",
  "Blocked": "bg-destructive/15 text-destructive",
  "Suspended": "bg-destructive/15 text-destructive",
  "Faulty": "bg-destructive/15 text-destructive",
  "Offboarded": "bg-muted text-muted-foreground",
  "Removed": "bg-muted text-muted-foreground",
};

/** A status pill: the design app's `StatusBadge`. */
export function StatusBadge({ value }: { value: string }) {
  return (
    <ToneBadge className={cn(
      "whitespace-nowrap rounded-full hover:opacity-100",
      STATUS_CLASSES[value] ?? "bg-muted text-muted-foreground",
    )}
    >
      {value}
    </ToneBadge>
  );
}
