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
  label, ok, detail,
}: {
  label: string;
  ok: boolean | null | undefined;
  detail?: string | null;
}) {
  return (
    <li className="flex items-start gap-2">
      <Mark ok={ok} />
      <span className="min-w-0">
        <span className="font-medium">{label}</span>
        {detail && <span className="block break-all text-xs text-muted-foreground">{detail}</span>}
      </span>
    </li>
  );
}

function settingsDetail(check: InstallerDeviceCheck) {
  if (!check.answered)
    return check.status === "running" ? "Asking the device…" : "No answer from the device";
  return `GPRS ${check.gprsOn === false ? "off" : "on"}`;
}

function settingsOk(check: InstallerDeviceCheck) {
  if (check.status === "running" && !check.answered)
    return null;
  if (!check.expectedKnown)
    return null;
  return check.answered && check.mismatches.length === 0;
}

const TITLES: Record<InstallerDeviceCheck["status"], string> = {
  running: "Checking the device…",
  passed: "Device set up correctly",
  failed: "Device check failed",
  skipped: "Live check not available",
};

/** The platform's own check of a fitted unit: online, settings read back from the device, GPS fix. */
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
  const noExpected = check && check.status !== "skipped" && !check.expectedKnown;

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
              Runs by itself once the device first reports. It reads the settings back from the device and looks for a GPS fix.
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
                    label="Online"
                    ok={check.online}
                  />
                  <Row
                    label={check.corrected ? "Settings (corrected by the platform)" : "Settings"}
                    ok={settingsOk(check)}
                    detail={settingsDetail(check)}
                  />
                  {check.answered && (
                    <>
                      {check.serverMatches !== null && (
                        <Row
                          label={check.serverMatches ? "Server address matches" : "Server address doesn't match"}
                          ok={check.serverMatches}
                        />
                      )}
                      {check.portMatches !== null && (
                        <Row
                          label={check.portMatches ? "Server port matches" : "Server port doesn't match"}
                          ok={check.portMatches}
                        />
                      )}
                      {check.apnMatches !== null && (
                        <Row
                          label={check.apnMatches ? "APN matches" : "APN doesn't match"}
                          ok={check.apnMatches}
                        />
                      )}
                      {check.gprsOn === false && (
                        <Row
                          label="GPRS is off on the device"
                          ok={false}
                        />
                      )}
                    </>
                  )}
                  <Row
                    label="GPS fix"
                    ok={check.status === "running" ? null : check.gpsFix}
                  />
                </ul>
              )}
              {noExpected && <p className="text-xs text-muted-foreground">No expected server or APN is set for this model, so the settings are not judged.</p>}
            </>
          )}
      {run.error && <p className="text-xs text-destructive">{run.error.message}</p>}
    </div>
  );
}
