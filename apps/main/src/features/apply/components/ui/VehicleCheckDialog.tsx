import type { OnboardingVehicleCheck } from "@truckmoov/api/auth";
import type {
  CheckCopy, CheckRun,
} from "@/features/apply/components/ui/CheckProgressDialog";

import { CheckProgressDialog } from "@/features/apply/components/ui/CheckProgressDialog";

export type VehicleCheckRun = CheckRun<OnboardingVehicleCheck>;

const COPY: CheckCopy = {
  steps: [
    "Uploading",
    "Reading your vehicle licence",
    "Matching the vehicle details",
    "Checking the vehicle registry",
  ],
  runningTitle: "Checking your vehicle licence",
  runningDescription: "We're confirming this vehicle. This usually takes under a minute, so keep this page open.",
  passedTitle: "Vehicle confirmed",
  passedDescription: "The vehicle licence matches the details you entered.",
  failedTitle: "We couldn't confirm this vehicle",
  progressLabel: "Vehicle check progress",
  retryLabel: "Upload another licence",
};

/** The vehicle check on a licence upload, from the first byte sent to the server's verdict. */
export function VehicleCheckDialog({
  run,
  onClose,
  onRetry,
  onEditDetails,
}: {
  run: VehicleCheckRun | null;
  onClose: () => void;
  onRetry: (file: File) => void;
  /** Back to the vehicle's details to correct what the licence contradicts. */
  onEditDetails: () => void;
}) {
  return (
    <CheckProgressDialog
      run={run?.phase === "done"
        ? {
            phase: "done",
            check: {
              outcome: run.check.outcome,
              message: run.check.message,
              steps: {
                read: run.check.steps.read, match: run.check.steps.details, registry: run.check.steps.registry,
              },
            },
          }
        : run}
      copy={COPY}
      onClose={onClose}
      onRetry={onRetry}
      secondary={{
        label: "Correct the details", onClick: onEditDetails,
      }}
    />
  );
}
