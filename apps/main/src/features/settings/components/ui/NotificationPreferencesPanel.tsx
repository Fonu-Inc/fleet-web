import type {
  DrivingInsightsFrequency, NotificationPreferences,
} from "@truckmoov/api/auth";
import { useQuery } from "@tanstack/react-query";
import {
  getNotificationPreferencesQueryOptions,

  useUpdateNotificationPreferences,
} from "@truckmoov/api/auth";
import {
  AlertCircle, Bell, Mail, Phone,
} from "lucide-react";
import {
  useEffect, useState,
} from "react";
import { toast } from "sonner";

import {
  Alert, AlertDescription, AlertTitle,
} from "@/components/shadcn/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Switch } from "@/components/shadcn/switch";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";

type SwitchKey = Exclude<keyof NotificationPreferences, "drivingInsightsFrequency">;

type PreferenceRow = {
  key: SwitchKey;
  label: string;
  description: string;
  icon?: typeof Bell;
};

const ALERT_PREFERENCES: PreferenceRow[] = [
  {
    key: "jobAssignment", label: "Job Assignments", description: "When a job is assigned or a job offer arrives",
  },
  {
    key: "jobCompletion", label: "Job Completions & Cancellations", description: "When jobs are delivered or cancelled",
  },
  {
    key: "incidentAlerts", label: "Vehicle & Driver Alerts", description: "Every violation, plus safety, device and SOS alerts of medium severity or higher",
  },
  {
    key: "maintenanceReminders", label: "Maintenance Reminders", description: "Due and overdue maintenance reminder emails",
  },
  {
    key: "fuelAlerts", label: "Fuel Alerts", description: "Sudden fuel drops reported by trackers",
  },
  {
    key: "geofenceAlerts", label: "Geofence Alerts", description: "When vehicles enter or exit zones",
  },
  {
    key: "deviceInsights", label: "Device Insights", description: "A summary of your trackers and vehicles at 20:00 each day, emailed only when a tracker needs attention",
  },
];

const DRIVING_INSIGHTS_FREQUENCIES: {
  value: DrivingInsightsFrequency; label: string;
}[] = [
  {
    value: "off", label: "Off",
  },
  {
    value: "daily", label: "Daily",
  },
  {
    value: "weekly", label: "Weekly",
  },
  {
    value: "monthly", label: "Monthly",
  },
];

const OWNER_OPERATOR_ALERT_PREFERENCES: PreferenceRow[] = ALERT_PREFERENCES
  .filter(row => row.key !== "jobAssignment" && row.key !== "jobCompletion")
  .map(row => (row.key === "incidentAlerts" ? {
    ...row, label: "Vehicle Alerts",
  } : row));

const DELIVERY_CHANNELS: PreferenceRow[] = [
  {
    key: "emailDigest", label: "Email Digest", description: "A daily email summarising yesterday's activity", icon: Mail,
  },
  {
    key: "smsAlerts", label: "SMS Alerts", description: "Violations and high or critical alerts by SMS to your profile phone number", icon: Phone,
  },
  {
    key: "pushAlerts", label: "Push Notifications", description: "Real-time notifications in the FleetPro mobile app", icon: Bell,
  },
];

// The design app's card, verbatim. The shared shadcn `Card` adds a border,
// shadow and different padding the reference doesn't have.
const CARD = "rounded-2xl surface-sleek text-card-foreground bg-card/50 border-border/50";
const CARD_HEADER = "flex flex-col space-y-1.5 p-6 pb-4";
const CARD_TITLE = "text-base font-semibold leading-none tracking-tight text-foreground font-display";
const CARD_CONTENT = "p-6 pt-0 space-y-4";

function LoadingPanel() {
  return (
    <div
      className="space-y-6"
      aria-label="Loading notification preferences"
    >
      {[
        ALERT_PREFERENCES.length,
        DELIVERY_CHANNELS.length,
      ].map(rowCount => (
        <div
          key={rowCount}
          className={CARD}
        >
          <div className={CARD_HEADER}>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <div className={CARD_CONTENT}>
            {Array.from({ length: rowCount }).map((_, index) => (
              <Skeleton
                key={index}
                className="h-16 w-full"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function NotificationPreferencesPanel() {
  const preferencesQuery = useQuery(getNotificationPreferencesQueryOptions());
  const updateMutation = useUpdateNotificationPreferences();
  const individual = useIsOwnerOperatorAccount();
  const serverPreferences = preferencesQuery.data?.data.notificationPreferences;
  const [
    preferences,
    setPreferences,
  ] = useState<NotificationPreferences | null>(null);

  useEffect(
    () => {
      if (serverPreferences)
        setPreferences(serverPreferences);
    },
    [serverPreferences],
  );

  if (preferencesQuery.isPending)
    return <LoadingPanel />;

  if (preferencesQuery.isError || !preferences) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Unable to load notification preferences</AlertTitle>
        <AlertDescription>{preferencesQuery.error?.message ?? "The server returned an invalid response."}</AlertDescription>
      </Alert>
    );
  }

  const updatePreference = <K extends keyof NotificationPreferences>(key: K, value: NotificationPreferences[K]) => {
    const previousValue = preferences[key];
    setPreferences(current => current
      ? {
          ...current, [key]: value,
        }
      : current);

    updateMutation.mutate(
      { data: { [key]: value } },
      {
        onSuccess: () => toast.success("Notification preference updated"),
        onError: (error) => {
          setPreferences(current => current
            ? {
                ...current, [key]: previousValue,
              }
            : current);
          toast.error(error.message);
        },
      },
    );
  };

  const renderRows = (rows: PreferenceRow[], showIcons = false) => rows.map((item) => {
    const Icon = item.icon;
    return (
      <div
        key={item.key}
        className="flex items-center justify-between py-3 border-b border-border/50 last:border-0"
      >
        <div className={showIcons ? "flex items-center gap-3" : undefined}>
          {showIcons && Icon && (
            <div className="p-2 rounded-lg bg-muted">
              <Icon className="h-4 w-4 text-muted-foreground" />
            </div>
          )}
          <div>
            <p className="font-medium">{item.label}</p>
            <p className="text-sm text-muted-foreground">{item.description}</p>
          </div>
        </div>
        <Switch
          aria-label={item.label}
          checked={preferences[item.key]}
          disabled={updateMutation.isPending}
          onCheckedChange={checked => updatePreference(
            item.key,
            checked,
          )}
        />
      </div>
    );
  });

  return (
    <>
      <div className={CARD}>
        <div className={CARD_HEADER}>
          <h3 className={CARD_TITLE}>Alert Preferences</h3>
          <p className="text-sm text-muted-foreground">Choose which events trigger notifications</p>
        </div>
        <div className={CARD_CONTENT}>
          {renderRows(individual ? OWNER_OPERATOR_ALERT_PREFERENCES : ALERT_PREFERENCES)}
          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <p className="font-medium">Driving Insights</p>
              <p className="text-sm text-muted-foreground">Your driving score, events and a safety tip, by email and in the app at 20:00 on the last day of each period</p>
            </div>
            <Select
              value={preferences.drivingInsightsFrequency ?? "weekly"}
              disabled={updateMutation.isPending}
              onValueChange={value => updatePreference(
                "drivingInsightsFrequency",
                value as DrivingInsightsFrequency,
              )}
            >
              <SelectTrigger
                aria-label="Driving Insights"
                className="w-[130px] shrink-0"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DRIVING_INSIGHTS_FREQUENCIES.map(option => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className={CARD}>
        <div className={CARD_HEADER}>
          <h3 className={CARD_TITLE}>Delivery Channels</h3>
          <p className="text-sm text-muted-foreground">How you want to receive notifications</p>
        </div>
        <div className={CARD_CONTENT}>
          {renderRows(
            DELIVERY_CHANNELS,
            true,
          )}
        </div>
      </div>
    </>
  );
}
