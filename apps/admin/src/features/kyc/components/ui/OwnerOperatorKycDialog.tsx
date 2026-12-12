import type { OwnerOperatorIdCheckAttempt } from "@truckmoov/api/auth/device-partner";
import type { ReactNode } from "react";
import type { KycSubmission } from "@/features/kyc/utils/kycSubmissions";
import {
  adminPartnerRequests, useVerifyOwnerOperatorIdCheck,
} from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import {
  CircleCheck, Clock, ExternalLink, FileText, TriangleAlert,
} from "lucide-react";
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

const STEP_LABEL = {
  ocr: "ID card read",
  name_match: "Name on the ID card",
  registry: "Identity registry",
} as const;

const VERDICT_LABEL = {
  passed: "Passed",
  failed: "Failed",
  unavailable: "Unavailable",
} as const;

function attemptLabel(attempt: OwnerOperatorIdCheckAttempt) {
  if (attempt.verifiedAt)
    return "Verified";
  if (attempt.outcome === "passed")
    return "Passed";
  return attempt.outcome === "review" ? "Under Review" : "Failed";
}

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

/** An owner operator's ID card checks: the latest attempt to act on, and every attempt before it. */
export function OwnerOperatorKycDialog({
  submission, onOpenChange,
}: {
  submission: KycSubmission;
  onOpenChange: (open: boolean) => void;
}) {
  const { timezone } = usePreferences();
  const verify = useVerifyOwnerOperatorIdCheck();
  const check = submission.ownerOperator;
  const when = (iso: string | null) => formatDayMonthYearTimeInTimezone(
    iso,
    timezone,
    "-",
  );
  const verifiedBy = check?.verifiedBy?.email ?? null;
  const decidable = !!check && (submission.failed || submission.status === "manual_review");

  const openFile = async (attemptId: string) => {
    try {
      const { url } = await adminPartnerRequests.ownerOperatorIdCheckFile(attemptId);
      window.open(
        url,
        "_blank",
        "noopener,noreferrer",
      );
    }
    catch {
      toast.error("Couldn't open the ID card.");
    }
  };

  const markVerified = () => check && verify.mutate(
    check.latestCheckId,
    {
      onSuccess: () => {
        toast.success(`${submission.name}'s ID card marked as verified.`);
        onOpenChange(false);
      },
      onError: (error: { message: string }) => toast.error(error.message),
    },
  );

  const latestNote = !check
    ? null
    : check.outcome === "passed"
      ? {
          tone: "success", title: "The latest ID card passed the automatic checks", body: check.summary,
        }
      : check.outcome === "review"
        ? {
            tone: "warning", title: check.reasonLabel ?? "Needs a manual review", body: check.summary,
          }
        : {
            tone: "warning", title: check.reasonLabel ?? "Automatic check failed", body: check.summary,
          };

  return (
    <Dialog
      open
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{submission.name}</DialogTitle>
          <DialogDescription>{`Owner Operator · ${check?.applicationReference ?? "-"}`}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4">
            <div>
              <p className="font-semibold">ID Card Check</p>
              <p className="text-xs text-muted-foreground">
                {check
                  ? `Latest attempt ${when(check.createdAt)} · ${check.attemptCount} ${check.attemptCount === 1 ? "attempt" : "attempts"}`
                  : `Uploaded ${when(submission.submittedAt)}`}
              </p>
            </div>
            <KycStatusBadge
              status={submission.status}
              failed={submission.failed}
            />
          </div>

          {latestNote && (
            <div
              className={cn(
                "flex gap-3 rounded-xl border p-4",
                latestNote.tone === "success" ? "border-success/40 bg-success/10" : "border-warning/40 bg-warning/10",
              )}
            >
              {latestNote.tone === "success"
                ? <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                : check?.outcome === "review"
                  ? <Clock className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                  : <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />}
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-medium">{latestNote.title}</p>
                <p className="text-xs text-muted-foreground">{latestNote.body}</p>
                {verifiedBy && (
                  <p className="text-xs text-muted-foreground">
                    {`Marked as verified by ${verifiedBy} on ${when(check?.verifiedAt ?? null)}. The applicant can continue with this ID card.`}
                  </p>
                )}
              </div>
            </div>
          )}

          {decidable && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <p className="mr-auto text-xs text-muted-foreground">
                This applies to the latest attempt. Mark it verified only after checking the ID card yourself. The applicant can then continue with it.
              </p>
              <Button
                size="sm"
                disabled={verify.isPending}
                onClick={markVerified}
              >
                Mark as Verified
              </Button>
            </div>
          )}

          {check && (
            <>
              <section className="space-y-3 rounded-xl border p-4">
                <h3 className="text-sm font-semibold">Applicant</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Name on the Application">{text(check.applicantName)}</Field>
                  <Field label="Identification Type">{ID_TYPE_LABEL[String(check.identificationType)] ?? "-"}</Field>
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

              <section className="space-y-3 rounded-xl border p-4">
                <h3 className="text-sm font-semibold">{`ID Card Attempts (${check.attemptCount})`}</h3>
                <ol className="space-y-3">
                  {check.attempts.map((attempt, index) => {
                    const latest = attempt.id === check.latestCheckId;
                    const label = attemptLabel(attempt);
                    return (
                      <li
                        key={attempt.id}
                        className="space-y-3 rounded-lg border p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-medium">
                              {`Attempt ${check.attempts.length - index}${latest ? " · Latest" : ""}`}
                            </p>
                            <p className="text-xs text-muted-foreground">{when(attempt.createdAt)}</p>
                          </div>
                          <Badge
                            variant="outline"
                            className={cn(
                              "whitespace-nowrap rounded-full",
                              statusToneClass(label),
                            )}
                          >
                            {label}
                          </Badge>
                        </div>
                        {(attempt.reasonLabel || attempt.summary) && (
                          <div className="space-y-0.5 text-xs">
                            {attempt.reasonLabel && <p className="font-medium">{attempt.reasonLabel}</p>}
                            <p className="text-muted-foreground">{text(attempt.summary)}</p>
                          </div>
                        )}
                        {attempt.steps.length > 0 && (
                          <ul className="space-y-1.5 text-xs">
                            {attempt.steps.map(step => (
                              <li
                                key={step.step}
                                className="space-y-0.5"
                              >
                                <div className="flex flex-wrap justify-between gap-2">
                                  <span className="font-medium">{STEP_LABEL[step.step]}</span>
                                  <span className="font-medium">{VERDICT_LABEL[step.verdict]}</span>
                                </div>
                                <p className="text-muted-foreground">{step.summary}</p>
                              </li>
                            ))}
                          </ul>
                        )}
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
                              <button
                                type="button"
                                onClick={() => void openFile(attempt.id)}
                                className="flex w-full items-center gap-3 rounded-lg border p-2.5 text-left hover:bg-secondary"
                              >
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                  <FileText className="h-4 w-4" />
                                </span>
                                <span className="font-medium">View ID card</span>
                                <ExternalLink className="ml-auto h-4 w-4 text-muted-foreground" />
                              </button>
                            )
                          : <p className="text-xs text-muted-foreground">This attempt's file was replaced before files were kept.</p>}
                      </li>
                    );
                  })}
                </ol>
              </section>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
