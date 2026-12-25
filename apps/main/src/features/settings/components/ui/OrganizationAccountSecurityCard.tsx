import type { TwoFactorDialogMode } from "@truckmoov/reusables/components/auth/TwoFactorDialog";
import { useQuery } from "@tanstack/react-query";
import {
  getOrganizationSettingsQueryOptions, useTwoFactor, useUpdateOrganizationSettings,
} from "@truckmoov/api/auth";
import { TwoFactorDialog } from "@truckmoov/reusables/components/auth/TwoFactorDialog";
import {
  Save, Shield,
} from "lucide-react";
import {
  useCallback, useState,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Switch } from "@/components/shadcn/switch";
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
 * Saving a session timeout writes it; saving a two-factor change opens
 * `TwoFactorDialog`, since enrolling or turning it off needs a code. While the
 * enable dialog is open the switch reads on; if setup isn't confirmed it falls
 * back to off (and cancelling a disable leaves it on).
 */
export function OrganizationAccountSecurityCard() {
  const twoFactorQuery = useTwoFactor();
  const enrolled = twoFactorQuery.data?.data.enrolled ?? false;
  const lockedOn = enrolled && (twoFactorQuery.data?.data.requiredByPlatform ?? false);
  const [
    dialogMode,
    setDialogMode,
  ] = useState<TwoFactorDialogMode | null>(null);
  const closeDialog = useCallback(
    () => setDialogMode(null),
    [],
  );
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
  const [
    draftTwoFactor,
    setDraftTwoFactor,
  ] = useState<boolean | null>(null);
  const timeoutValue = draftTimeout ?? savedTimeout;
  const timeoutChanged = draftTimeout !== null && draftTimeout !== savedTimeout;
  const twoFactorChanged = draftTwoFactor !== null && draftTwoFactor !== enrolled;
  const twoFactorOn = dialogMode ? dialogMode === "enable" : (draftTwoFactor ?? enrolled);

  const handleSave = () => {
    if (twoFactorChanged)
      setDialogMode(draftTwoFactor ? "enable" : "disable");
    setDraftTwoFactor(null);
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
        <p className="text-sm text-muted-foreground">Manage sign-in protection and account access.</p>
      </div>
      <div className="p-6 pt-0 space-y-4">
        <div className="flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium">Two-Factor Authentication</p>
            <p className="text-xs text-muted-foreground">Require an additional verification step when signing in.</p>
          </div>
          <div className="shrink-0">
            <Switch
              aria-label="Two-Factor Authentication"
              checked={twoFactorOn}
              disabled={twoFactorQuery.isPending || lockedOn || !!dialogMode}
              title={lockedOn ? "The platform requires two-factor, so it can't be turned off." : undefined}
              onCheckedChange={setDraftTwoFactor}
            />
          </div>
        </div>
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
          disabled={!(timeoutChanged || twoFactorChanged) || updateSettings.isPending}
          onClick={handleSave}
        >
          <Save className="mr-2 h-4 w-4" />
          Save Changes
        </Button>
      </div>
      <TwoFactorDialog
        mode={dialogMode}
        onClose={closeDialog}
      />
      <ChangePasswordDialog
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
      />
    </div>
  );
}
