import { useQuery } from "@tanstack/react-query";
import {
  getSystemSettingsQueryOptions,
  useUpdateSystemSettings,
} from "@truckmoov/api/auth";
import { Globe } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Label } from "@/components/shadcn/label";
import { Switch } from "@/components/shadcn/switch";
import { FeatureFlagsSection } from "@/features/settings/components/ui/FeatureFlagsSection";

type FeatureKey = "allowNewTenantRegistration" | "maintenanceMode" | "enableBetaFeatures";

/** Fleetflow's switch defaults (`defaultChecked` on registration and beta). */
const DEFAULTS: Record<FeatureKey, boolean> = {
  allowNewTenantRegistration: true,
  maintenanceMode: false,
  enableBetaFeatures: true,
};

const FEATURES: Array<{
  key: FeatureKey; label: string; description: string;
}> = [
  {
    key: "allowNewTenantRegistration", label: "Allow New Tenant Registration", description: "Enable self-service tenant onboarding. When off, new applications can't be started or submitted",
  },
  {
    key: "maintenanceMode", label: "Maintenance Mode", description: "Temporarily disable platform access. Tenants and installers can't sign in or renew sessions; platform staff can",
  },
  {
    key: "enableBetaFeatures", label: "Enable Beta Features", description: "Allow access to experimental features",
  },
];

/**
 * `/settings/features` — fleetflow's Platform Features card. As in fleetflow
 * there's no Save button: each switch toggles directly, and here each flip is
 * written straight to system settings `features` (merged with the rest).
 *
 * `enableBetaFeatures` is an accepted API field but nothing on the platform
 * reads it yet (see its type comment in packages/api).
 */
export function PlatformFeaturesPanel() {
  const systemSettingsQuery = useQuery(getSystemSettingsQueryOptions());
  const features = systemSettingsQuery.data?.data?.features;
  const updateSettings = useUpdateSystemSettings();
  // Values flipped on this visit — shown straight away, rolled back on error.
  const [
    pending,
    setPending,
  ] = useState<Partial<Record<FeatureKey, boolean>>>({});

  const valueOf = (key: FeatureKey) => pending[key] ?? features?.[key] ?? DEFAULTS[key];
  const loading = systemSettingsQuery.isLoading;

  const toggle = (key: FeatureKey, checked: boolean) => {
    setPending(p => ({
      ...p, [key]: checked,
    }));
    updateSettings.mutate(
      {
        data: {
          features: {
            ...(features ?? {}), ...pending, [key]: checked,
          },
        },
      },
      {
        onError: (error) => {
          toast.error(error.message);
          setPending((p) => {
            const next = { ...p };
            delete next[key];
            return next;
          });
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl surface-sleek text-card-foreground">
        <div className="flex flex-col space-y-1.5 p-6 pb-4">
          <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" />
            Platform Features
          </h3>
          <p className="text-sm text-muted-foreground">
            Toggle platform-wide capabilities
          </p>
        </div>
        <div className="p-6 pt-0 space-y-6">
          <div className="space-y-4">
            <div className="space-y-4">
              {FEATURES.map(f => (
                <div
                  key={f.key}
                  className="flex items-center justify-between"
                >
                  <div>
                    <Label htmlFor={`feature-${f.key}`}>{f.label}</Label>
                    <p className="text-sm text-muted-foreground">
                      {f.description}
                    </p>
                  </div>
                  <Switch
                    id={`feature-${f.key}`}
                    checked={valueOf(f.key)}
                    disabled={loading}
                    onCheckedChange={c => toggle(
                      f.key,
                      c,
                    )}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <FeatureFlagsSection />
    </div>
  );
}
