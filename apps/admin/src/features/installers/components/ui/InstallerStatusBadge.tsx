import type {
  InstallerJobStatus, SystemInstallerKycStatus, SystemInstallerStatus,
} from "@truckmoov/api/auth";
import { Badge } from "@/components/shadcn/badge";
import {
  JOB_STATUS_LABEL, KYC_STATUS_LABEL, STATUS_LABEL,
} from "@/features/installers/installerOptions";
import { cn } from "@/lib/utils";
import { statusToneClass } from "@/shared/utils/statusTone";

/** The design's installer status chip: tone from the label, as its Badge does. */
export function InstallerStatusBadge({ status }: { status: SystemInstallerStatus }) {
  const label = STATUS_LABEL[status];
  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap rounded-full",
        statusToneClass(label),
      )}
    >
      {label}
    </Badge>
  );
}

export function InstallerKycBadge({ status }: { status: SystemInstallerKycStatus }) {
  const label = KYC_STATUS_LABEL[status] ?? "-";
  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap rounded-full",
        statusToneClass(label),
      )}
    >
      {label}
    </Badge>
  );
}

const jobTone: Record<InstallerJobStatus, string> = {
  unassigned: "bg-muted text-muted-foreground",
  assigned: "bg-primary/10 text-primary",
  scheduled: "bg-secondary text-secondary-foreground",
  en_route: "bg-primary/10 text-primary",
  in_progress: "bg-warning/10 text-warning",
  overdue: "bg-destructive/10 text-destructive",
  issue_reported: "bg-destructive/10 text-destructive",
  completed: "bg-success/10 text-success",
  cancelled: "bg-muted text-muted-foreground",
};

export function JobStatusBadge({ status }: { status: InstallerJobStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full border-transparent",
        jobTone[status],
      )}
    >
      {JOB_STATUS_LABEL[status]}
    </Badge>
  );
}
