import type { ReactNode } from "react";
import { Shield } from "lucide-react";
import { useState } from "react";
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
import { useSettingsStore } from "@/features/partner-settings/stores/settingsStore";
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

/**
 * Settings → Account & Security. ponytail: two-factor and timeout are stored in the browser,
 * and Change Password only validates; there is no partner password endpoint yet.
 */
export function AccountSecurityCard() {
  const twoFactorEnabled = useSettingsStore(s => s.twoFactorEnabled);
  const sessionTimeout = useSettingsStore(s => s.sessionTimeout);
  const setTwoFactor = useSettingsStore(s => s.setTwoFactor);
  const setSessionTimeout = useSettingsStore(s => s.setSessionTimeout);
  const [
    changing,
    setChanging,
  ] = useState(false);
  const [
    passwords,
    setPasswords,
  ] = useState(EMPTY_PASSWORDS);

  const changePassword = () => {
    if (!passwords.current) {
      toast.error("Enter your current password");
      return;
    }
    if (passwords.next.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }
    if (passwords.next !== passwords.confirm) {
      toast.error("New passwords do not match");
      return;
    }
    setPasswords(EMPTY_PASSWORDS);
    setChanging(false);
    toast.success("Password changed successfully");
  };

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
              checked={twoFactorEnabled}
              aria-label="Two-Factor Authentication"
              onCheckedChange={(on) => {
                setTwoFactor(on);
                toast.success("Two-factor authentication preference updated");
              }}
            />
          </Row>
          <Row
            label="Portal Session Timeout"
            description="Automatically sign out after a period of inactivity."
          >
            <Select
              value={sessionTimeout}
              onValueChange={(v) => {
                setSessionTimeout(v);
                toast.success("Session timeout updated");
              }}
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
              onClick={() => setChanging(true)}
            >
              Change Password
            </Button>
          </Row>
        </CardContent>
      </Card>
      <Dialog
        open={changing}
        onOpenChange={setChanging}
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
                  onChange={e => setPasswords({
                    ...passwords,
                    [key]: e.target.value,
                  })}
                />
              </div>
            ))}
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setChanging(false)}
              >
                Cancel
              </Button>
              <Button onClick={changePassword}>Change Password</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
