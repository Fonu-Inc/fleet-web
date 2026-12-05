import type {
  InstallerProfile, NigerianState,
} from "@truckmoov/api/auth";
import type { VerificationDraft } from "@/shared/stores/onboardingStore";
import {
  CITIES_BY_STATE,
  NIGERIAN_STATES,
  useUpdateInstallerProfile,
  useUploadInstallerProfilePhoto,
} from "@truckmoov/api/auth";
import {
  formatDayMonthYear, nowIso,
} from "@truckmoov/app-core/utils/time-utils";
import {
  FileText, Upload,
} from "lucide-react";
import {
  useEffect, useRef, useState,
} from "react";
import { toast } from "sonner";
import {
  Avatar, AvatarFallback, AvatarImage,
} from "@/components/shadcn/avatar";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import {
  citiesOf, lgasOf,
} from "@/features/get-started/utils/locations";
import {
  DOCUMENT_TYPES,
  ID_TYPES,
  INSTALLER_CAPABILITIES,
  MAX_DOCUMENT_BYTES,
  TIME_SLOTS,
  validateVerification,
  WORKING_DAYS,
} from "@/features/get-started/utils/verification";
import { MultiSelect } from "@/shared/components/ui/MultiSelect";
import { useOnboardingStore } from "@/shared/stores/onboardingStore";

type TextField = "firstName" | "lastName" | "email" | "phone" | "idNumber";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

function emptyDraft(personal: InstallerProfile["personal"]): VerificationDraft {
  return {
    firstName: personal.firstName,
    lastName: personal.lastName,
    email: personal.email,
    phone: personal.phoneNumber,
    state: "",
    city: "",
    lga: "",
    serviceAreas: [],
    capabilities: [],
    workingDays: [],
    timeSlots: [],
    idType: "",
    idNumber: "",
    idDocument: null,
  };
}

function PickOne({
  label, value, options, onChange, placeholder, disabled,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder: string;
  disabled?: boolean;
}) {
  return (
    <Select
      value={options.includes(value) ? value : ""}
      onValueChange={onChange}
      disabled={disabled}
    >
      <SelectTrigger aria-label={label}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map(o => (
          <SelectItem
            key={o}
            value={o}
          >
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * The installer Verification form, inside Get Started (`?screen=verification`).
 *
 * The profile picture uploads straight away, and submitting saves the name, phone number, state
 * and LGA (the API's `city`) to the installer profile.
 * ponytail: the API has no installer KYC endpoint, so capabilities, working schedule and the
 * identification are kept in the browser (`useOnboardingStore`) until it ships.
 */
export function VerificationForm({
  personal, onSubmitted,
}: {
  personal: InstallerProfile["personal"];
  onSubmitted: () => void;
}) {
  const submittedAt = useOnboardingStore(s => s.verificationSubmittedAt);
  const savedDraft = useOnboardingStore(s => s.draft);
  const saveDraft = useOnboardingStore(s => s.saveDraft);
  const submitVerification = useOnboardingStore(s => s.submitVerification);
  const updateProfile = useUpdateInstallerProfile();
  const uploadPhoto = useUploadInstallerProfilePhoto();
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [
    form,
    setForm,
  ] = useState<VerificationDraft>(() => savedDraft ?? emptyDraft(personal));
  const [
    showErrors,
    setShowErrors,
  ] = useState(false);
  const errors = showErrors ? validateVerification(form) : {};

  useEffect(
    () => {
      saveDraft(form);
    },
    [
      form,
      saveDraft,
    ],
  );

  const update = (patch: Partial<VerificationDraft>) => setForm(f => ({
    ...f,
    ...patch,
  }));

  const fieldError = (k: string) => (errors[k] ? <p className="text-xs text-destructive">{errors[k]}</p> : null);

  const field = (key: TextField, label: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`ins-kyc-${key}`}>
        {label}
        {" (Required)"}
      </Label>
      <Input
        id={`ins-kyc-${key}`}
        value={form[key]}
        // The API sets the sign-in email; the installer cannot change it here.
        readOnly={key === "email"}
        onChange={e => update({ [key]: e.target.value })}
      />
      {fieldError(key)}
    </div>
  );

  const pickPhoto = (file: File | undefined) => {
    if (!file)
      return;
    if (![
      "image/jpeg",
      "image/png",
    ].includes(file.type)) {
      toast.error("Please choose a JPG or PNG image.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      toast.error("The picture must be 2MB or smaller.");
      return;
    }
    uploadPhoto.mutate(
      { file },
      {
        onSuccess: () => toast.success("Profile picture updated."),
        onError: error => toast.error(error.message),
      },
    );
  };

  const pickIdDocument = (file: File | undefined) => {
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
      idDocument: {
        name: file.name,
        size: file.size,
        uploadedAt: nowIso(),
      },
    });
  };

  const submit = () => {
    setShowErrors(true);
    if (Object.keys(validateVerification(form)).length) {
      toast.error("Please complete the highlighted fields before submitting.");
      return;
    }
    const cleaned: VerificationDraft = {
      ...form,
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      phone: form.phone.trim(),
      idNumber: form.idNumber.trim(),
      workingDays: WORKING_DAYS.filter(d => form.workingDays.includes(d)),
      timeSlots: TIME_SLOTS.filter(t => form.timeSlots.includes(t)),
    };
    const state = cleaned.state as NigerianState;
    // The API's `city` is one of the state's LGAs, so send the LGA when the API knows it.
    const apiCity = CITIES_BY_STATE[state]?.includes(cleaned.lga) ? cleaned.lga : undefined;
    updateProfile.mutate(
      {
        data: {
          firstName: cleaned.firstName,
          lastName: cleaned.lastName,
          phoneNumber: cleaned.phone,
          ...((NIGERIAN_STATES as readonly string[]).includes(state) ? { state } : {}),
          ...(apiCity ? { city: apiCity } : {}),
        },
      },
      {
        onSuccess: () => {
          submitVerification(cleaned);
          setShowErrors(false);
          toast.success("Verification submitted.");
          onSubmitted();
        },
        onError: error => toast.error(error.message),
      },
    );
  };

  const initials = `${form.firstName[0] ?? ""}${form.lastName[0] ?? ""}`.toUpperCase() || "IN";
  const locationPicked = !!form.state && !!form.city;

  return (
    <div
      className="space-y-6"
      data-testid="installer-kyc"
    >
      <Card className="rounded-2xl">
        <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Verification</CardTitle>
            <CardDescription>Set up your profile, tell us where and when you work, and add a form of identification.</CardDescription>
          </div>
          <Badge className={submittedAt
            ? "shrink-0 rounded-full border-transparent bg-success/15 text-success hover:bg-success/15"
            : "shrink-0 rounded-full border-transparent bg-muted text-muted-foreground hover:bg-muted"}
          >
            {submittedAt ? `Submitted ${formatDayMonthYear(submittedAt)}` : "Not Started"}
          </Badge>
        </CardHeader>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="text-base">Your Profile</CardTitle>
          <CardDescription>Your name and contact details were entered by your device partner. Check them and add a profile picture.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-center gap-5">
            <Avatar className="h-16 w-16">
              {personal.photoUrl && (
                <AvatarImage
                  src={personal.photoUrl}
                  alt="Profile picture"
                />
              )}
              <AvatarFallback className="bg-gradient-to-br from-primary to-accent text-lg">{initials}</AvatarFallback>
            </Avatar>
            <div className="space-y-1">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png"
                aria-label="Upload profile picture"
                className="sr-only"
                onChange={(e) => {
                  pickPhoto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={uploadPhoto.isPending}
                onClick={() => photoInputRef.current?.click()}
              >
                <Upload className="mr-1 h-4 w-4" />
                {personal.photoUrl ? "Change Picture" : "Upload Picture"}
              </Button>
              <p className="text-xs text-muted-foreground">Profile picture (Optional). Shown to customers on installation jobs.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {field(
              "firstName",
              "First Name",
            )}
            {field(
              "lastName",
              "Last Name",
            )}
            {field(
              "email",
              "Email Address",
            )}
            {field(
              "phone",
              "Phone Number",
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="text-base">Location and Service Areas</CardTitle>
          <CardDescription>Where you are based and the areas you can travel to for installations.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>State (Required)</Label>
              <PickOne
                label="State"
                value={form.state}
                options={[...NIGERIAN_STATES]}
                placeholder="Select state"
                onChange={state => setForm(f => ({
                  ...f,
                  state,
                  city: state === f.state ? f.city : "",
                  lga: state === f.state ? f.lga : "",
                  serviceAreas: state === f.state ? f.serviceAreas : [],
                }))}
              />
              {fieldError("state")}
            </div>
            <div className="space-y-1.5">
              <Label>City (Required)</Label>
              <PickOne
                label="City"
                value={form.city}
                options={citiesOf(form.state)}
                placeholder={form.state ? "Select city" : "Select state first"}
                disabled={!form.state}
                onChange={city => setForm(f => ({
                  ...f,
                  city,
                  lga: city === f.city ? f.lga : "",
                  serviceAreas: city === f.city ? f.serviceAreas : [],
                }))}
              />
              {fieldError("city")}
            </div>
            <div className="space-y-1.5">
              <Label>Local Government Area (Required)</Label>
              <PickOne
                label="Local Government Area"
                value={form.lga}
                options={lgasOf(
                  form.state,
                  form.city,
                )}
                placeholder={form.city ? "Select local government area" : "Select city first"}
                disabled={!form.city}
                onChange={lga => update({ lga })}
              />
              {fieldError("lga")}
            </div>
            <div className="space-y-1.5">
              <Label>Service Area (Required)</Label>
              <MultiSelect
                options={lgasOf(
                  form.state,
                  form.city,
                )}
                value={form.serviceAreas}
                onChange={serviceAreas => update({ serviceAreas })}
                placeholder={locationPicked ? "Select service areas" : "Select state and city first"}
                disabled={!locationPicked}
              />
              {!errors.serviceAreas && <p className="text-xs text-muted-foreground">Local government areas within your state and city where you are also available to work.</p>}
              {fieldError("serviceAreas")}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Installer Capabilities (Required)</Label>
              <MultiSelect
                options={INSTALLER_CAPABILITIES}
                value={form.capabilities}
                onChange={capabilities => update({ capabilities })}
                placeholder="Select capabilities"
              />
              {fieldError("capabilities")}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="text-base">Working Schedule</CardTitle>
          <CardDescription>The days and times you can be booked for installations.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Working Days (Required)</Label>
              <MultiSelect
                options={WORKING_DAYS}
                value={form.workingDays}
                onChange={days => update({ workingDays: WORKING_DAYS.filter(d => days.includes(d)) })}
                placeholder="Select working days"
              />
              {fieldError("workingDays")}
            </div>
            <div className="space-y-1.5">
              <Label>Available Time Slots (Required)</Label>
              <MultiSelect
                options={TIME_SLOTS}
                value={form.timeSlots}
                onChange={slots => update({ timeSlots: TIME_SLOTS.filter(t => slots.includes(t)) })}
                placeholder="Select time slots"
              />
              {fieldError("timeSlots")}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="text-base">Identification</CardTitle>
          <CardDescription>One valid government-issued form of identification. PDF, JPG or PNG, up to 5MB.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Form of Identification (Required)</Label>
              <PickOne
                label="Form of identification"
                value={form.idType}
                options={ID_TYPES}
                placeholder="Select identification"
                onChange={idType => update({ idType })}
              />
              {fieldError("idType")}
            </div>
            {field(
              "idNumber",
              "Identification Number",
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Copy of Identification (Required)</p>
              <p className="truncate text-xs text-muted-foreground">
                {form.idDocument
                  ? `${form.idDocument.name}, added ${formatDayMonthYear(form.idDocument.uploadedAt)}`
                  : "A clear photo or scan of the identification you selected."}
              </p>
              {fieldError("idDocument")}
            </div>
            {form.idDocument && (
              <Badge className="rounded-full bg-success/15 text-success hover:bg-success/15">Uploaded</Badge>
            )}
            <label className="cursor-pointer">
              <span className="inline-flex h-9 items-center rounded-xl border px-3 text-sm font-medium hover:bg-muted/50">
                <Upload className="mr-1 h-4 w-4" />
                {form.idDocument ? "Replace" : "Upload"}
              </span>
              <input
                type="file"
                aria-label="Upload copy of identification"
                accept=".pdf,.jpg,.jpeg,.png"
                className="sr-only"
                onChange={(e) => {
                  pickIdDocument(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        </CardContent>
      </Card>

      <Button
        onClick={submit}
        loading={updateProfile.isPending}
      >
        Submit Verification
      </Button>
    </div>
  );
}
