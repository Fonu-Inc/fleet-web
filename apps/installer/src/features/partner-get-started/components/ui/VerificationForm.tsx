import type {
  KycView, PartnerKycDocumentType,
} from "@truckmoov/api/auth/device-partner";
import type { VerificationDraft } from "@/shared/stores/partnerOnboardingStore";
import { useQuery } from "@tanstack/react-query";
import {
  partnerKycQueryOptions,
  partnerProfileQueryOptions,
  useSavePartnerKyc,
  useSubmitPartnerKyc,
  useUploadPartnerKycDocument,
  useUploadPartnerLogo,
} from "@truckmoov/api/auth/device-partner";
import {
  formatDayMonthYear, nowIso,
} from "@truckmoov/app-core/utils/time-utils";
import {
  AlertCircle, CheckCircle2, FileText, Upload,
} from "lucide-react";
import {
  useEffect, useRef, useState,
} from "react";
import { toast } from "sonner";
import { QueryState } from "@/components/QueryState";
import {
  Avatar, AvatarFallback, AvatarImage,
} from "@/components/shadcn/avatar";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Progress } from "@/components/shadcn/progress";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import {
  DOCUMENT_TYPES,
  isKycDone,
  MAX_DOCUMENT_BYTES,
  MAX_LOGO_BYTES,
  validateVerification,
  VERIFICATION_DOCUMENTS,
  verificationProgress,
} from "@/features/partner-get-started/utils/verification";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import {
  CitySelect, StateSelect,
} from "@/shared/components/ui/LocationSelects";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useOnboardingStore } from "@/shared/stores/partnerOnboardingStore";
import { ID_TYPE_LABELS } from "@/shared/utils/kyc";

type TextField = "company" | "contactFirstName" | "contactMiddleName" | "contactLastName" | "contactIdNumber" | "email" | "phone" | "registrationNumber" | "taxId";

/** The form's document keys and the API's document types. */
const DOCUMENT_TYPE: Record<string, PartnerKycDocumentType> = {
  cac: "certificate_of_incorporation",
  address: "proof_of_address",
  contactId: "contact_id",
  tin: "tin_certificate",
};

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** The invite's single contact name as first, middle and last, until the partner saves the parts. */
function contactParts(f: Record<string, unknown>, invitedName = "") {
  if (str(f.contactFirstName) || str(f.contactLastName)) {
    return {
      contactFirstName: str(f.contactFirstName), contactMiddleName: str(f.contactMiddleName), contactLastName: str(f.contactLastName),
    };
  }
  const words = (str(f.contactName) || invitedName).trim().split(/\s+/).filter(Boolean);
  return {
    contactFirstName: words[0] ?? "",
    contactMiddleName: words.length > 2 ? words.slice(
      1,
      -1,
    ).join(" ") : "",
    contactLastName: words.length > 1 ? words[words.length - 1] : "",
  };
}

const ID_TYPE_OPTIONS = Object.entries(ID_TYPE_LABELS);

/** The saved KYC as the form's draft; the partner's invite details fill what KYC has not stored yet. */
function draftFromKyc(kyc: KycView, partner?: {
  companyName: string; contactName: string; email: string; phoneNumber: string;
}): VerificationDraft {
  const f = kyc.fields;
  return {
    company: str(f.companyName) || partner?.companyName || "",
    ...contactParts(
      f,
      partner?.contactName,
    ),
    contactIdType: str(f.contactIdType),
    contactIdNumber: str(f.contactIdNumber),
    email: str(f.companyEmail) || partner?.email || "",
    phone: str(f.companyPhone) || partner?.phoneNumber || "",
    address: str(f.address),
    state: str(f.state),
    city: str(f.city),
    registrationNumber: str(f.cacNumber),
    taxId: str(f.tin),
    documents: Object.fromEntries(Object.entries(DOCUMENT_TYPE).flatMap(([
      key,
      type,
    ]) => {
      const doc = kyc.documents[type];
      return doc ? [
        [
          key,
          {
            name: doc.fileName, size: doc.size, uploadedAt: doc.uploadedAt,
          },
        ],
      ] : [];
    })),
  };
}

/** Load the saved KYC before showing the form, so its fields start from the server. */
export function VerificationForm({ onSubmitted }: { onSubmitted: () => void }) {
  const kyc = useQuery(partnerKycQueryOptions());
  const profile = useQuery(partnerProfileQueryOptions());
  return (
    <QueryState
      query={{
        isLoading: kyc.isLoading || profile.isLoading,
        isError: kyc.isError,
        error: kyc.error,
        refetch: kyc.refetch,
      }}
      errorMessage="Verification could not be loaded."
    >
      {kyc.data && (
        <VerificationFormBody
          kyc={kyc.data}
          initialLogo={profile.data?.logoUrl ?? null}
          seed={draftFromKyc(
            kyc.data,
            profile.data,
          )}
          onSubmitted={onSubmitted}
        />
      )}
    </QueryState>
  );
}

/** The Device Partner Verification form, inside Get Started (`?screen=verification`). */
function VerificationFormBody({
  kyc, seed, initialLogo, onSubmitted,
}: {
  kyc: KycView;
  seed: VerificationDraft;
  initialLogo: string | null;
  onSubmitted: () => void;
}) {
  // Typing is kept as a browser draft; the server validates and stores fields on submit.
  const savedDraft = useOnboardingStore(s => s.draft);
  const saveDraft = useOnboardingStore(s => s.saveDraft);
  const saveKyc = useSavePartnerKyc();
  const submitKyc = useSubmitPartnerKyc();
  const uploadDocument = useUploadPartnerKycDocument();
  const uploadLogo = useUploadPartnerLogo();
  const submittedAt = kyc.submittedAt;
  const submitted = isKycDone(kyc.status);

  // A draft saved by an older form can lack fields or hold them in another shape: those come from the server.
  const initial = (): VerificationDraft => {
    const draft = (submitted ? {} : savedDraft ?? {}) as Record<string, unknown>;
    const merged = { ...seed } as Record<string, unknown>;
    for (const key of Object.keys(seed)) {
      if (key !== "documents" && typeof draft[key] === typeof merged[key])
        merged[key] = draft[key];
    }
    return merged as VerificationDraft;
  };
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
  ] = useState<string | null>(initialLogo);
  const logoInputRef = useRef<HTMLInputElement>(null);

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

  const addDocument = async (key: string, file: File | undefined) => {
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
    try {
      await uploadDocument.mutateAsync({
        type: DOCUMENT_TYPE[key], file,
      });
    }
    catch (error) {
      toast.error((error as Error).message);
      return;
    }
    setForm(f => ({
      ...f,
      documents: {
        ...f.documents,
        [key]: {
          name: file.name,
          size: file.size,
          uploadedAt: nowIso(),
        },
      },
    }));
  };

  const changeLogo = (file: File | undefined) => {
    if (!file)
      return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      toast.error("The image is larger than 2MB. Please choose a smaller one.");
      return;
    }
    uploadLogo.mutate(
      file,
      {
        onSuccess: (profile) => {
          setLogoUrl(profile.logoUrl);
          toast.success("Company logo updated.");
        },
        onError: error => toast.error(error.message),
      },
    );
  };

  const submit = async () => {
    setShowErrors(true);
    if (Object.keys(validateVerification(form)).length) {
      toast.error("Please complete the highlighted fields before submitting.");
      return;
    }
    try {
      await saveKyc.mutateAsync({
        companyName: form.company.trim(),
        contactFirstName: form.contactFirstName.trim(),
        contactMiddleName: form.contactMiddleName.trim(),
        contactLastName: form.contactLastName.trim(),
        contactIdType: form.contactIdType,
        contactIdNumber: form.contactIdNumber.replace(
          /\s+/g,
          "",
        ).toUpperCase(),
        companyEmail: form.email.trim(),
        companyPhone: form.phone.trim(),
        address: form.address.trim(),
        state: form.state,
        city: form.city,
        cacNumber: form.registrationNumber.trim(),
        tin: form.taxId.trim() || null,
      });
      await submitKyc.mutateAsync(undefined);
    }
    catch (error) {
      toast.error((error as Error).message);
      return;
    }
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
            <StatusBadge value={kyc.status === "verified" ? "Verified" : kyc.status === "rejected" ? "Rejected" : submitted ? "Submitted" : "Not Started"} />
            {submitted && !editing && kyc.status !== "verified" && (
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
          {(kyc.status === "rejected" || kyc.status === "manual_review") && kyc.decisionReason && (
            <p
              role="status"
              className={`flex items-start gap-2 text-sm ${kyc.status === "rejected" ? "text-destructive" : "text-warning"}`}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {kyc.decisionReason}
            </p>
          )}
          {submitted && submittedAt && (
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
              <AvatarImage
                src={logoUrl ?? undefined}
                alt="Company logo"
              />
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
                disabled={!editing || uploadLogo.isPending}
                onClick={() => logoInputRef.current?.click()}
              >
                <Upload className="mr-1 h-4 w-4" />
                {logoUrl ? "Change Logo" : "Upload Logo"}
              </Button>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  changeLogo(e.target.files?.[0]);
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
              "email",
              "Company Email Address",
            )}
            {field(
              "phone",
              "Company Phone Number",
            )}
            {field(
              "contactFirstName",
              "Contact Person's First Name",
            )}
            {field(
              "contactMiddleName",
              "Contact Person's Middle Name",
              false,
            )}
            {field(
              "contactLastName",
              "Contact Person's Surname",
            )}
            <div className="space-y-1.5">
              <Label htmlFor="kyc-contactIdType">Contact Person's Form of Identification (Required)</Label>
              <Select
                value={form.contactIdType}
                onValueChange={contactIdType => update({ contactIdType })}
                disabled={!editing}
              >
                <SelectTrigger
                  id="kyc-contactIdType"
                  aria-label="Contact person's form of identification"
                >
                  <SelectValue placeholder="Select identification" />
                </SelectTrigger>
                <SelectContent>
                  {ID_TYPE_OPTIONS.map(([
                    value,
                    label,
                  ]) => (
                    <SelectItem
                      key={value}
                      value={value}
                    >
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldError("contactIdType")}
            </div>
            {field(
              "contactIdNumber",
              "Contact Person's ID Number",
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
              !!form.documents.tin,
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
          <Button
            onClick={submit}
            loading={saveKyc.isPending || submitKyc.isPending}
          >
            {submitted ? "Resubmit Verification" : "Submit Verification"}
          </Button>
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
