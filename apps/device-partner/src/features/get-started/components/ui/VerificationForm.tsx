import type { VerificationDraft } from "@/shared/stores/onboardingStore";
import {
  formatDayMonthYear, nowIso,
} from "@truckmoov/app-core/utils/time-utils";
import {
  CheckCircle2, FileText, Upload,
} from "lucide-react";
import {
  useEffect, useRef, useState,
} from "react";
import { toast } from "sonner";
import {
  Avatar, AvatarFallback, AvatarImage,
} from "@/components/shadcn/avatar";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Progress } from "@/components/shadcn/progress";
import {
  DOCUMENT_TYPES,
  MAX_DOCUMENT_BYTES,
  validateVerification,
  VERIFICATION_DOCUMENTS,
  verificationProgress,
} from "@/features/get-started/utils/verification";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import {
  CitySelect, StateSelect,
} from "@/shared/components/ui/LocationSelects";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useOnboardingStore } from "@/shared/stores/onboardingStore";
import { DEMO_PARTNER } from "@/shared/utils/demoPartner";

type TextField = "company" | "contact" | "email" | "phone" | "registrationNumber" | "taxId";

const EMPTY_DRAFT: VerificationDraft = {
  company: DEMO_PARTNER.organizationName,
  contact: DEMO_PARTNER.contactName,
  email: DEMO_PARTNER.email,
  phone: DEMO_PARTNER.phone,
  address: DEMO_PARTNER.address,
  state: "",
  city: "",
  registrationNumber: "",
  taxId: "",
  documents: {},
};

/**
 * The Device Partner Verification form, inside Get Started (`?screen=verification`).
 * ponytail: no verification endpoint yet. The draft, documents (name and size only) and the
 * submission are kept in the browser, as in the design app's demo.
 */
export function VerificationForm({ onSubmitted }: { onSubmitted: () => void }) {
  const submittedAt = useOnboardingStore(s => s.verificationSubmittedAt);
  const savedDraft = useOnboardingStore(s => s.draft);
  const saveDraft = useOnboardingStore(s => s.saveDraft);
  const submitVerification = useOnboardingStore(s => s.submitVerification);
  const submitted = !!submittedAt;

  const initial = () => savedDraft ?? EMPTY_DRAFT;
  const [
    form,
    setForm,
  ] = useState<VerificationDraft>(initial);
  const [
    editing,
    setEditing,
  ] = useState(!submitted);
  const [
    showErrors,
    setShowErrors,
  ] = useState(false);
  const [
    logoUrl,
    setLogoUrl,
  ] = useState<string | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);

  const progress = verificationProgress(form);
  const errors = showErrors ? validateVerification(form) : {};

  useEffect(
    () => {
      if (!submitted)
        saveDraft(form);
    },
    [
      form,
      submitted,
      saveDraft,
    ],
  );

  const update = (patch: Partial<VerificationDraft>) => setForm(f => ({
    ...f,
    ...patch,
  }));

  const fieldError = (k: string) => (errors[k] ? <p className="text-xs text-destructive">{errors[k]}</p> : null);

  const addDocument = (key: string, file: File | undefined) => {
    if (!file)
      return;
    if (!DOCUMENT_TYPES.includes(file.type)) {
      toast.error("Please choose a PDF, JPG or PNG file.");
      return;
    }
    if (file.size > MAX_DOCUMENT_BYTES) {
      toast.error("The file is larger than 5MB. Please choose a smaller one.");
      return;
    }
    update({
      documents: {
        ...form.documents,
        [key]: {
          name: file.name,
          size: file.size,
          uploadedAt: nowIso(),
        },
      },
    });
  };

  const submit = () => {
    setShowErrors(true);
    if (Object.keys(validateVerification(form)).length) {
      toast.error("Please complete the highlighted fields before submitting.");
      return;
    }
    submitVerification({
      ...form,
      company: form.company.trim(),
      contact: form.contact.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      registrationNumber: form.registrationNumber.trim(),
      taxId: form.taxId.trim(),
    });
    setEditing(false);
    setShowErrors(false);
    toast.success("Verification submitted.");
    onSubmitted();
  };

  const field = (key: TextField, label: string, required = true, placeholder?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`kyc-${key}`}>
        {label}
        {required ? " (Required)" : ""}
      </Label>
      <Input
        id={`kyc-${key}`}
        disabled={!editing}
        placeholder={placeholder}
        value={form[key]}
        onChange={e => update({ [key]: e.target.value })}
      />
      {fieldError(key)}
    </div>
  );

  return (
    <div
      className="space-y-6"
      data-testid="dp-kyc"
    >
      <Card className="rounded-2xl">
        <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Verification</CardTitle>
            <CardDescription>Tell FleetPro about your company and upload the documents that verify it.</CardDescription>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <StatusBadge value={submitted ? "Submitted" : "Not Started"} />
            {submitted && !editing && (
              <Button
                variant="outline"
                onClick={() => setEditing(true)}
              >
                Update Details
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">
              {progress.completed}
              {" "}
              of
              {" "}
              {progress.total}
              {" "}
              required items completed
            </span>
            <span className="font-medium">
              {progress.percent}
              %
            </span>
          </div>
          <Progress
            value={progress.percent}
            aria-label="Verification completion"
          />
          {submitted && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-success" />
              Submitted on
              {" "}
              {formatDayMonthYear(submittedAt)}
              .
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="text-base">Company Profile</CardTitle>
          <CardDescription>Your company and the person FleetPro should contact.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              {logoUrl && (
                <AvatarImage
                  src={logoUrl}
                  alt="Company logo"
                />
              )}
              <AvatarFallback>
                {(form.company || "?").slice(
                  0,
                  2,
                ).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-sm font-medium">Company Logo</p>
              <p className="mb-2 text-xs text-muted-foreground">PNG or JPG, up to 2MB.</p>
              <Button
                variant="outline"
                size="sm"
                disabled={!editing}
                onClick={() => logoInput.current?.click()}
              >
                <Upload className="mr-1 h-4 w-4" />
                {logoUrl ? "Change Logo" : "Upload Logo"}
              </Button>
              <input
                ref={logoInput}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  // ponytail: preview only, nothing is uploaded until a logo endpoint exists.
                  if (file)
                    setLogoUrl(URL.createObjectURL(file));
                  e.target.value = "";
                }}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {field(
              "company",
              "Company Name",
            )}
            {field(
              "contact",
              "Contact Person's Name",
            )}
            {field(
              "email",
              "Company Email Address",
            )}
            {field(
              "phone",
              "Company Phone Number",
            )}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="kyc-address">Company Address (Required)</Label>
              <Input
                id="kyc-address"
                disabled={!editing}
                value={form.address}
                onChange={e => update({ address: e.target.value })}
              />
              {fieldError("address")}
            </div>
            <div className={`space-y-1.5 ${editing ? "" : "pointer-events-none opacity-60"}`}>
              <Label>State (Required)</Label>
              <StateSelect
                value={form.state}
                onChange={state => update({
                  state,
                  city: state === form.state ? form.city : "",
                })}
              />
              {fieldError("state")}
            </div>
            <div className={`space-y-1.5 ${editing ? "" : "pointer-events-none opacity-60"}`}>
              <Label>City (Required)</Label>
              <CitySelect
                state={form.state}
                value={form.city}
                onChange={city => update({ city })}
              />
              {fieldError("city")}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="text-base">Company Verification</CardTitle>
          <CardDescription>Registration details used to confirm your company is active.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            {field(
              "registrationNumber",
              "CAC Registration Number",
              true,
              "e.g. RC 1234567",
            )}
            {field(
              "taxId",
              "Tax Identification Number",
              false,
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="text-base">Verification Documents</CardTitle>
          <CardDescription>PDF, JPG or PNG, up to 5MB each.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {VERIFICATION_DOCUMENTS.map((doc) => {
            const file = form.documents[doc.key];
            return (
              <div
                key={doc.key}
                className="flex flex-wrap items-center gap-3 rounded-xl border p-3"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {doc.label}
                    {doc.required ? " (Required)" : " (Optional)"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {file ? `${file.name}, added ${formatDayMonthYear(file.uploadedAt)}` : doc.description}
                  </p>
                  {fieldError(`doc_${doc.key}`)}
                </div>
                {file && <StatusBadge value="Uploaded" />}
                <label className={editing ? "cursor-pointer" : "pointer-events-none opacity-60"}>
                  <span className="inline-flex h-9 items-center rounded-xl border px-3 text-sm font-medium hover:bg-muted/50">
                    <Upload className="mr-1 h-4 w-4" />
                    {file ? "Replace" : "Upload"}
                  </span>
                  <input
                    type="file"
                    aria-label={`Upload ${doc.label}`}
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="sr-only"
                    disabled={!editing}
                    onChange={(e) => {
                      addDocument(
                        doc.key,
                        e.target.files?.[0],
                      );
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {editing && (
        <div className="flex gap-2">
          <Button onClick={submit}>{submitted ? "Resubmit Verification" : "Submit Verification"}</Button>
          {submitted && (
            <Button
              variant="outline"
              onClick={() => {
                setForm(initial());
                setShowErrors(false);
                setEditing(false);
              }}
            >
              Cancel
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
