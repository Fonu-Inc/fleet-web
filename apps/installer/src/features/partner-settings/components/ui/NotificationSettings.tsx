import { Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { Switch } from "@/components/shadcn/switch";
import { useSettingsStore } from "@/features/partner-settings/stores/settingsStore";
import {
  DEFAULT_NOTIFICATION_PREFS, NOTIFICATION_GROUPS,
} from "@/features/partner-settings/utils/notificationPrefs";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";

/** Settings → Notifications: which updates the partner hears about, and where. */
export function NotificationSettings() {
  const saved = useSettingsStore(s => s.notifications);
  const saveNotifications = useSettingsStore(s => s.saveNotifications);
  const [
    prefs,
    setPrefs,
  ] = useState({
    ...DEFAULT_NOTIFICATION_PREFS,
    ...saved,
  });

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
                  onCheckedChange={on => setPrefs(p => ({
                    ...p,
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
        onClick={() => {
          saveNotifications(prefs);
          toast.success("Notification preferences saved.");
        }}
      >
        <Save className="h-4 w-4" />
        Save Preferences
      </Button>
    </div>
  );
}
