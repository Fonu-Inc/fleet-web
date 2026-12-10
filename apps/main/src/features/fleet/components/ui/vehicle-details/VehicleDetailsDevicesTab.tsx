import type { FleetDevice } from "@truckmoov/api/fleet";
import { formatCompactRelative } from "@truckmoov/app-core/utils/time-utils";
import {
  Cpu, Eye, Loader2,
} from "lucide-react";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Button } from "@/components/shadcn/button";
import { CARD_CLASS } from "@/features/fleet/components/ui/violations/violationsUi";
import { cn } from "@/lib/utils";

type DeviceState = "online" | "offline" | "never reported" | "suspended" | "decommissioned";

const BADGE_CLASS = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border-transparent shadow-sm";

const STATE_CLASS: Record<DeviceState, string> = {
  "online": "text-primary-foreground bg-success hover:bg-success",
  "offline": "text-muted-foreground bg-muted hover:bg-muted",
  "never reported": "text-muted-foreground bg-muted hover:bg-muted",
  "suspended": "text-primary-foreground bg-warning hover:bg-warning",
  "decommissioned": "text-destructive bg-destructive/10 hover:bg-destructive/10",
};

/** The server's heartbeat against the tracking status timeout, so this matches the Devices page. */
function deviceState(device: FleetDevice): DeviceState {
  if (device.lifecycleStatus === "suspended")
    return "suspended";
  if (device.lifecycleStatus === "decommissioned")
    return "decommissioned";
  if (device.heartbeat === "online")
    return "online";
  return device.heartbeat === "never_reported" ? "never reported" : "offline";
}

/** Devices tab: the trackers attached to this vehicle. */
export function VehicleDetailsDevicesTab({
  devices,
  isLoading,
  isError,
  onRetry,
}: {
  devices: FleetDevice[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  return (
    <div className={CARD_CLASS}>
      <div className="flex flex-col space-y-1.5 p-6 pb-3">
        <h3 className="tracking-tight text-foreground font-display text-sm font-medium flex items-center gap-2">
          <Cpu className="h-4 w-4 text-primary" />
          Devices Attached to this Vehicle
        </h3>
        <p className="text-sm text-muted-foreground mt-1.5">Trackers fitted to this vehicle and when they last reported.</p>
      </div>
      <div className="p-6 pt-0 space-y-3">
        {isLoading && (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}
        {!isLoading && isError && (
          <div className="py-8 text-center">
            <p className="text-sm text-muted-foreground">We couldn't load this section.</p>
            <Button
              variant="link"
              onClick={onRetry}
            >
              Try again
            </Button>
          </div>
        )}
        {!isLoading && !isError && devices.length === 0 && (
          <EmptyState
            icon={Cpu}
            title="No devices attached"
            description="Assign a tracker to this vehicle to see it here."
            className="py-8"
          />
        )}
        {!isLoading && !isError && devices.map((device) => {
          const state = deviceState(device);
          return (
            <div
              key={device.id}
              className="rounded-lg border border-border p-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 shrink-0">
                    <Cpu className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm">{device.manufacturer || "-"}</p>
                    <p className="text-xs text-muted-foreground">{device.model || "-"}</p>
                    <p className="text-xs font-mono text-muted-foreground mt-1 truncate">
                      {`IMEI ${device.imei}`}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className={cn(
                    BADGE_CLASS,
                    STATE_CLASS[state],
                  )}
                  >
                    {state}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatCompactRelative(
                      device.lastSeen,
                      "-",
                    )}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex justify-end">
                {/* ponytail: the device details dialog lives in the device
                    feature (features/device DeviceDetailsSheet) and features
                    can't import each other; enable once it moves to shared/. */}
                <Button
                  variant="outline"
                  size="sm"
                  disabled
                >
                  <Eye className="h-3.5 w-3.5 mr-1.5" />
                  {" "}
                  View Device Details
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
