import type { ReactNode } from "react";
import type { KycSubmission } from "@/features/kyc/utils/kycSubmissions";
import { useQueryClient } from "@tanstack/react-query";
import { getSystemOnboardingApplicationDocumentLinkQueryOptions } from "@truckmoov/api/auth";
import { useVerifyOwnerOperatorIdCheck } from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import {
  ExternalLink, FileText, TriangleAlert,
} from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { usePreferences } from "@/contexts/PreferencesContext";
import { KycStatusBadge } from "@/features/kyc/components/ui/KycStatusBadge";
import {
  ID_TYPE_LABEL, text,
} from "@/features/kyc/utils/kycSubmissions";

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

/** An owner operator's ID card upload that failed the onboarding checks. */
export function OwnerOperatorKycDialog({
  submission, onOpenChange,
}: {
  submission: KycSubmission;
  onOpenChange: (open: boolean) => void;
}) {
  const { timezone } = usePreferences();
  const verify = useVerifyOwnerOperatorIdCheck();
  const queryClient = useQueryClient();
  const check = submission.ownerOperator;
  const verifiedBy = submission.decidedBy?.kind === "admin" ? submission.decidedBy.email : null;

  const openDocument = async () => {
    if (!check)
      return;
    try {
      const { data } = await queryClient.fetchQuery(getSystemOnboardingApplicationDocumentLinkQueryOptions(
        check.applicationId,
        check.documentId,
      ));
      window.open(
        data.url,
        "_blank",
        "noopener,noreferrer",
      );
    }
    catch {
      toast.error("Couldn't open the ID card.");
    }
  };

  const markVerified = () => verify.mutate(
    submission.id,
    {
      onSuccess: () => {
        toast.success(`${submission.name}'s ID card marked as verified.`);
        onOpenChange(false);
      },
      onError: (error: { message: string }) => toast.error(error.message),
    },
  );

  const comparedName = check?.reason === "name_mismatch"
    ? {
        label: "Name on the ID Card", value: check.cardName,
      }
    : check?.reason === "registry_mismatch"
      ? {
          label: "Name at the Registry", value: check.registryName,
        }
      : null;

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
                {`Uploaded ${formatDayMonthYearTimeInTimezone(
                  submission.submittedAt,
                  timezone,
                  "-",
                )}`}
              </p>
            </div>
            <KycStatusBadge
              status={submission.status}
              failed={submission.failed}
            />
          </div>

          <div className="flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-medium">{check?.reasonLabel ?? "Automatic check failed"}</p>
              <p className="text-xs text-muted-foreground">{check?.summary ?? submission.decisionReason ?? "-"}</p>
              {verifiedBy && (
                <p className="text-xs text-muted-foreground">
                  {`Marked as verified by ${verifiedBy} on ${formatDayMonthYearTimeInTimezone(
                    submission.decidedAt,
                    timezone,
                    "-",
                  )}. The applicant can continue with this ID card.`}
                </p>
              )}
            </div>
          </div>

          {submission.failed && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <p className="mr-auto text-xs text-muted-foreground">
                Mark it verified only after checking the ID card yourself. The applicant can then continue with it.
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
                <h3 className="text-sm font-semibold">Checks</h3>
                <ul className="space-y-2 text-xs">
                  {check.steps.map(step => (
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
              </section>

              <section className="space-y-3 rounded-xl border p-4">
                <h3 className="text-sm font-semibold">Applicant</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Name on the Application">{check.applicantName}</Field>
                  {comparedName && <Field label={comparedName.label}>{text(comparedName.value)}</Field>}
                  <Field label="Identification Type">{ID_TYPE_LABEL[String(check.identificationType)] ?? "-"}</Field>
                  <Field label="Identification Number">{text(check.identificationNumber)}</Field>
                  <Field label="Email Address">{text(submission.email)}</Field>
                  <Field label="Phone Number">{text(submission.phone)}</Field>
                  <Field label="Provider">{text(check.provider)}</Field>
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
                <h3 className="text-sm font-semibold">Document</h3>
                <button
                  type="button"
                  onClick={() => void openDocument()}
                  className="flex w-full items-center gap-3 rounded-lg border p-3 text-left hover:bg-secondary"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <FileText className="h-4 w-4" />
                  </span>
                  <span className="font-medium">Identification Card</span>
                  <ExternalLink className="ml-auto h-4 w-4 text-muted-foreground" />
                </button>
              </section>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
