import type { PartnerProfile } from "@/shared/stores/partnerProfileStore";
import { NIGERIAN_STATES } from "@truckmoov/api/auth";
import {
  Save, Upload,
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
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { useImageUpload } from "@/features/partner-settings/hooks/useImageUpload";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { usePartnerProfileStore } from "@/shared/stores/partnerProfileStore";
import {
  citiesOf, lgasOf,
} from "@/shared/utils/locations";

type Key = keyof PartnerProfile;

const EDITABLE: Key[] = [
  "email",
  "phone",
  "address",
  "state",
  "city",
  "lga",
];

/** A saved value the list doesn't have stays an option. */
function withSaved(options: string[], saved: string) {
  return saved && !options.includes(saved) ? [
    saved,
    ...options,
  ] : options;
}

function Field({
  id, label, value, onChange, disabled,
}: {
  id: string; label: string; value: string; onChange?: (v: string) => void; disabled?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        disabled={disabled}
        onChange={e => onChange?.(e.target.value)}
      />
    </div>
  );
}

function Choice({
  id, label, value, options, placeholder, onChange,
}: {
  id: string; label: string; value: string; options: string[]; placeholder: string; onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value || undefined}
        onValueChange={onChange}
        disabled={!options.length}
      >
        <SelectTrigger id={id}><SelectValue placeholder={placeholder} /></SelectTrigger>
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
    </div>
  );
}

/** Settings → Profile: the company details customers see, and the company logo. Name and contact person come from verification. */
export function CompanyProfileCard() {
  const profile = usePartnerProfileStore(s => s.profile);
  const companyLogo = usePartnerProfileStore(s => s.companyLogo);
  const updateProfile = usePartnerProfileStore(s => s.updateProfile);
  const setCompanyLogo = usePartnerProfileStore(s => s.setCompanyLogo);
  const logo = useImageUpload(
    setCompanyLogo,
    "Company logo",
  );
  const fileRef = useRef<HTMLInputElement>(null);
  const [
    draft,
    setDraft,
  ] = useState(profile);
  const [
    saving,
    setSaving,
  ] = useState(false);
  const savedKey = JSON.stringify(profile);

  useEffect(
    () => {
      setDraft(JSON.parse(savedKey) as PartnerProfile);
    },
    [savedKey],
  );

  const dirty = EDITABLE.some(k => draft[k] !== profile[k]);
  const set = (patch: Partial<PartnerProfile>) => setDraft(d => ({
    ...d,
    ...patch,
  }));
  const cities = withSaved(
    citiesOf(draft.state),
    draft.state === profile.state ? profile.city : "",
  );
  const lgas = withSaved(
    lgasOf(
      draft.state,
      draft.city,
    ),
    draft.city === profile.city ? profile.lga : "",
  );

  const save = () => {
    if (!/^\S[^\s@]*@\S[^\s.]*\.\S+$/.test(draft.email) || !draft.phone.trim()) {
      toast.error("A valid company email and a company phone number are required.");
      return;
    }
    setSaving(true);
    updateProfile(draft).then(
      () => toast.success("Profile saved."),
      (error: Error) => toast.error(error.message),
    ).finally(() => setSaving(false));
  };

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle>Company Profile</CardTitle>
        <CardDescription>Your company details on FleetPro. Customers see your company name and support contacts on their installations.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16">
            {companyLogo && (
              <AvatarImage
                src={companyLogo}
                alt="Company logo"
              />
            )}
            <AvatarFallback>
              {profile.organizationName.slice(
                0,
                2,
              ).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <Button
            variant="outline"
            size="sm"
            disabled={logo.busy}
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="mr-1 h-4 w-4" />
            Change Logo
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            aria-label="Change Logo"
            className="hidden"
            onChange={e => void logo.upload(e.target.files?.[0])}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field
              id="dps-company"
              label="Company Name"
              value={profile.organizationName}
              disabled
            />
          </div>
          <Field
            id="dps-email"
            label="Company Email Address"
            value={draft.email}
            onChange={email => set({ email })}
          />
          <Field
            id="dps-phone"
            label="Company Phone Number"
            value={draft.phone}
            onChange={phone => set({ phone })}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field
            id="dps-first"
            label="Contact Person's First Name"
            value={profile.contactFirstName}
            disabled
          />
          <Field
            id="dps-middle"
            label="Contact Person's Middle Name"
            value={profile.contactMiddleName}
            disabled
          />
          <Field
            id="dps-last"
            label="Contact Person's Last Name"
            value={profile.contactLastName}
            disabled
          />
        </div>
        <p className="text-xs text-muted-foreground">Company name and contact person are set during verification.</p>
        <Field
          id="dps-address"
          label="Company Address"
          value={draft.address}
          onChange={address => set({ address })}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <Choice
            id="dps-state"
            label="State"
            value={draft.state}
            options={[...NIGERIAN_STATES]}
            placeholder="Select state"
            onChange={state => set({
              state, city: "", lga: "",
            })}
          />
          <Choice
            id="dps-city"
            label="City"
            value={draft.city}
            options={cities}
            placeholder="Select city"
            onChange={city => set({
              city, lga: "",
            })}
          />
          <Choice
            id="dps-lga"
            label="Local Government Area"
            value={draft.lga}
            options={lgas}
            placeholder="Select LGA"
            onChange={lga => set({ lga })}
          />
        </div>
        <Button
          onClick={save}
          disabled={!dirty || saving}
          className="gap-2"
        >
          <Save className="h-4 w-4" />
          Save changes
        </Button>
      </CardContent>
    </Card>
  );
}
