import type { PartnerDisplayPreferences } from "@truckmoov/api/auth/device-partner";
import { useQuery } from "@tanstack/react-query";
import {
  partnerDisplayPreferencesQueryOptions,
  useUpdatePartnerDisplayPreferences,
} from "@truckmoov/api/auth/device-partner";
import {
  Globe, Save,
} from "lucide-react";
import {
  useEffect, useState,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { Label } from "@/components/shadcn/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";

type Language = PartnerDisplayPreferences["language"];

const TIMEZONES: Record<string, string> = {
  "Africa/Lagos": "West Africa Time (GMT+1)",
  "UTC": "Coordinated Universal Time (GMT+0)",
};

const LANGUAGES: Record<Language, string> = {
  en: "English",
  ha: "Hausa",
  yo: "Yoruba",
  ig: "Igbo",
  pcm: "Nigerian Pidgin",
};

/** Settings → Profile: default time zone and language, saved with Save changes. */
export function DisplayPreferencesCard() {
  const saved = useQuery(partnerDisplayPreferencesQueryOptions()).data;
  const update = useUpdatePartnerDisplayPreferences();
  const [
    timezone,
    setTimezone,
  ] = useState("Africa/Lagos");
  const [
    language,
    setLanguage,
  ] = useState<Language>("en");

  useEffect(
    () => {
      if (!saved)
        return;
      setTimezone(saved.timezone);
      setLanguage(saved.language);
    },
    [saved],
  );

  const dirty = !!saved && (timezone !== saved.timezone || language !== saved.language);
  const zones = timezone in TIMEZONES
    ? TIMEZONES
    : {
        [timezone]: timezone.replace(
          "_",
          " ",
        ),
        ...TIMEZONES,
      };

  const save = () => {
    if (!saved)
      return;
    const change: Partial<PartnerDisplayPreferences> = {};
    if (timezone !== saved.timezone)
      change.timezone = timezone;
    if (language !== saved.language)
      change.language = language;
    update.mutate(
      change,
      {
        onSuccess: () => toast.success("Display preferences saved."),
        onError: error => toast.error(error.message),
      },
    );
  };

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-primary" />
          Display Preferences
        </CardTitle>
        <CardDescription>Time and language defaults used for charts, tables, and reports.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="dp-timezone">Default Timezone</Label>
            <Select
              value={timezone}
              onValueChange={setTimezone}
            >
              <SelectTrigger id="dp-timezone"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(zones).map(([
                  value,
                  label,
                ]) => (
                  <SelectItem
                    key={value}
                    value={value}
                  >
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="dp-language">Default Language</Label>
            <Select
              value={language}
              onValueChange={v => setLanguage(v as Language)}
            >
              <SelectTrigger id="dp-language"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(LANGUAGES).map(([
                  value,
                  label,
                ]) => (
                  <SelectItem
                    key={value}
                    value={value}
                  >
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="mt-6">
          <Button
            onClick={save}
            disabled={!dirty || update.isPending}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            Save changes
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
