import type { PartnerProfile } from "@/shared/stores/partnerProfileStore";
import { Upload } from "lucide-react";
import {
  useRef, useState,
} from "react";
import { toast } from "sonner";
import {
  Avatar, AvatarFallback, AvatarImage,
} from "@/components/shadcn/avatar";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { useImageUpload } from "@/features/partner-settings/hooks/useImageUpload";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { usePartnerProfileStore } from "@/shared/stores/partnerProfileStore";

const FIELDS: [keyof PartnerProfile, string][] = [
  [
    "organizationName",
    "Company Name",
  ],
  [
    "contactName",
    "Contact Person",
  ],
  [
    "email",
    "Support Email",
  ],
  [
    "phone",
    "Support Phone Number",
  ],
];

/** Settings → Profile: the company details customers see, and the company logo. */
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
    editing,
    setEditing,
  ] = useState(false);
  const [
    draft,
    setDraft,
  ] = useState(profile);
  const values = editing ? draft : profile;

  const save = () => {
    if (!draft.organizationName.trim() || !draft.contactName.trim() || !/^\S[^\s@]*@\S[^\s.]*\.\S+$/.test(draft.email) || !draft.phone.trim()) {
      toast.error("Company name, contact person, a valid support email and a support phone number are required.");
      return;
    }
    if (draft.organizationName !== profile.organizationName || draft.contactName !== profile.contactName)
      toast.info("Company name and contact person are changed through verification; only the support details were saved.");
    updateProfile(draft).then(
      () => {
        setEditing(false);
        toast.success("Profile saved.");
      },
      (error: Error) => toast.error(error.message),
    );
  };

  return (
    <Card className="rounded-2xl">
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle>Company Profile</CardTitle>
          <CardDescription>Your company details on FleetPro. Customers see your company name and support contacts on their installations.</CardDescription>
        </div>
        {!editing && (
          <Button
            variant="outline"
            onClick={() => {
              setDraft(profile);
              setEditing(true);
            }}
          >
            Edit Profile
          </Button>
        )}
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
          {FIELDS.map(([
            key,
            label,
          ]) => (
            <div
              key={key}
              className="space-y-1.5"
            >
              <Label htmlFor={`dps-${key}`}>{label}</Label>
              <Input
                id={`dps-${key}`}
                disabled={!editing}
                value={values[key]}
                onChange={e => setDraft({
                  ...draft,
                  [key]: e.target.value,
                })}
              />
            </div>
          ))}
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="dps-address">Company Address</Label>
            <Input
              id="dps-address"
              disabled={!editing}
              value={values.address}
              onChange={e => setDraft({
                ...draft,
                address: e.target.value,
              })}
            />
          </div>
        </div>
        {editing && (
          <div className="flex gap-2">
            <Button onClick={save}>Save Changes</Button>
            <Button
              variant="outline"
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
