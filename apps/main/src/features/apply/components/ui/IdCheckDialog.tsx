import type {
  OnboardingIdCheck, OnboardingIdCheckVerdict,
} from "@truckmoov/api/auth";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  MinusCircle,
  XCircle,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
} from "react";

import { Button } from "@/components/shadcn/button";
import { DialogOverlay } from "@/components/shadcn/dialog";
import { Progress } from "@/components/shadcn/progress";
import { cn } from "@/lib/utils";

/** While the upload request is open, `uploaded` runs 0 to 1 and `sentAt` marks the last byte; `done` is the server's verdict. */
export type IdCheckRun
  = | {
    phase: "running"; uploaded: number; sentAt: number | null;
  }
  | {
    phase: "done"; check: OnboardingIdCheck;
  };

type StepKey = "upload" | "read" | "name" | "registry";
type StepState = "pending" | "running" | "passed" | "failed" | "review" | "skipped";

const STEPS: Array<{
  key: StepKey; label: string;
}> = [
  {
    key: "upload", label: "Uploading",
  },
  {
    key: "read", label: "Reading your ID card",
  },
  {
    key: "name", label: "Matching your name",
  },
  {
    key: "registry", label: "Checking the ID registry",
  },
];

const STATE_LABEL: Record<StepState, string> = {
  pending: "Pending",
  running: "In progress",
  passed: "Passed",
  failed: "Failed",
  review: "Needs review",
  skipped: "Not run",
};

/** After the file is sent, how long each server step is shown as running before the next one. */
const READ_MS = 8000;
const NAME_MS = 1500;
const CONFIRMED_CLOSE_MS = 1500;

const FROM_VERDICT: Record<OnboardingIdCheckVerdict, StepState> = {
  passed: "passed",
  failed: "failed",
  unavailable: "failed",
  review: "review",
  not_run: "skipped",
};

function runningStates(waitedMs: number | null): Record<StepKey, StepState> {
  if (waitedMs === null) {
    return {
      upload: "running", read: "pending", name: "pending", registry: "pending",
    };
  }
  const active: StepKey = waitedMs < READ_MS ? "read" : waitedMs < READ_MS + NAME_MS ? "name" : "registry";
  const order: StepKey[] = [
    "upload",
    "read",
    "name",
    "registry",
  ];
  const at = order.indexOf(active);
  return Object.fromEntries(order.map((key, i) => [
    key,
    i < at ? "passed" : i === at ? "running" : "pending",
  ])) as Record<StepKey, StepState>;
}

function StepIcon({ state }: { state: StepState }) {
  const className = "h-4 w-4 shrink-0";
  switch (state) {
    case "running":
      return (
        <Loader2 className={cn(
          className,
          "animate-spin text-primary",
        )}
        />
      );
    case "passed":
      return (
        <CheckCircle2 className={cn(
          className,
          "text-success",
        )}
        />
      );
    case "failed":
      return (
        <XCircle className={cn(
          className,
          "text-destructive",
        )}
        />
      );
    case "review":
      return (
        <Clock className={cn(
          className,
          "text-warning",
        )}
        />
      );
    case "skipped":
      return (
        <MinusCircle className={cn(
          className,
          "text-muted-foreground",
        )}
        />
      );
    default:
      return (
        <Circle className={cn(
          className,
          "text-muted-foreground",
        )}
        />
      );
  }
}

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
  const inputRef = useRef<HTMLInputElement>(null);
  const [
    now,
    setNow,
  ] = useState(0);

  const running = run?.phase === "running";
  const sentAt = running ? run.sentAt : null;

  useEffect(
    () => {
      if (sentAt === null)
        return;
      const timer = window.setInterval(
        () => setNow(Date.now()),
        250,
      );
      return () => window.clearInterval(timer);
    },
    [sentAt],
  );

  const outcome = run?.phase === "done" ? run.check.outcome : null;
  useEffect(
    () => {
      if (outcome !== "passed")
        return;
      const timer = window.setTimeout(
        onClose,
        CONFIRMED_CLOSE_MS,
      );
      return () => window.clearTimeout(timer);
    },
    [
      outcome,
      onClose,
    ],
  );

  if (!run)
    return null;

  const waited = sentAt === null ? null : Math.max(
    0,
    now - sentAt,
  );
  const states: Record<StepKey, StepState> = run.phase === "running"
    ? runningStates(waited)
    : {
        upload: "passed",
        read: FROM_VERDICT[run.check.steps.read],
        name: FROM_VERDICT[run.check.steps.name],
        registry: FROM_VERDICT[run.check.steps.registry],
      };
  const progress = run.phase === "done"
    ? 100
    : waited === null
      ? run.uploaded * 25
      : 25 + 70 * (1 - Math.exp(-waited / 20000));

  const title = run.phase === "running"
    ? "Checking your ID card"
    : run.check.outcome === "passed"
      ? "Identity confirmed"
      : run.check.outcome === "review"
        ? "Sent for review"
        : "We couldn't confirm your ID card";
  const description = run.phase === "running"
    ? "We're confirming your identity. This usually takes under a minute, so keep this page open."
    : run.check.outcome === "passed"
      ? "Your ID card matches your application."
      : run.check.message;

  return (
    <DialogPrimitive.Root
      open
      onOpenChange={open => !open && !running && onClose()}
    >
      <DialogPrimitive.Portal>
        <DialogOverlay className="bg-black/60 backdrop-blur-md" />
        <DialogPrimitive.Content
          onEscapeKeyDown={event => running && event.preventDefault()}
          onInteractOutside={event => event.preventDefault()}
          className="fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-5 rounded-2xl border border-border bg-background p-6 shadow-enterprise-lg"
        >
          <div className="space-y-1.5">
            <DialogPrimitive.Title className="text-lg font-semibold text-foreground">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Description
              className={cn(
                "text-sm",
                outcome === "failed" ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {description}
            </DialogPrimitive.Description>
          </div>

          <Progress
            value={progress}
            variant={outcome === "failed" ? "destructive" : outcome === "review" ? "warning" : outcome === "passed" ? "success" : "default"}
            aria-label="Identity check progress"
          />

          <ol className="space-y-2.5">
            {STEPS.map(step => (
              <li
                key={step.key}
                className="flex items-center gap-3 text-sm"
              >
                <StepIcon state={states[step.key]} />
                <span className={cn(
                  "flex-1",
                  states[step.key] === "pending" || states[step.key] === "skipped" ? "text-muted-foreground" : "text-foreground",
                )}
                >
                  {step.label}
                </span>
                <span
                  className={cn(
                    "text-xs",
                    states[step.key] === "failed" ? "text-destructive" : states[step.key] === "review" ? "text-warning" : "text-muted-foreground",
                  )}
                >
                  {STATE_LABEL[states[step.key]]}
                </span>
              </li>
            ))}
          </ol>

          {run.phase === "done" && run.check.outcome !== "passed" && (
            <div className="flex flex-wrap justify-end gap-2">
              {run.check.outcome === "failed"
                ? (
                    <>
                      <Button
                        variant="ghost"
                        onClick={onClose}
                      >
                        Close
                      </Button>
                      <input
                        ref={inputRef}
                        type="file"
                        accept="application/pdf,.pdf,image/jpeg,image/png,.jpg,.jpeg,.png"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          if (file)
                            onRetry(file);
                        }}
                      />
                      <Button onClick={() => inputRef.current?.click()}>Upload another card</Button>
                    </>
                  )
                : <Button onClick={onClose}>Continue</Button>}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
