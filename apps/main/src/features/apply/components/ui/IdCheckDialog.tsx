import type { OnboardingIdCheck } from "@truckmoov/api/auth";
import type {
  CheckCopy, CheckRun,
} from "@/features/apply/components/ui/CheckProgressDialog";

import { CheckProgressDialog } from "@/features/apply/components/ui/CheckProgressDialog";

export type IdCheckRun = CheckRun<OnboardingIdCheck>;

const COPY: CheckCopy = {
  steps: [
    "Uploading",
    "Reading your ID card",
    "Matching your name",
    "Checking the ID registry",
  ],
  runningTitle: "Checking your ID card",
  runningDescription: "We're confirming your identity. This usually takes under a minute, so keep this page open.",
  passedTitle: "Identity confirmed",
  passedDescription: "Your ID card matches your application.",
  failedTitle: "We couldn't confirm your ID card",
  progressLabel: "Identity check progress",
  retryLabel: "Upload another card",
};

/** The identity check on an owner operator's ID card upload, from the first byte sent to the server's verdict. */
export function IdCheckDialog({
  run,
  onClose,
  onRetry,
}: {
  run: IdCheckRun | null;
  onClose: () => void;
  onRetry: (file: File) => void;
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
                read: run.check.steps.read, match: run.check.steps.name, registry: run.check.steps.registry,
              },
            },
          }
        : run}
      copy={COPY}
      onClose={onClose}
      onRetry={onRetry}
    />
  );
}
