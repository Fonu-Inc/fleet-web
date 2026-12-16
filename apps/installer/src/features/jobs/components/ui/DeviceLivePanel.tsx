import { useInstallerUnitLive } from "@truckmoov/api/auth";
import { formatRelative } from "@truckmoov/app-core/utils/time-utils";
import { LoaderCircle } from "lucide-react";
import { DetailTile } from "@/features/jobs/components/ui/InfoTile";
import {
  CARRIER_BLOCKED_MESSAGE, connectionText, intervalText, onOff, simNetwork,
} from "@/features/jobs/utils/deviceLive";

/** What the platform sees from one unit's tracker, refreshed every 10 seconds while `active`. */
export function DeviceLivePanel({
  jobId, unit, active,
}: {
  jobId: string;
  unit: number;
  active: boolean;
}) {
  const query = useInstallerUnitLive(
    jobId,
    unit,
    active,
  );
  const live = query.data?.data;

  return (
    <section
      className="space-y-3 rounded-xl border p-3"
      data-testid="device-live-panel"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">What we see from the device</p>
        {query.isFetching && <LoaderCircle className="h-4 w-4 animate-spin text-muted-foreground" />}
      </div>
      {!live
        ? (
            <p className="text-muted-foreground">
              {query.isError ? "Could not load the device's data. Retrying." : "Loading the device's data…"}
            </p>
          )
        : (
            <>
              {live.carrierBlocked && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-destructive"
                >
                  {CARRIER_BLOCKED_MESSAGE}
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-3">
                <DetailTile
                  label="TruckMoov connection"
                  value={connectionText(live)}
                />
                <DetailTile
                  label="SIM network"
                  value={simNetwork(live)}
                />
                <DetailTile
                  label="Last report"
                  value={formatRelative(
                    live.lastReportAt,
                    "No report yet",
                  )}
                />
                <DetailTile
                  label="GPS fix"
                  value={onOff(
                    live.gpsFix,
                    "Yes",
                    "No fix yet",
                  )}
                />
                <DetailTile
                  label="External power"
                  value={onOff(
                    live.externalPower,
                    "On",
                    "Off",
                  )}
                />
                <DetailTile
                  label="Ignition"
                  value={onOff(
                    live.ignition,
                    "On",
                    "Off",
                  )}
                />
                <DetailTile
                  label="Signal"
                  value={live.signal === null ? "Not reported yet" : String(live.signal)}
                />
                <DetailTile
                  label="Satellites"
                  value={live.satellites === null ? "Not reported yet" : String(live.satellites)}
                />
                <DetailTile
                  label="Reporting interval"
                  value={intervalText(live)}
                />
              </div>
            </>
          )}
    </section>
  );
}
