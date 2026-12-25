import type { SystemSessionTimeoutMinutes } from "@truckmoov/api/auth";
import type { TwoFactorDialogMode } from "@truckmoov/reusables/components/auth/TwoFactorDialog";
import { useQuery } from "@tanstack/react-query";
import {
  getSystemSettingsQueryOptions, useSystemChangePassword, useTwoFactor, useUpdateSystemSettings,
} from "@truckmoov/api/auth";
import { useAuthStore as useApiAuthStore } from "@truckmoov/api/lib/auth-store";
import { TwoFactorDialog } from "@truckmoov/reusables/components/auth/TwoFactorDialog";
import { Shield } from "lucide-react";
import {
  useCallback, useState,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Switch } from "@/components/shadcn/switch";
import { cn } from "@/lib/utils";

/** The design app's options. */
const SESSION_TIMEOUTS: {
  minutes: number; label: string;
}[] = [
  {
    minutes: 15, label: "15 minutes",
  },
  {
    minutes: 30, label: "30 minutes",
  },
  {
    minutes: 60, label: "1 hour",
  },
  {
    minutes: 120, label: "2 hours",
  },
  {
    minutes: 240, label: "4 hours",
  },
  {
    minutes: 480, label: "8 hours",
  },
];

/** `security.sessionTimeoutMinutes`: platform-wide, checked by the server on every token refresh. */
function SessionTimeoutSelect() {
  const settings = useQuery(getSystemSettingsQueryOptions());
  const update = useUpdateSystemSettings();
  const current = settings.data?.data?.security?.sessionTimeoutMinutes;
  const save = (value: string) => update.mutate(
    {
      data: {
        security: {
          ...settings.data?.data?.security, sessionTimeoutMinutes: Number(value) as SystemSessionTimeoutMinutes,
        },
      },
    },
    {
      onSuccess: () => toast.success("Session timeout updated"),
      onError: error => toast.error(error.message),
    },
  );
  return (
    <Select
      value={current === undefined ? undefined : String(current)}
      onValueChange={save}
      disabled={settings.isLoading || update.isPending}
    >
      <SelectTrigger
        className="h-10 w-[150px] rounded-xl"
        aria-label="Portal Session Timeout"
      >
        <SelectValue placeholder="-" />
      </SelectTrigger>
      <SelectContent>
        {SESSION_TIMEOUTS.map(t => (
          <SelectItem
            key={t.minutes}
            value={String(t.minutes)}
          >
            {t.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Settings → Team & Access, under the team — fleetflow's `AccountSecurityCard`
 * (Two-Factor Authentication, Portal Session Timeout, Change Password).
 *
 * - **Two-Factor** reflects the signed-in admin's real status
 *   (`useTwoFactor`). Turning it on or off needs an authenticator code, so the
 *   switch opens the shared `TwoFactorDialog` (TRU-FE-23)
 *   instead of flipping a local flag as fleetflow does.
 * - **Change Password** is `PATCH /auth/system/change-password`.
 */
export function AccountSecurityCard({ className }: { className?: string }) {
  const twoFactor = useTwoFactor();
  const twoFactorEnabled = twoFactor.data?.data?.enrolled ?? false;
  const lockedOn = twoFactorEnabled && !!twoFactor.data?.data?.requiredByPlatform;
  const [
    twoFactorMode,
    setTwoFactorMode,
  ] = useState<TwoFactorDialogMode | null>(null);
  const closeTwoFactor = useCallback(
    () => setTwoFactorMode(null),
    [],
  );
  const changePasswordMutation = useSystemChangePassword();
  const [
    passwordOpen,
    setPasswordOpen,
  ] = useState(false);
  const [
    password,
    setPassword,
  ] = useState({
    current: "", next: "", confirm: "",
  });
  const changingPassword = changePasswordMutation.isPending;

  const changePassword = () => {
    if (!password.current)
      return toast.error("Enter your current password");
    if (password.next.length < 8)
      return toast.error("New password must be at least 8 characters");
    if (password.next !== password.confirm)
      return toast.error("New passwords do not match");
    changePasswordMutation.mutate(
      {
        data: {
          currentPassword: password.current, newPassword: password.next,
        },
      },
      {
        onSuccess: (res) => {
          // The server rotates the session on a password change; keep the new pair.
          if (res.data?.accessToken && res.data?.refreshToken) {
            useApiAuthStore.setState({
              accessToken: res.data.accessToken,
              refreshToken: res.data.refreshToken,
            });
          }
          setPassword({
            current: "", next: "", confirm: "",
          });
          setPasswordOpen(false);
          toast.success("Password changed successfully");
        },
        onError: error => toast.error(error instanceof Error ? error.message : "Could not change password"),
      },
    );
  };

  return (
    <>
      <div className={cn(
        "rounded-2xl surface-sleek text-card-foreground",
        className,
      )}
      >
        <div className="flex flex-col space-y-1.5 p-6 pb-4">
          <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Account &amp; Security
          </h3>
          <p className="text-sm text-muted-foreground">Manage sign-in protection and account access.</p>
        </div>
        <div className="p-6 pt-0 space-y-4">
          <SettingRow
            label="Two-Factor Authentication"
            description="Require an additional verification step when signing in."
          >
            <Switch
              checked={twoFactorEnabled}
              disabled={!twoFactor.data || lockedOn}
              title={lockedOn ? "The platform requires two-factor, so it can't be turned off." : undefined}
              onCheckedChange={on => setTwoFactorMode(on ? "enable" : "disable")}
              aria-label="Two-Factor Authentication"
            />
          </SettingRow>
          <SettingRow
            label="Portal Session Timeout"
            description="Automatically sign out after a period of inactivity."
          >
            <SessionTimeoutSelect />
          </SettingRow>
          <SettingRow
            label="Change Password"
            description="Update the password used to sign in to your account."
          >
            <Button
              variant="outline"
              onClick={() => setPasswordOpen(true)}
            >
              Change Password
            </Button>
          </SettingRow>
        </div>
      </div>

      <TwoFactorDialog
        mode={twoFactorMode}
        onClose={closeTwoFactor}
      />

      <Dialog
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
            <DialogDescription>Confirm your current password, then choose a new password.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <PasswordField
              id="security-current-password"
              label="Current Password"
              value={password.current}
              onChange={current => setPassword({
                ...password, current,
              })}
              autoComplete="current-password"
            />
            <PasswordField
              id="security-new-password"
              label="New Password"
              value={password.next}
              onChange={next => setPassword({
                ...password, next,
              })}
              autoComplete="new-password"
            />
            <PasswordField
              id="security-confirm-password"
              label="Confirm New Password"
              value={password.confirm}
              onChange={confirm => setPassword({
                ...password, confirm,
              })}
              autoComplete="new-password"
            />
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setPasswordOpen(false)}
                disabled={changingPassword}
              >
                Cancel
              </Button>
              <Button
                onClick={changePassword}
                disabled={changingPassword}
              >
                {changingPassword ? "Changing Password…" : "Change Password"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function SettingRow({
  label, description, children,
}: {
  label: string; description: string; children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function PasswordField({
  id, label, value, onChange, autoComplete,
}: {
  id: string; label: string; value: string; onChange: (value: string) => void; autoComplete: string;
}) {
  return (
    <div className="space-y-2">
      <Label
        htmlFor={id}
        required
      >
        {label}
      </Label>
      <Input
        id={id}
        type="password"
        autoComplete={autoComplete}
        value={value}
        onChange={event => onChange(event.target.value)}
      />
    </div>
  );
}
