import type { VerificationStatus } from "@/features/jobs/hooks/useJobVerification";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";

const BADGE: Record<VerificationStatus, {
  label: string;
  variant: "muted" | "installationAttention" | "installationCompleted" | "installationCancelled";
}> = {
  not_started: {
    label: "Not started", variant: "muted",
  },
  waiting: {
    label: "Waiting for the device to report", variant: "installationAttention",
  },
  verified: {
    label: "Verified", variant: "installationCompleted",
  },
  failed: {
    label: "Failed", variant: "installationCancelled",
  },
};

export function DeviceVerificationCell({
  status, reason, controls, beforeStart, busy, onCheck,
}: {
  status: VerificationStatus;
  reason: string | null;
  /** The job is in progress, so the installer can refresh a pending result. */
  controls: boolean;
  beforeStart: boolean;
  busy: boolean;
  onCheck: () => void;
}) {
  const {
    label, variant,
  } = BADGE[status];

  return (
    <div className="space-y-1.5 py-1">
      <Badge
        variant={variant}
        className="whitespace-normal"
      >
        {label}
      </Badge>
      {reason && <p className="max-w-[16rem] text-xs text-muted-foreground">{reason}</p>}
      {controls && status === "waiting" && (
        <div>
          <Button
            size="sm"
            variant="outline"
            loading={busy}
            onClick={onCheck}
          >
            Check status
          </Button>
        </div>
      )}
      {controls && (status === "failed" || status === "not_started") && (
        <p className="max-w-[16rem] text-xs text-muted-foreground">Use Report Issue if the device does not verify.</p>
      )}
      {!controls && beforeStart && status !== "verified" && (
        <p className="max-w-[16rem] text-xs text-muted-foreground">Verification starts when the installation is started.</p>
      )}
    </div>
  );
}
