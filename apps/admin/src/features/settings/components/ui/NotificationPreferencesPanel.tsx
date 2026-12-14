import type {
  PlatformAlertChannel, PlatformAlertSetting, PlatformAlertType, UpdateAlertSettingPayload,
} from "@truckmoov/api/auth";
import { useQuery } from "@tanstack/react-query";
import {
  getPlatformAlertSettingsQueryOptions,
  useSendTestAlert,
  useUpdatePlatformAlertSetting,
} from "@truckmoov/api/auth";
import {
  AlertTriangle, Bell, Cpu, CreditCard, FileCheck2, Mail, MessageSquare, Send, ServerCrash, ShieldAlert, Wrench,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Separator } from "@/components/shadcn/separator";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Switch } from "@/components/shadcn/switch";
import { cn } from "@/lib/utils";

/** Fleetflow's event categories, each backed by one platform alert type. */
const CATEGORIES: Array<{
  type: PlatformAlertType; icon: typeof Bell; tone: string; title: string; desc: string;
}> = [
  {
    type: "new_tenant_signup", icon: FileCheck2, tone: "text-muted-foreground", title: "Tenant Applications", desc: "New applications submitted for review",
  },
  {
    type: "billing_alerts", icon: CreditCard, tone: "text-muted-foreground", title: "Billing", desc: "Failed payments and billing issues",
  },
  {
    type: "system_errors", icon: ServerCrash, tone: "text-muted-foreground", title: "System Errors", desc: "Critical platform errors and outages",
  },
  {
    type: "security_alerts", icon: ShieldAlert, tone: "text-warning", title: "Critical Security Events", desc: "Get notified for critical and high severity events",
  },
  // Listed so Alerts Enabled, the channels and the recipient describe every alert type, none hidden.
  {
    type: "installation_issues", icon: Wrench, tone: "text-muted-foreground", title: "Installation Issues", desc: "Issues installers report and installations gone overdue",
  },
  {
    type: "device_approvals", icon: Cpu, tone: "text-muted-foreground", title: "Device Approvals", desc: "Device partner models waiting for review",
  },
];

const CHANNELS: Array<{
  key: PlatformAlertChannel; icon: typeof Bell; title: string;
}> = [
  {
    key: "email", icon: Mail, title: "Email",
  },
  {
    key: "sms", icon: MessageSquare, title: "SMS",
  },
  {
    key: "in_app", icon: Bell, title: "In-app (notifications bell)",
  },
];

/**
 * `/settings/notifications` — fleetflow's `SecurityNotificationPreferences`,
 * backed by `/auth/system/alert-settings` (one row per alert type):
 *
 * - **Alerts Enabled** is on while any alert type is enabled; flipping it sets
 *   every type's `enabled`.
 * - **Recipient Email** and **Recipient Phone** are the `recipients` entries,
 *   written to every type on blur. Email goes to the address, SMS to the number,
 *   so each channel can only be switched on once its recipient is saved.
 * - **Email / SMS / In-app** are on when every type routes to that channel;
 *   flipping adds or removes it from every type's `channels`. In-app alerts
 *   land in the admin notification bell.
 * - Each **event category** is its alert type's `enabled`.
 * - **Suspicious Activity** lowers `security_alerts`' `minSeverity` from high
 *   to low, adding new-IP sign-ins (low) and near-block failed-login bursts
 *   (medium). Unusual-location sign-ins need geo-IP (services-ts TD-25).
 * - **Test** raises a real alert through the configured routing.
 */
export function NotificationPreferencesPanel() {
  const {
    data, isLoading, isError, error,
  } = useQuery(getPlatformAlertSettingsQueryOptions());
  const mutation = useUpdatePlatformAlertSetting();
  const [
    bulkPending,
    setBulkPending,
  ] = useState(false);
  const testAlert = useSendTestAlert();

  const rows: PlatformAlertSetting[] = data?.data ?? [];
  const byType = new Map(rows.map(row => [
    row.alertType,
    row,
  ]));
  const allRecipients = rows.flatMap(r => r.recipients);
  const savedRecipient = allRecipients.find(r => r.includes("@")) ?? "";
  const savedPhone = allRecipients.find(r => !r.includes("@")) ?? "";
  const [
    recipientEmail,
    setRecipientEmail,
  ] = useState("");
  const [
    recipientPhone,
    setRecipientPhone,
  ] = useState("");
  // Follow the saved values when they change — adjusted during render, not in an effect.
  const [
    seededRecipients,
    setSeededRecipients,
  ] = useState<string | null>(null);
  if (seededRecipients !== `${savedRecipient}|${savedPhone}`) {
    setSeededRecipients(`${savedRecipient}|${savedPhone}`);
    setRecipientEmail(savedRecipient);
    setRecipientPhone(savedPhone);
  }
  const channelReady: Partial<Record<PlatformAlertChannel, boolean>> = {
    email: Boolean(savedRecipient),
    sms: Boolean(savedPhone),
    in_app: true,
  };

  const alertsEnabled = rows.some(r => r.enabled);
  const pendingType = mutation.isPending && !bulkPending ? mutation.variables?.alertType : undefined;
  const controlsDisabled = isLoading || bulkPending || !alertsEnabled;

  const securityRow = byType.get("security_alerts");
  const suspiciousOn = securityRow ? [
    "low",
    "medium",
  ].includes(securityRow.minSeverity) : false;

  function toggleSuspicious(on: boolean) {
    mutation.mutate(
      {
        alertType: "security_alerts", data: { minSeverity: on ? "low" : "high" },
      },
      {
        onSuccess: () => toast.success(on ? "Suspicious activity alerts on" : "Suspicious activity alerts off"),
        onError: err => toast.error(err.message),
      },
    );
  }

  /** PATCH every alert type, one request each (the API is per type). */
  async function updateAll(build: (row: PlatformAlertSetting) => UpdateAlertSettingPayload["data"], message: string) {
    setBulkPending(true);
    try {
      await Promise.all(rows.map(row => mutation.mutateAsync({
        alertType: row.alertType, data: build(row),
      })));
      toast.success(message);
    }
    catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update alert routing");
    }
    finally {
      setBulkPending(false);
    }
  }

  function toggleType(alertType: PlatformAlertType, enabled: boolean) {
    mutation.mutate(
      {
        alertType, data: { enabled },
      },
      {
        onSuccess: () => toast.success("Routing updated"),
        onError: err => toast.error(err.message),
      },
    );
  }

  /** Swap the saved recipient of one kind for `next`, keeping every other recipient. */
  function replaceRecipient(previous: string, next: string, message: string) {
    void updateAll(
      row => ({
        recipients: [
          ...(next ? [next] : []),
          ...row.recipients.filter(r => r !== previous),
        ],
      }),
      message,
    );
  }

  function saveRecipient() {
    const email = recipientEmail.trim();
    if (email === savedRecipient)
      return;
    if (email && !/^[^\s@]+@[^\s@][^\s.@]*\.[^\s@]+$/.test(email)) {
      toast.error("Enter a valid email address");
      return;
    }
    replaceRecipient(
      savedRecipient,
      email,
      "Recipient email updated",
    );
  }

  function savePhone() {
    const phone = recipientPhone.replace(
      /[\s()-]/g,
      "",
    );
    if (phone === savedPhone)
      return;
    if (phone && !/^\+\d{10,15}$/.test(phone)) {
      toast.error("Enter the number in international format, e.g. +2348012345678");
      return;
    }
    replaceRecipient(
      savedPhone,
      phone,
      "Recipient phone updated",
    );
  }

  function sendTestAlert() {
    testAlert.mutate(
      undefined,
      {
        onSuccess: res => toast.success(
          "Test alert sent",
          { description: `Routed as ${res.data.alertType} to ${res.data.channels.join(", ")}. Delivery can take a minute.` },
        ),
        onError: err => toast.error(err.message),
      },
    );
  }

  return (
    <div className="rounded-2xl surface-sleek text-card-foreground">
      <div className="flex flex-col space-y-1.5 p-6 pb-4">
        <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
          <Bell className="h-5 w-5 text-primary" />
          Notification Preferences
        </h3>
        <p className="text-sm text-muted-foreground">Who receives platform alerts, through which channels, and for which events</p>
      </div>
      <div className="p-6 pt-0 space-y-6">
        {isError && <p className="text-sm text-destructive">{error.message}</p>}

        <div className="flex items-center justify-between rounded-lg border p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10"><Mail className="h-5 w-5 text-primary" /></div>
            <div>
              <h4 className="font-medium">Alerts Enabled</h4>
              <p className="text-sm text-muted-foreground">Turn all platform admin alerts on or off</p>
            </div>
          </div>
          {isLoading
            ? <Skeleton className="h-6 w-11 rounded-full" />
            : (
                <Switch
                  aria-label="Platform alerts"
                  checked={alertsEnabled}
                  disabled={bulkPending || rows.length === 0}
                  onCheckedChange={c => void updateAll(
                    () => ({ enabled: c }),
                    c ? "Alerts enabled" : "Alerts disabled",
                  )}
                />
              )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="security_recipient_email">Recipient Email</Label>
          <div className="flex gap-2">
            <Input
              id="security_recipient_email"
              type="email"
              placeholder="alerts@yourcompany.com"
              value={recipientEmail}
              disabled={isLoading || bulkPending}
              onChange={e => setRecipientEmail(e.target.value)}
              onBlur={saveRecipient}
              onKeyDown={e => e.key === "Enter" && saveRecipient()}
              className="flex-1"
            />
            <Button
              variant="outline"
              onClick={sendTestAlert}
              disabled={!alertsEnabled || testAlert.isPending}
            >
              <Send className="mr-2 h-4 w-4" />
              Test
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">This address receives all alerts sent by email</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="security_recipient_phone">Recipient Phone</Label>
          <Input
            id="security_recipient_phone"
            type="tel"
            placeholder="+2348012345678"
            value={recipientPhone}
            disabled={isLoading || bulkPending}
            onChange={e => setRecipientPhone(e.target.value)}
            onBlur={savePhone}
            onKeyDown={e => e.key === "Enter" && savePhone()}
          />
          <p className="text-xs text-muted-foreground">This number receives all alerts sent by SMS</p>
        </div>
        <Separator />
        <div className="space-y-3">
          <h4 className="font-medium">Channels</h4>
          <div className="grid gap-3 sm:grid-cols-3">
            {CHANNELS.map((c) => {
              const ready = channelReady[c.key];
              const on = ready && rows.length > 0 && rows.every(r => r.channels.includes(c.key));
              return (
                <label
                  key={c.key}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg border p-3",
                    !ready && "opacity-60",
                  )}
                >
                  <span className="min-w-0 text-sm">
                    <span className="flex items-center gap-2">
                      <c.icon className="h-4 w-4 text-muted-foreground" />
                      {c.title}
                    </span>
                    {!ready && (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {c.key === "sms" ? "Add a recipient phone first" : "Add a recipient email first"}
                      </span>
                    )}
                  </span>
                  <Switch
                    aria-label={c.title}
                    checked={on}
                    disabled={controlsDisabled || !ready}
                    onCheckedChange={v => void updateAll(
                      row => ({
                        channels: v ? [
                          ...new Set([
                            ...row.channels,
                            c.key,
                          ]),
                        ] : row.channels.filter(ch => ch !== c.key),
                      }),
                      `${c.title} ${v ? "enabled" : "disabled"}`,
                    )}
                  />
                </label>
              );
            })}
          </div>
        </div>
        <Separator />
        <div className="space-y-4">
          <h4 className="font-medium">Event Categories</h4>
          {CATEGORIES.map((r) => {
            const row = byType.get(r.type);
            return (
              <div
                key={r.type}
                className="flex items-center justify-between rounded-lg border p-3"
              >
                <div className="flex items-center gap-3">
                  <r.icon className={cn(
                    "h-5 w-5",
                    r.tone,
                  )}
                  />
                  <div>
                    <p className="text-sm font-medium">{r.title}</p>
                    <p className="text-xs text-muted-foreground">{r.desc}</p>
                  </div>
                </div>
                {isLoading
                  ? <Skeleton className="h-6 w-11 rounded-full" />
                  : (
                      <Switch
                        aria-label={r.title}
                        checked={row?.enabled ?? false}
                        onCheckedChange={c => toggleType(
                          r.type,
                          c,
                        )}
                        disabled={controlsDisabled || !row || pendingType === r.type}
                      />
                    )}
              </div>
            );
          })}
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Suspicious Activity</p>
                <p className="text-xs text-muted-foreground">Get notified for sign-ins from a new IP address and repeated failed sign-ins</p>
              </div>
            </div>
            <Switch
              aria-label="Suspicious Activity"
              checked={suspiciousOn}
              onCheckedChange={toggleSuspicious}
              disabled={controlsDisabled || !securityRow || pendingType === "security_alerts"}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
