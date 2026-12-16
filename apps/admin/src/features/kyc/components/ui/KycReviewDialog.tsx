import type { KycDocumentInfo } from "@truckmoov/api/auth/device-partner";
import type { ReactNode } from "react";
import type { KycSubmission } from "@/features/kyc/utils/kycSubmissions";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  adminDevicePartnerQueryOptions,
  adminInstallerKycQueryOptions,
  adminPartnerRequests,
  useDecideDevicePartnerKyc,
  useDecideInstallerKyc,
} from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import {
  FileText, TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/shadcn/form";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Textarea } from "@/components/shadcn/textarea";
import { usePreferences } from "@/contexts/PreferencesContext";
import { capabilityLabel } from "@/features/installers/installerOptions";
import { KycStatusBadge } from "@/features/kyc/components/ui/KycStatusBadge";
import {
  DOCUMENT_LABEL,
  ID_TYPE_LABEL,
  INSTALLER_DOCUMENTS,
  list,
  PARTNER_DOCUMENTS,
  text,
} from "@/features/kyc/utils/kycSubmissions";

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

function Section({
  title, children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-xl border p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

const joined = (items: string[]) => (items.length ? items.join(", ") : "-");

const rejectSchema = z.object({
  reason: z.string().trim().min(
    1,
    "Enter the reason for rejecting this KYC.",
  ),
});

function RejectForm({
  pending, onCancel, onConfirm,
}: {
  pending: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const form = useForm<z.infer<typeof rejectSchema>>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: "" },
  });
  return (
    <Form {...form}>
      <form
        className="space-y-2 rounded-xl border p-4"
        onSubmit={form.handleSubmit(v => onConfirm(v.reason.trim()))}
      >
        <FormField
          control={form.control}
          name="reason"
          render={({ field }) => (
            <FormItem className="space-y-2">
              <FormLabel>Reason for rejection</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="rounded-xl"
                  placeholder="Explain what needs to be corrected"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="destructive"
            size="sm"
            disabled={pending}
          >
            Confirm Rejection
          </Button>
        </div>
      </form>
    </Form>
  );
}

function DocumentRow({
  label, doc, onOpen,
}: {
  label: string;
  doc: KycDocumentInfo | null | undefined;
  onOpen: () => void;
}) {
  const { timezone } = usePreferences();
  return (
    <li className="flex items-center gap-3 rounded-lg border p-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <FileText className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{label}</p>
        {doc
          ? (
              // The design shows no way to open a document; the file name opens it.
              <button
                type="button"
                onClick={onOpen}
                className="block max-w-full truncate text-left text-xs text-muted-foreground hover:text-foreground hover:underline"
              >
                {[
                  doc.fileName,
                  `${Math.max(
                    1,
                    Math.round(doc.size / 1024),
                  )} KB`,
                  `Uploaded ${formatDayMonthYearTimeInTimezone(
                    doc.uploadedAt,
                    timezone,
                  )}`,
                ].join(" · ")}
              </button>
            )
          : <p className="truncate text-xs text-muted-foreground">Not provided</p>}
      </div>
      <Badge className="rounded-full">{doc ? "Uploaded" : "Missing"}</Badge>
    </li>
  );
}

/** The design's KYC review: details read-only, approve or reject while it waits for a person. */
export function KycReviewDialog({
  submission, onOpenChange,
}: {
  submission: KycSubmission | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { timezone } = usePreferences();
  const [
    rejecting,
    setRejecting,
  ] = useState(false);
  const decidePartner = useDecideDevicePartnerKyc();
  const decideInstaller = useDecideInstallerKyc();
  const isPartner = submission?.type === "Device Partner";
  const partnerQuery = useQuery({
    ...adminDevicePartnerQueryOptions(submission?.id ?? ""),
    enabled: !!submission && isPartner,
  });
  const installerQuery = useQuery({
    ...adminInstallerKycQueryOptions(submission?.id ?? ""),
    enabled: submission?.type === "Installer",
  });
  // Only partners and installers have this KYC; an owner operator has its own dialog.
  if (!submission || (submission.type !== "Device Partner" && submission.type !== "Installer"))
    return null;

  const { type } = submission;
  const partner = partnerQuery.data;
  const detail = isPartner ? partnerQuery : installerQuery;
  const kyc = isPartner ? partner?.kyc : installerQuery.data;
  const f = kyc?.fields ?? {};
  const checks = kyc?.checks ?? submission.checks;
  const failed = kyc?.failed ?? submission.failed;
  const decidable = submission.status === "manual_review" || failed;
  const pending = decidePartner.isPending || decideInstaller.isPending;

  const decide = (approve: boolean, reason?: string) => {
    const callbacks = {
      onSuccess: () => {
        toast.success(approve ? `${submission.name}'s KYC approved.` : `${submission.name}'s KYC rejected.`);
        setRejecting(false);
        onOpenChange(false);
      },
      onError: (error: { message: string }) => toast.error(error.message),
    };
    if (isPartner) {
      decidePartner.mutate(
        {
          partnerId: submission.id, approve, reason,
        },
        callbacks,
      );
    }
    else {
      decideInstaller.mutate(
        {
          installerId: submission.id, approve, reason,
        },
        callbacks,
      );
    }
  };

  const openDocument = async (docType: string) => {
    try {
      const { url } = isPartner
        ? await adminPartnerRequests.kycDocumentLink({
            partnerId: submission.id, type: docType,
          })
        : await adminPartnerRequests.installerKycDocumentLink({
            installerId: submission.id, type: docType,
          });
      window.open(
        url,
        "_blank",
        "noopener,noreferrer",
      );
    }
    catch {
      toast.error("Couldn't open the document.");
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open)
          setRejecting(false);
        onOpenChange(open);
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{submission.name}</DialogTitle>
          <DialogDescription>{`${type} · ${submission.company ?? "-"}`}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4">
            <div>
              <p className="font-semibold">{`${type} KYC`}</p>
              <p className="text-xs text-muted-foreground">
                {`Submitted ${formatDayMonthYearTimeInTimezone(
                  submission.submittedAt,
                  timezone,
                  "-",
                )}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <KycStatusBadge
                status={submission.status}
                failed={failed}
              />
            </div>
          </div>

          {decidable && (
            <>
              <div className="flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <p className="font-medium">Automatic check failed</p>
                    <p className="text-xs text-muted-foreground">
                      {submission.decisionReason ? `${submission.decisionReason} ` : ""}
                      {failed
                        ? "The registry checks rejected this KYC. Check the details below; you can still approve it."
                        : "This KYC was not decided by the system. Check the details below, then approve or reject it yourself."}
                    </p>
                  </div>
                  {checks.length > 0 && (
                    <ul className="space-y-1 text-xs">
                      {checks.map(c => (
                        <li
                          key={c.check}
                          className="flex flex-wrap justify-between gap-2"
                        >
                          <span>{c.label}</span>
                          <span className="font-medium">{c.verdict}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              {rejecting
                ? (
                    <RejectForm
                      pending={pending}
                      onCancel={() => setRejecting(false)}
                      onConfirm={reason => decide(
                        false,
                        reason,
                      )}
                    />
                  )
                : (
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={pending}
                        onClick={() => setRejecting(true)}
                      >
                        Reject KYC
                      </Button>
                      <Button
                        size="sm"
                        disabled={pending}
                        onClick={() => decide(true)}
                      >
                        Approve KYC
                      </Button>
                    </div>
                  )}
            </>
          )}

          {!decidable && (submission.decisionReason || checks.length > 0) && (
            <section className="space-y-2 rounded-xl border p-4">
              <h3 className="text-sm font-semibold">Decision</h3>
              {submission.decisionReason && <p className="text-xs text-muted-foreground">{submission.decisionReason}</p>}
              {checks.length > 0 && (
                <ul className="space-y-1 text-xs">
                  {checks.map(c => (
                    <li
                      key={c.check}
                      className="flex flex-wrap justify-between gap-2"
                    >
                      <span>{c.label}</span>
                      <span className="font-medium">{c.verdict}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {detail.isLoading && <Skeleton className="h-48 w-full rounded-xl" />}
          {detail.isError && (
            <div className="flex items-center gap-2 rounded-xl border p-4 text-muted-foreground">
              Couldn't load the KYC details.
              <Button
                variant="link"
                className="h-auto p-0"
                onClick={() => void detail.refetch()}
              >
                Try again
              </Button>
            </div>
          )}

          {detail.isLoading || detail.isError
            ? null
            : isPartner
              ? (
                  <>
                    <Section title="Company Profile">
                      <Field label="Company Name">{text(f.companyName ?? submission.company)}</Field>
                      <Field label="Registration Number">{text(f.cacNumber)}</Field>
                      <Field label="Tax Identification Number">{text(f.tin)}</Field>
                      <Field label="Company Logo">
                        {partner?.logoUrl
                          ? (
                              <img
                                src={partner.logoUrl}
                                alt={`${submission.company ?? submission.name} logo`}
                                className="h-12 w-12 rounded-md border object-contain"
                              />
                            )
                          : "-"}
                      </Field>
                    </Section>
                    <Section title="Contact Information">
                      <Field label="Contact Person">{text(f.contactName ?? partner?.contactName)}</Field>
                      <Field label="Contact Person's ID">{ID_TYPE_LABEL[String(f.contactIdType)] ?? "-"}</Field>
                      <Field label="Contact Person's ID Number">{text(f.contactIdNumber)}</Field>
                      <Field label="Email Address">{text(f.companyEmail ?? partner?.email ?? submission.email)}</Field>
                      <Field label="Phone Number">{text(f.companyPhone ?? partner?.phoneNumber)}</Field>
                    </Section>
                    <Section title="Business Address">
                      <Field label="Address">{text(f.address)}</Field>
                      <Field label="State">{text(f.state)}</Field>
                      <Field label="City">{text(f.city)}</Field>
                    </Section>
                  </>
                )
              : (
                  <>
                    <Section title="Your Profile">
                      {/* ponytail: the installer KYC has no profile picture field yet. */}
                      <Field label="Profile Picture">Not provided</Field>
                      <Field label="First Name">{text(f.firstName ?? submission.name.split(" ")[0])}</Field>
                      <Field label="Middle Name">{text(f.middleName)}</Field>
                      <Field label="Last Name">{text(f.lastName)}</Field>
                      <Field label="Email Address">{text(f.email ?? submission.email)}</Field>
                      <Field label="Phone Number">{text(f.phoneNumber)}</Field>
                      <Field label="Device Partner">{text(submission.company)}</Field>
                    </Section>
                    <Section title="Location and Service Areas">
                      {/* ponytail: the installer KYC has no residential address field. */}
                      <Field label="Residential Address">-</Field>
                      <Field label="State">{text(f.state)}</Field>
                      <Field label="City">{text(f.city)}</Field>
                      <Field label="Local Government Area">{text(f.lga)}</Field>
                      <Field label="Service Area">{joined(list(f.serviceAreas))}</Field>
                    </Section>
                    <Section title="Installer Capabilities">
                      <Field label="Installer Capabilities">{joined(list(f.capabilities).map(capabilityLabel))}</Field>
                    </Section>
                    <Section title="Identification">
                      <Field label="Form of Identification">{ID_TYPE_LABEL[String(f.idType)] ?? "-"}</Field>
                      <Field label="Identification Number">{text(f.idNumber)}</Field>
                    </Section>
                  </>
                )}

          {kyc && (
            <section className="space-y-3 rounded-xl border p-4">
              <h3 className="text-sm font-semibold">Documents</h3>
              <ul className="space-y-2">
                {(isPartner ? PARTNER_DOCUMENTS : INSTALLER_DOCUMENTS).map(docType => (
                  <DocumentRow
                    key={docType}
                    label={DOCUMENT_LABEL[docType] ?? docType}
                    doc={kyc.documents[docType]}
                    onOpen={() => void openDocument(docType)}
                  />
                ))}
              </ul>
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
