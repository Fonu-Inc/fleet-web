import type {
  OnboardingVehicleCheck,
  OnboardingVehicleDocumentType,
} from "@truckmoov/api/auth";
import type {
  CheckCopy, CheckRun,
} from "@/features/apply/components/ui/CheckProgressDialog";

import { paperLabel } from "@truckmoov/app-core/apply/vehiclePapers";
import { CheckProgressDialog } from "@/features/apply/components/ui/CheckProgressDialog";

export type VehicleCheckRun = CheckRun<OnboardingVehicleCheck>;

function copyFor(documentType: OnboardingVehicleDocumentType | undefined): CheckCopy {
  const paper = documentType ? paperLabel(documentType).toLowerCase() : "vehicle papers";
  return {
    steps: [
      "Uploading",
      `Reading your ${paper}`,
      "Matching the vehicle details",
      "Checking the vehicle registry",
    ],
    runningTitle: `Checking your ${paper}`,
    runningDescription: "We're confirming this vehicle. This usually takes under a minute, so keep this page open.",
    passedTitle: "Vehicle confirmed",
    passedDescription: documentType ? `The ${paper} matches the details you entered.` : "The papers match the details you entered.",
    failedTitle: "We couldn't confirm this vehicle",
    progressLabel: "Vehicle check progress",
    retryLabel: documentType ? `Upload another ${paper}` : "Upload another file",
  };
}

/** The vehicle check on a paper upload, from the first byte sent to the server's verdict. */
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
      copy={copyFor(run?.phase === "done" ? run.check.documentType : undefined)}
      onClose={onClose}
      onRetry={onRetry}
      secondary={{
        label: "Correct the details", onClick: onEditDetails,
      }}
    />
  );
}
