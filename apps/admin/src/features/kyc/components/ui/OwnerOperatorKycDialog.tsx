import type {
  AdminKycSubmission, OwnerOperatorIdCheckAttempt, VehicleCheckAttempt, VehicleCheckGroup,
} from "@truckmoov/api/auth/device-partner";
import type { ReactNode } from "react";
import type { KycSubmission } from "@/features/kyc/utils/kycSubmissions";
import {
  adminPartnerRequests, useVerifyOwnerOperatorIdCheck, useVerifyVehicleCheck,
} from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import {
  ChevronDown, ExternalLink, FileText,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { usePreferences } from "@/contexts/PreferencesContext";
import { KycStatusBadge } from "@/features/kyc/components/ui/KycStatusBadge";
import {
  ID_TYPE_LABEL, text,
} from "@/features/kyc/utils/kycSubmissions";
import { cn } from "@/lib/utils";
import { statusToneClass } from "@/shared/utils/statusTone";

const ID_STEP_LABEL = {
  ocr: "ID card read",
  name_match: "Name on the ID card",
  registry: "Identity registry",
} as const;

const VERDICT_LABEL = {
  passed: "Passed",
  failed: "Failed",
  unavailable: "Unavailable",
  skipped: "Not run",
} as const;

type Attempt = {
  id: string;
  outcome: "passed" | "failed" | "review";
  reasonLabel: string | null;
  summary: string;
  verifiedAt: string | null;
  createdAt: string;
};

type Step = {
  key: string; label: string; verdict: keyof typeof VERDICT_LABEL; summary: string;
};

function attemptLabel(attempt: Attempt) {
  if (attempt.verifiedAt)
    return "Verified";
  if (attempt.outcome === "passed")
    return "Passed";
  return attempt.outcome === "review" ? "Under Review" : "Failed";
}

const open = (attempt: Attempt | undefined) => !!attempt && attempt.outcome !== "passed" && !attempt.verifiedAt;

function Field({
  label, children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium break-words">{children}</p>
    </div>
  );
}

function StatusPill({ attempt }: { attempt: Attempt }) {
  const label = attemptLabel(attempt);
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

/** The reason once, then each step; a step's own detail only when it says more than the reason. */
function AttemptBody({
  attempt, steps, children,
}: {
  attempt: Attempt;
  steps: Step[];
  children: ReactNode;
}) {
  const said = new Set([
    attempt.summary.trim(),
    (attempt.reasonLabel ?? "").trim(),
  ]);
  return (
    <div className="space-y-3">
      {(attempt.reasonLabel || attempt.summary) && (
        <div className="space-y-0.5 text-xs">
          {attempt.reasonLabel && <p className="font-medium">{attempt.reasonLabel}</p>}
          {attempt.summary && attempt.summary !== attempt.reasonLabel && <p className="text-muted-foreground">{attempt.summary}</p>}
        </div>
      )}
      {steps.length > 0 && (
        <ul className="space-y-1.5 text-xs">
          {steps.map(step => (
            <li
              key={step.key}
              className="space-y-0.5"
            >
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-medium">{step.label}</span>
                <span className="font-medium">{VERDICT_LABEL[step.verdict]}</span>
              </div>
              {!said.has(step.summary.trim()) && <p className="text-muted-foreground">{step.summary}</p>}
            </li>
          ))}
        </ul>
      )}
      {children}
    </div>
  );
}

/** The latest attempt open; older ones as one-line rows, one expanded at a time, scrolling past about four. */
function AttemptList<T extends Attempt>({
  attempts, when, render,
}: {
  attempts: T[];
  when: (iso: string | null) => string;
  render: (attempt: T, latest: boolean) => ReactNode;
}) {
  const [
    expanded,
    setExpanded,
  ] = useState<string | null>(null);
  const [
    latest,
    ...older
  ] = attempts;
  if (!latest)
    return null;
  const number = (index: number) => attempts.length - index;
  return (
    <div className="space-y-2">
      <div className="space-y-3 rounded-lg border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-medium">{`Attempt ${number(0)} · Latest`}</p>
            <p className="text-xs text-muted-foreground">{when(latest.createdAt)}</p>
          </div>
          <StatusPill attempt={latest} />
        </div>
        {render(
          latest,
          true,
        )}
      </div>
      {older.length > 0 && (
        <ol className="max-h-52 divide-y overflow-y-auto rounded-lg border">
          {older.map((attempt, index) => {
            const isOpen = expanded === attempt.id;
            return (
              <li key={attempt.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setExpanded(isOpen ? null : attempt.id)}
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs hover:bg-secondary"
                >
                  <span className="font-medium whitespace-nowrap">{`Attempt ${number(index + 1)}`}</span>
                  <span className="text-muted-foreground whitespace-nowrap">{when(attempt.createdAt)}</span>
                  <StatusPill attempt={attempt} />
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{attempt.reasonLabel ?? ""}</span>
                  <ChevronDown className={cn(
                    "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                    isOpen && "rotate-180",
                  )}
                  />
                </button>
                {isOpen && (
                  <div className="px-3 pb-3">
                    {render(
                      attempt,
                      false,
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function FileButton({
  label, onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg border p-2.5 text-left hover:bg-secondary"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <FileText className="h-4 w-4" />
      </span>
      <span className="font-medium">{label}</span>
      <ExternalLink className="ml-auto h-4 w-4 text-muted-foreground" />
    </button>
  );
}

function VerifyBar({
  note, pending, onVerify,
}: {
  note: string;
  pending: boolean;
  onVerify: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <p className="mr-auto text-xs text-muted-foreground">{note}</p>
      <Button
        size="sm"
        disabled={pending}
        onClick={onVerify}
      >
        Mark as Verified
      </Button>
    </div>
  );
}

/** An applicant's upload-time checks: the ID card (owner operators) and each vehicle's licence, latest attempt first. */
export function OwnerOperatorKycDialog({
  submission, onOpenChange, onUpdated,
}: {
  submission: KycSubmission;
  onOpenChange: (open: boolean) => void;
  /** The row as the server returns it after a verification. */
  onUpdated?: (item: AdminKycSubmission) => void;
}) {
  const { timezone } = usePreferences();
  const verifyId = useVerifyOwnerOperatorIdCheck();
  const verifyVehicle = useVerifyVehicleCheck();
  const check = submission.ownerOperator;
  const when = (iso: string | null) => formatDayMonthYearTimeInTimezone(
    iso,
    timezone,
    "-",
  );
  const idAttempts = check?.attempts ?? [];
  const vehicles = check?.vehicles ?? [];
  const latestId = idAttempts[0];

  const openFile = async (load: () => Promise<{ url: string }>, what: string) => {
    try {
      const { url } = await load();
      window.open(
        url,
        "_blank",
        "noopener,noreferrer",
      );
    }
    catch {
      toast.error(`Couldn't open the ${what}.`);
    }
  };

  const done = (message: string) => ({
    onSuccess: (item: AdminKycSubmission) => {
      toast.success(message);
      if (onUpdated)
        onUpdated(item);
      else
        onOpenChange(false);
    },
    onError: (error: { message: string }) => toast.error(error.message),
  });

  const idSteps = (attempt: OwnerOperatorIdCheckAttempt): Step[] => attempt.steps.map(step => ({
    key: step.step, label: ID_STEP_LABEL[step.step], verdict: step.verdict, summary: step.summary,
  }));
  const vehicleSteps = (attempt: VehicleCheckAttempt): Step[] => attempt.steps.map(step => ({
    key: step.step, label: step.label, verdict: step.verdict, summary: step.summary,
  }));

  const renderId = (attempt: OwnerOperatorIdCheckAttempt, latest: boolean) => (
    <AttemptBody
      attempt={attempt}
      steps={idSteps(attempt)}
    >
      <div className="grid gap-3 text-xs sm:grid-cols-2">
        <Field label="Name on the ID Card">{text(attempt.cardName)}</Field>
        <Field label="Name at the Registry">{text(attempt.registryName)}</Field>
        <Field label="Identification Type">{ID_TYPE_LABEL[String(attempt.identificationType)] ?? "-"}</Field>
        <Field label="Identification Number">{text(attempt.identificationNumber)}</Field>
        <Field label="Provider">{text(attempt.provider)}</Field>
        {attempt.verifiedBy && (
          <Field label="Verified By">{`${attempt.verifiedBy.email} · ${when(attempt.verifiedAt)}`}</Field>
        )}
      </div>
      {attempt.hasFile || latest
        ? (
            <FileButton
              label="View ID card"
              onClick={() => void openFile(
                () => adminPartnerRequests.ownerOperatorIdCheckFile(attempt.id),
                "ID card",
              )}
            />
          )
        : <p className="text-xs text-muted-foreground">This attempt's file was replaced before files were kept.</p>}
    </AttemptBody>
  );

  const renderVehicle = (attempt: VehicleCheckAttempt) => (
    <AttemptBody
      attempt={attempt}
      steps={vehicleSteps(attempt)}
    >
      <div className="grid gap-3 text-xs sm:grid-cols-2">
        <Field label="Plate Entered">{text(attempt.registrationNumber)}</Field>
        <Field label="Plate on the Licence">{text(attempt.licencePlate)}</Field>
        <Field label="Make / Model Entered">{`${attempt.make} ${attempt.model}`}</Field>
        <Field label="Make / Model on the Licence">
          {[
            attempt.licenceMake,
            attempt.licenceModel,
          ].filter(Boolean).join(" ") || "-"}
        </Field>
        <Field label="Owner Expected">{text(attempt.expectedOwner)}</Field>
        <Field label="Owner on the Licence">{text(attempt.licenceOwner)}</Field>
        <Field label="Owner at the Registry">{text(attempt.registryOwner)}</Field>
        <Field label="Licence Expiry">{text(attempt.licenceExpiry)}</Field>
        <Field label="Provider">{text(attempt.provider)}</Field>
        {attempt.verifiedBy && (
          <Field label="Verified By">{`${attempt.verifiedBy.email} · ${when(attempt.verifiedAt)}`}</Field>
        )}
      </div>
      {attempt.hasFile && (
        <FileButton
          label="View vehicle licence"
          onClick={() => void openFile(
            () => adminPartnerRequests.vehicleCheckFile(attempt.id),
            "vehicle licence",
          )}
        />
      )}
    </AttemptBody>
  );

  const vehicleSection = (group: VehicleCheckGroup) => {
    const latest = group.attempts[0];
    return (
      <section
        key={group.vehicleId}
        className="space-y-3 rounded-xl border p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">{`Vehicle ${group.registrationNumber}`}</h3>
            <p className="text-xs text-muted-foreground">
              {`${group.make} ${group.model} · ${group.attemptCount} ${group.attemptCount === 1 ? "attempt" : "attempts"}`}
            </p>
          </div>
          <KycStatusBadge
            status={group.status}
            failed={group.status === "rejected"}
          />
        </div>
        {open(latest) && (
          <VerifyBar
            note="Mark the latest licence verified only after checking it against the vehicle yourself. The applicant can then continue with it."
            pending={verifyVehicle.isPending}
            onVerify={() => verifyVehicle.mutate(
              group.latestCheckId,
              done(`Vehicle licence for ${group.registrationNumber} marked as verified.`),
            )}
          />
        )}
        <AttemptList
          attempts={group.attempts}
          when={when}
          render={renderVehicle}
        />
      </section>
    );
  };

  const applicantLabel = check?.applicantType === "enterprise" ? "Enterprise" : "Owner Operator";

  return (
    <Dialog
      open
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{submission.name}</DialogTitle>
          <DialogDescription>{`${applicantLabel} · ${check?.applicationReference ?? "-"}`}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4">
            <div>
              <p className="font-semibold">Upload Checks</p>
              <p className="text-xs text-muted-foreground">
                {[
                  idAttempts.length > 0 && `ID card: ${idAttempts.length} ${idAttempts.length === 1 ? "attempt" : "attempts"}`,
                  vehicles.length > 0 && `${vehicles.length} ${vehicles.length === 1 ? "vehicle" : "vehicles"}`,
                  `latest ${when(submission.submittedAt)}`,
                ].filter(Boolean).join(" · ")}
              </p>
            </div>
            <KycStatusBadge
              status={submission.status}
              failed={submission.failed}
            />
          </div>

          {check && (
            <section className="space-y-3 rounded-xl border p-4">
              <h3 className="text-sm font-semibold">Applicant</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name on the Application">{text(latestId?.applicantName ?? submission.name)}</Field>
                {latestId && <Field label="Identification Type">{ID_TYPE_LABEL[String(latestId.identificationType)] ?? "-"}</Field>}
                <Field label="Email Address">{text(submission.email)}</Field>
                <Field label="Phone Number">{text(submission.phone)}</Field>
                <Field label="Application">
                  <Link
                    to={`/tenants/onboarding/${check.applicationId}`}
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    {check.applicationReference}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </Field>
              </div>
            </section>
          )}

          {latestId && (
            <section className="space-y-3 rounded-xl border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{`ID Card (${idAttempts.length} ${idAttempts.length === 1 ? "attempt" : "attempts"})`}</h3>
                <StatusPill attempt={latestId} />
              </div>
              {open(latestId) && check?.latestCheckId && (
                <VerifyBar
                  note="This applies to the latest attempt. Mark it verified only after checking the ID card yourself. The applicant can then continue with it."
                  pending={verifyId.isPending}
                  onVerify={() => verifyId.mutate(
                    check.latestCheckId!,
                    done(`${submission.name}'s ID card marked as verified.`),
                  )}
                />
              )}
              <AttemptList
                attempts={idAttempts}
                when={when}
                render={renderId}
              />
            </section>
          )}

          {vehicles.map(vehicleSection)}
        </div>
      </DialogContent>
    </Dialog>
  );
}
