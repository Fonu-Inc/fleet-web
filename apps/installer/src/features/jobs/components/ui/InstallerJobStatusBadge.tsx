import type { InstallerJobStatus } from "@truckmoov/api/auth";
import { INSTALLER_JOB_STATUS as STATUS } from "@/features/jobs/utils/jobStatus";
import { cn } from "@/lib/utils";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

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
