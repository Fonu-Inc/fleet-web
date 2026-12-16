import type { InstallerDeviceCheck } from "@truckmoov/api/auth";
import { useRunInstallerDeviceCheck } from "@truckmoov/api/auth";
import {
  Check, Loader2, Minus, X,
} from "lucide-react";
import { Button } from "@/components/shadcn/button";

function Mark({ ok }: { ok: boolean | null | undefined }) {
  if (ok === true)
    return <Check className="h-4 w-4 shrink-0 text-emerald-600" />;
  if (ok === false)
    return <X className="h-4 w-4 shrink-0 text-destructive" />;
  return <Minus className="h-4 w-4 shrink-0 text-muted-foreground" />;
}

function Row({
  label, ok,
}: {
  label: string;
  ok: boolean | null | undefined;
}) {
  return (
    <li className="flex items-start gap-2">
      <Mark ok={ok} />
      <span className="font-medium">{label}</span>
    </li>
  );
}

const TITLES: Record<InstallerDeviceCheck["status"], string> = {
  running: "Checking the device…",
  passed: "Device set up correctly",
  failed: "Device check failed",
  skipped: "Live check not available",
};

/** The platform's check of a fitted unit, judged from the device's data only. */
export function DeviceCheckPanel({
  jobId, unit, check, canRun,
}: {
  jobId: string;
  unit: number;
  check: InstallerDeviceCheck | null | undefined;
  canRun: boolean;
}) {
  const run = useRunInstallerDeviceCheck();
  const running = check?.status === "running" || run.isPending;

  return (
    <div className="space-y-3 rounded-xl border p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">Device check</p>
        {canRun && (
          <Button
            size="sm"
            variant="outline"
            disabled={running}
            onClick={() => run.mutate({
              jobId, unit,
            })}
          >
            {running && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
            {check ? "Check again" : "Run check"}
          </Button>
        )}
      </div>
      {!check
        ? (
            <p className="text-muted-foreground">
              Runs by itself once the device first reports. It is judged from the device's data: reporting to TruckMoov on an MTN SIM, a recent GPS fix and reports as often as expected.
            </p>
          )
        : (
            <>
              <p className={check.status === "passed" ? "text-emerald-700" : check.status === "failed" ? "text-destructive" : "text-muted-foreground"}>
                {TITLES[check.status]}
                {check.reason && check.status !== "passed" ? `: ${check.reason}` : ""}
              </p>
              {check.status !== "skipped" && (
                <ul className="space-y-1.5">
                  <Row
                    label="Reporting to TruckMoov"
                    ok={check.online}
                  />
                  <Row
                    label="GPS fix"
                    ok={check.status === "running" ? null : check.gpsFix}
                  />
                </ul>
              )}
              <p className="text-xs text-muted-foreground">Judged from the device's data.</p>
            </>
          )}
      {run.error && <p className="text-xs text-destructive">{run.error.message}</p>}
    </div>
  );
}
