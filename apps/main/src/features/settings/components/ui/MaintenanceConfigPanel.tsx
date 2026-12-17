import type {
  MaintenanceDispatchAction, MaintenanceSettings,
} from "@truckmoov/api/fleet";
import type { FuelMonitoringSettings } from "@truckmoov/api/fleet/fuel-monitoring";
import {
  useMaintenanceSettings, useUpdateMaintenanceSettings,
} from "@truckmoov/api/fleet";
import {
  useFuelMonitoringSettings, useUpdateFuelMonitoringSettings,
} from "@truckmoov/api/fleet/fuel-monitoring";
import {
  AlertCircle, Fuel, Save, Settings, Wrench,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  Alert, AlertDescription, AlertTitle,
} from "@/components/shadcn/alert";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Separator } from "@/components/shadcn/separator";
import { Switch } from "@/components/shadcn/switch";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";

/** The design app's select trigger is taller and rounder than the shared one. */
const SELECT_TRIGGER_CLASS = "h-10 rounded-xl px-3.5";
const WARN_DAYS_MIN = 1;
const WARN_DAYS_MAX = 30;
const FUEL_DROP_MIN = 1;
const FUEL_DROP_MAX = 100;

function DispatchActionOptions() {
  return (
    <SelectContent>
      <SelectItem value="allow">Allow dispatch</SelectItem>
      <SelectItem value="warn">Warn dispatcher</SelectItem>
      <SelectItem value="block">Block dispatch</SelectItem>
    </SelectContent>
  );
}

/** The Fleet tab (`/settings/fleet`): the tenant's maintenance dispatch rules and fuel-drop alerts. */
export function MaintenanceConfigPanel() {
  const individual = useIsOwnerOperatorAccount();
  const settingsQuery = useMaintenanceSettings();
  const updateMutation = useUpdateMaintenanceSettings();
  const [
    draft,
    setDraft,
  ] = useState<Partial<MaintenanceSettings>>({});
  const [
    warnDaysInput,
    setWarnDaysInput,
  ] = useState<string | null>(null);
  const fuelQuery = useFuelMonitoringSettings();
  const updateFuelMutation = useUpdateFuelMonitoringSettings();
  const [
    fuelDraft,
    setFuelDraft,
  ] = useState<Partial<FuelMonitoringSettings>>({});
  const [
    fuelDropInput,
    setFuelDropInput,
  ] = useState<string | null>(null);

  const saved = settingsQuery.data?.data;
  const loading = settingsQuery.isPending;
  const form = saved ? {
    ...saved, ...draft,
  } : undefined;
  const warnDays = warnDaysInput ?? (form ? String(form.warnDaysBefore) : "");
  const savedFuel = fuelQuery.data?.data;
  const fuelForm = savedFuel ? {
    ...savedFuel, ...fuelDraft,
  } : undefined;
  const fuelDrop = fuelDropInput ?? (fuelForm ? String(fuelForm.fuelDropThresholdPercent) : "");
  const saving = updateMutation.isPending || updateFuelMutation.isPending;

  const handleSave = async () => {
    if (!form && !fuelForm)
      return;
    const days = Number(warnDays);
    if (form && (!Number.isInteger(days) || days < WARN_DAYS_MIN || days > WARN_DAYS_MAX)) {
      toast.error(`Warning period must be a whole number from ${WARN_DAYS_MIN} to ${WARN_DAYS_MAX} days`);
      return;
    }
    const threshold = Number(fuelDrop);
    if (fuelForm && (!Number.isInteger(threshold) || threshold < FUEL_DROP_MIN || threshold > FUEL_DROP_MAX)) {
      toast.error(`Fuel drop threshold must be a whole number from ${FUEL_DROP_MIN} to ${FUEL_DROP_MAX}`);
      return;
    }
    try {
      await Promise.all([
        form && updateMutation.mutateAsync({
          ...form, warnDaysBefore: days,
        }),
        fuelForm && updateFuelMutation.mutateAsync({
          ...fuelForm, fuelDropThresholdPercent: threshold,
        }),
      ]);
      setDraft({});
      setWarnDaysInput(null);
      setFuelDraft({});
      setFuelDropInput(null);
      toast.success("Settings saved");
    }
    catch (error) {
      toast.error((error as Error).message || "Failed to save settings");
    }
  };

  const setAction = (key: "dispatchOverdueAction" | "dispatchDueAction") => (value: string) =>
    setDraft(current => ({
      ...current, [key]: value as MaintenanceDispatchAction,
    }));

  return (
    <div className="rounded-2xl surface-sleek text-card-foreground bg-card/50 border-border/50">
      <div className="flex flex-col space-y-1.5 p-6 pb-4">
        <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
          <Settings className="h-5 w-5 text-primary" />
          Maintenance & Fuel Configuration
        </h3>
        <p className="text-sm text-muted-foreground">{individual ? "Configure maintenance warnings and fuel monitoring thresholds for your vehicles." : "Configure dispatch rules and fuel monitoring thresholds for your fleet."}</p>
      </div>
      <div className="p-6 pt-0 space-y-6">
        {settingsQuery.isError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{individual ? "Unable to load maintenance settings" : "Unable to load fleet settings"}</AlertTitle>
            <AlertDescription>{settingsQuery.error.message}</AlertDescription>
          </Alert>
        )}
        {fuelQuery.isError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Unable to load fuel monitoring settings</AlertTitle>
            <AlertDescription>{fuelQuery.error.message}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Wrench className="h-4 w-4 text-muted-foreground" />
            {individual ? "Maintenance Warnings" : "Dispatch Rules"}
          </div>

          {!individual && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="dispatchOverdueAction">When maintenance is OVERDUE</Label>
                <Select
                  disabled={!form}
                  value={form?.dispatchOverdueAction}
                  onValueChange={setAction("dispatchOverdueAction")}
                >
                  <SelectTrigger
                    id="dispatchOverdueAction"
                    className={SELECT_TRIGGER_CLASS}
                  >
                    <SelectValue placeholder={loading ? "Loading…" : "-"} />
                  </SelectTrigger>
                  <DispatchActionOptions />
                </Select>
                <p className="text-xs text-muted-foreground">Action when a vehicle has overdue maintenance items</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="dispatchDueAction">When maintenance is DUE</Label>
                <Select
                  disabled={!form}
                  value={form?.dispatchDueAction}
                  onValueChange={setAction("dispatchDueAction")}
                >
                  <SelectTrigger
                    id="dispatchDueAction"
                    className={SELECT_TRIGGER_CLASS}
                  >
                    <SelectValue placeholder={loading ? "Loading…" : "-"} />
                  </SelectTrigger>
                  <DispatchActionOptions />
                </Select>
                <p className="text-xs text-muted-foreground">Action when maintenance is due within the warning period</p>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label
              htmlFor="maintenanceWarnDays"
              required
            >
              Warning Period (days)
            </Label>
            <Input
              id="maintenanceWarnDays"
              type="number"
              min={WARN_DAYS_MIN}
              max={WARN_DAYS_MAX}
              value={warnDays}
              onChange={e => setWarnDaysInput(e.target.value)}
              disabled={!form}
              className="max-w-32"
            />
            <p className="text-xs text-muted-foreground">Days before due date to start showing warnings</p>
          </div>
        </div>

        <Separator />

        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Fuel className="h-4 w-4 text-muted-foreground" />
            Fuel Monitoring
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label>Fuel Anomaly Alerts</Label>
              <p className="text-xs text-muted-foreground">Alert when a tracker reports a sudden fuel drop</p>
            </div>
            <Switch
              aria-label="Fuel Anomaly Alerts"
              checked={fuelForm?.fuelAnomalyAlertsEnabled ?? false}
              onCheckedChange={checked => setFuelDraft(current => ({
                ...current, fuelAnomalyAlertsEnabled: checked,
              }))}
              disabled={!fuelForm}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="fuelDropThreshold">Fuel Drop Threshold (%)</Label>
            <div className="flex items-center gap-2">
              <Input
                id="fuelDropThreshold"
                type="number"
                min={FUEL_DROP_MIN}
                max={FUEL_DROP_MAX}
                value={fuelForm ? fuelDrop : ""}
                placeholder={fuelQuery.isPending ? "Loading…" : "-"}
                onChange={e => setFuelDropInput(e.target.value)}
                disabled={!fuelForm}
                className="max-w-32"
              />
              <span className="text-sm text-muted-foreground">% drop to trigger alert</span>
            </div>
            <p className="text-xs text-muted-foreground">A drop of at least this many percent of the tank within 30 minutes triggers an alert</p>
          </div>
        </div>

        <Separator />

        <div className="flex justify-end">
          <Button
            onClick={() => void handleSave()}
            disabled={(!form && !fuelForm) || saving}
          >
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </div>
    </div>
  );
}
