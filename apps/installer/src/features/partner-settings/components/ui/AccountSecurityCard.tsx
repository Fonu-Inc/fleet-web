import type { SessionTimeoutMinutes } from "@truckmoov/api/auth";
import type { TwoFactorDialogMode } from "@truckmoov/reusables/components/auth/TwoFactorDialog";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTwoFactor } from "@truckmoov/api/auth";
import {
  partnerSecurityQueryOptions, useChangePartnerPassword, useUpdatePartnerSecurity,
} from "@truckmoov/api/auth/device-partner";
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
import { SESSION_TIMEOUTS } from "@/features/partner-settings/utils/notificationPrefs";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";

function Row({
  label, description, children,
}: {
  label: string;
  description: string;
  children: ReactNode;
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

const EMPTY_PASSWORDS = {
  current: "",
  next: "",
  confirm: "",
};

const PASSWORD_FIELDS: [keyof typeof EMPTY_PASSWORDS, string, string][] = [
  [
    "current",
    "Current Password",
    "current-password",
  ],
  [
    "next",
    "New Password",
    "new-password",
  ],
  [
    "confirm",
    "Confirm New Password",
    "new-password",
  ],
];

type PasswordErrors = Partial<Record<keyof typeof EMPTY_PASSWORDS, string>>;

function validate(p: typeof EMPTY_PASSWORDS): PasswordErrors {
  const errors: PasswordErrors = {};
  if (!p.current)
    errors.current = "Enter your current password.";
  if (p.next.length < 8)
    errors.next = "Use at least 8 characters.";
  if (p.next !== p.confirm)
    errors.confirm = "Passwords do not match.";
  return errors;
}

/** Settings → Account & Security: two-factor, the idle sign-out window and the password. */
export function AccountSecurityCard() {
  const twoFactor = useTwoFactor();
  const twoFactorEnrolled = !!twoFactor.data?.data.enrolled;
  const lockedOn = twoFactorEnrolled && !!twoFactor.data?.data.requiredByPlatform;
  const [
    twoFactorMode,
    setTwoFactorMode,
  ] = useState<TwoFactorDialogMode | null>(null);
  const closeTwoFactor = useCallback(
    () => setTwoFactorMode(null),
    [],
  );
  const security = useQuery(partnerSecurityQueryOptions());
  const updateSecurity = useUpdatePartnerSecurity();
  const change = useChangePartnerPassword();
  const [
    dialog,
    setDialog,
  ] = useState<"password" | null>(null);
  const [
    passwords,
    setPasswords,
  ] = useState(EMPTY_PASSWORDS);
  const [
    errors,
    setErrors,
  ] = useState<PasswordErrors>({});

  const closePassword = () => {
    setPasswords(EMPTY_PASSWORDS);
    setErrors({});
    setDialog(null);
  };

  const changePassword = () => {
    const found = validate(passwords);
    setErrors(found);
    if (Object.keys(found).length)
      return;
    change.mutate(
      {
        currentPassword: passwords.current,
        newPassword: passwords.next,
      },
      {
        onSuccess: () => {
          closePassword();
          toast.success(
            "Password changed successfully",
            { description: "Other devices have been signed out." },
          );
        },
        onError: (error) => {
          const e = error as {
            statusCode?: number; message?: string;
          };
          if (e.statusCode === 401) {
            setErrors({ current: e.message === "Invalid credentials" ? "Current password is incorrect." : e.message });
            return;
          }
          toast.error(e.message || "Unable to change your password.");
        },
      },
    );
  };

  const setTimeoutMinutes = (v: string) => updateSecurity.mutate(
    { sessionTimeoutMinutes: Number(v) as SessionTimeoutMinutes },
    {
      onSuccess: () => toast.success("Session timeout updated"),
      onError: error => toast.error((error as { message?: string }).message || "Unable to update the session timeout."),
    },
  );

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Account & Security
          </CardTitle>
          <CardDescription>Manage sign-in protection and account access.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Row
            label="Two-Factor Authentication"
            description="Require an additional verification step when signing in."
          >
            <Switch
              checked={twoFactorEnrolled}
              aria-label="Two-Factor Authentication"
              disabled={!twoFactor.data || lockedOn}
              title={lockedOn ? "The platform requires two-factor, so it can't be turned off." : undefined}
              onCheckedChange={on => setTwoFactorMode(on ? "enable" : "disable")}
            />
          </Row>
          <Row
            label="Portal Session Timeout"
            description="Automatically sign out after a period of inactivity."
          >
            <Select
              value={security.data ? String(security.data.sessionTimeoutMinutes) : undefined}
              disabled={!security.data || updateSecurity.isPending}
              onValueChange={setTimeoutMinutes}
            >
              <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {SESSION_TIMEOUTS.map(t => (
                  <SelectItem
                    key={t.value}
                    value={t.value}
                  >
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Row>
          <Row
            label="Change Password"
            description="Update the password used to sign in to your account."
          >
            <Button
              variant="outline"
              onClick={() => setDialog("password")}
            >
              Change Password
            </Button>
          </Row>
        </CardContent>
      </Card>
      <TwoFactorDialog
        mode={twoFactorMode}
        onClose={closeTwoFactor}
      />
      <Dialog
        open={dialog === "password"}
        onOpenChange={o => !o && closePassword()}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
            <DialogDescription>Confirm your current password, then choose a new password.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {PASSWORD_FIELDS.map(([
              key,
              label,
              autoComplete,
            ]) => (
              <div
                key={key}
                className="space-y-2"
              >
                <Label htmlFor={`security-${key}-password`}>{label}</Label>
                <Input
                  id={`security-${key}-password`}
                  type="password"
                  autoComplete={autoComplete}
                  value={passwords[key]}
                  aria-invalid={!!errors[key]}
                  onChange={e => setPasswords({
                    ...passwords,
                    [key]: e.target.value,
                  })}
                />
                {errors[key] && <p className="text-xs text-destructive">{errors[key]}</p>}
              </div>
            ))}
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={closePassword}
              >
                Cancel
              </Button>
              <Button
                onClick={changePassword}
                disabled={change.isPending}
              >
                Change Password
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
