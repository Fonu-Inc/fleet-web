import type { InstallerDeviceCheck } from "@truckmoov/api/auth";
import { useRunInstallerDeviceCheck } from "@truckmoov/api/auth";
import {
  Check, Loader2, Minus, X,
} from "lucide-react";
import { Button } from "@/components/shadcn/button";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/shadcn/collapsible";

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
  const r = check.readBack;
  if (!r)
    return check.status === "running" ? "Asking the device…" : "No answer from the device";
  const server = r.host ? `${r.host}:${r.port ?? "?"}` : "not set";
  return `APN ${r.apn ?? "not set"} · server ${server} · GPRS ${r.gprsOn === false ? "off" : "on"}`;
}

function settingsOk(check: InstallerDeviceCheck) {
  if (check.status === "running" && !check.readBack)
    return null;
  const e = check.expected;
  if (!e?.host && !e?.port && !e?.apn)
    return null;
  return !!check.readBack && check.mismatches.length === 0;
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
  const expected = check?.expected;
  const noExpected = check && check.status !== "skipped" && !expected?.host && !expected?.port && !expected?.apn;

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
                  {check.mismatches.map(m => (
                    <Row
                      key={m.field}
                      label={`Wrong ${m.field}`}
                      ok={false}
                      detail={`Device has ${m.actual ?? "nothing"}, expected ${m.expected}`}
                    />
                  ))}
                  <Row
                    label="GPS fix"
                    ok={check.status === "running" ? null : check.gpsFix}
                  />
                </ul>
              )}
              {noExpected && <p className="text-xs text-muted-foreground">No expected server or APN is set for this model, so the settings are shown but not judged.</p>}
              {(check.gprssetReply || check.paramReply) && (
                <Collapsible>
                  <CollapsibleTrigger className="text-xs font-medium underline">Device replies</CollapsibleTrigger>
                  <CollapsibleContent className="space-y-1 pt-2 text-xs">
                    {check.gprssetReply && <code className="block break-all rounded bg-muted p-2">{check.gprssetReply}</code>}
                    {check.paramReply && <code className="block break-all rounded bg-muted p-2">{check.paramReply}</code>}
                  </CollapsibleContent>
                </Collapsible>
              )}
            </>
          )}
      {run.error && <p className="text-xs text-destructive">{run.error.message}</p>}
    </div>
  );
}
