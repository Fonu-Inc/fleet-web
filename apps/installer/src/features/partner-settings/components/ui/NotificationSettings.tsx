import type { PartnerNotificationPreferences } from "@truckmoov/api/auth/device-partner";
import { useQuery } from "@tanstack/react-query";
import {
  partnerNotificationPreferencesQueryOptions, useUpdatePartnerNotificationPreferences,
} from "@truckmoov/api/auth/device-partner";
import { Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Switch } from "@/components/shadcn/switch";
import { NOTIFICATION_GROUPS } from "@/features/partner-settings/utils/notificationPrefs";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";

/** Settings → Notifications: which updates the partner hears about, and where. */
export function NotificationSettings() {
  const saved = useQuery(partnerNotificationPreferencesQueryOptions());
  const update = useUpdatePartnerNotificationPreferences();
  const [
    edits,
    setEdits,
  ] = useState<Partial<PartnerNotificationPreferences>>({});

  if (!saved.data) {
    if (saved.isError) {
      return (
        <Card>
          <CardContent className="space-y-3 p-6 text-sm text-muted-foreground">
            <p>{saved.error?.message || "Unable to load your notification preferences."}</p>
            <Button
              variant="outline"
              onClick={() => saved.refetch()}
            >
              Try again
            </Button>
          </CardContent>
        </Card>
      );
    }
    return <Skeleton className="h-96 w-full rounded-2xl" />;
  }

  const prefs = {
    ...saved.data,
    ...edits,
  };
  const save = () => update.mutate(
    edits,
    {
      onSuccess: () => {
        setEdits({});
        toast.success("Notification preferences saved.");
      },
      onError: error => toast.error((error as { message?: string }).message || "Unable to save your notification preferences."),
    },
  );

  return (
    <div className="space-y-6">
      {NOTIFICATION_GROUPS.map(group => (
        <Card
          key={group.title}
          className="rounded-2xl"
        >
          <CardHeader>
            <CardTitle>{group.title}</CardTitle>
            <CardDescription>{group.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {group.items.map(item => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 rounded-xl border p-3"
              >
                <div className="min-w-0">
                  <p
                    id={`dp-notify-${item.key}`}
                    className="text-sm font-medium"
                  >
                    {item.label}
                  </p>
                  <p className="text-sm text-muted-foreground">{item.description}</p>
                </div>
                <Switch
                  aria-labelledby={`dp-notify-${item.key}`}
                  checked={prefs[item.key]}
                  onCheckedChange={on => setEdits(e => ({
                    ...e,
                    [item.key]: on,
                  }))}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
      <Button
        className="gap-2"
        disabled={!Object.keys(edits).length || update.isPending}
        onClick={save}
      >
        <Save className="h-4 w-4" />
        Save Preferences
      </Button>
    </div>
  );
}
