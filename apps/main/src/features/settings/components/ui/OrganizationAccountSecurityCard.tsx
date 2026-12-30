import { useQuery } from "@tanstack/react-query";
import {
  getOrganizationSettingsQueryOptions, useUpdateOrganizationSettings,
} from "@truckmoov/api/auth";
import {
  Save, Shield,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { ChangePasswordDialog } from "@/features/settings/components/ui/ChangePasswordDialog";

const SESSION_TIMEOUT_OPTIONS = [
  15,
  30,
  60,
  120,
  240,
  480,
];
const FOLLOW_PLATFORM = "platform";

function minutesLabel(minutes: number): string {
  return minutes < 60 ? `${minutes} minutes` : `${minutes / 60} hour${minutes === 60 ? "" : "s"}`;
}

/**
 * The Organization tab's "Account & Security" card. Changes are staged until Save
 * Changes, which stays disabled until something changed (the design's rule).
 */
export function OrganizationAccountSecurityCard() {
  const [
    passwordOpen,
    setPasswordOpen,
  ] = useState(false);
  const settingsQuery = useQuery(getOrganizationSettingsQueryOptions());
  const updateSettings = useUpdateOrganizationSettings();
  const security = settingsQuery.data?.data.security;
  const platformMinutes = security?.platformSessionTimeoutMinutes ?? null;
  const timeoutOptions = SESSION_TIMEOUT_OPTIONS.filter(m => platformMinutes === null || m <= platformMinutes);
  const savedTimeout = security?.sessionTimeoutMinutes ? String(security.sessionTimeoutMinutes) : FOLLOW_PLATFORM;
  const [
    draftTimeout,
    setDraftTimeout,
  ] = useState<string | null>(null);
  const timeoutValue = draftTimeout ?? savedTimeout;
  const timeoutChanged = draftTimeout !== null && draftTimeout !== savedTimeout;

  const handleSave = () => {
    if (!timeoutChanged)
      return;
    updateSettings.mutate(
      { data: { security: { sessionTimeoutMinutes: draftTimeout === FOLLOW_PLATFORM ? null : Number(draftTimeout) } } },
      {
        onSuccess: () => {
          setDraftTimeout(null);
          toast.success("Session timeout saved.");
        },
        onError: error => toast.error(error.message),
      },
    );
  };

  return (
    <div className="rounded-2xl surface-sleek text-card-foreground bg-card/50 border-border/50">
      <div className="flex flex-col space-y-1.5 p-6 pb-4">
        <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          Account & Security
        </h3>
        <p className="text-sm text-muted-foreground">Manage your password and how long people stay signed in.</p>
      </div>
      <div className="p-6 pt-0 space-y-4">
        <div className="flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium">Portal Session Timeout</p>
            <p className="text-xs text-muted-foreground">Automatically sign out everyone in your organisation after a period of inactivity.</p>
          </div>
          <div className="shrink-0">
            <Select
              value={settingsQuery.data ? timeoutValue : undefined}
              disabled={!settingsQuery.data || updateSettings.isPending}
              onValueChange={setDraftTimeout}
            >
              <SelectTrigger
                aria-label="Portal Session Timeout"
                className="h-10 rounded-xl px-3.5 w-[200px]"
              >
                <SelectValue placeholder="-" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={FOLLOW_PLATFORM}>
                  {platformMinutes ? `Platform default (${minutesLabel(platformMinutes)})` : "Platform default (none)"}
                </SelectItem>
                {timeoutOptions.map(minutes => (
                  <SelectItem
                    key={minutes}
                    value={String(minutes)}
                  >
                    {minutesLabel(minutes)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium">Change Password</p>
            <p className="text-xs text-muted-foreground">Update the password used to sign in to your account.</p>
          </div>
          <div className="shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPasswordOpen(true)}
            >
              Change Password
            </Button>
          </div>
        </div>
        <Button
          data-testid="account-security-save"
          disabled={!timeoutChanged || updateSettings.isPending}
          onClick={handleSave}
        >
          <Save className="mr-2 h-4 w-4" />
          Save Changes
        </Button>
      </div>
      <ChangePasswordDialog
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
      />
    </div>
  );
}
