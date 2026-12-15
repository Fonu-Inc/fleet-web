import type { InstallerJobDetail } from "@truckmoov/api/auth";
import type { VerificationStatus } from "@/features/jobs/hooks/useJobVerification";
import { useStartInstallerDeviceVerification } from "@truckmoov/api/auth";
import {
  CircleCheck,
  CircleDashed,
  CircleX,
  Cpu,
  LoaderCircle,
  RotateCw,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { useJobVerification } from "@/features/jobs/hooks/useJobVerification";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

type Unit = InstallerJobDetail["units"][number];

/** The design's setup states, from the device verification status. */
const STATE: Record<VerificationStatus, "Not Started" | "Awaiting Report" | "Confirmed" | "Problem"> = {
  not_started: "Not Started",
  waiting: "Awaiting Report",
  verified: "Confirmed",
  failed: "Problem",
};

const STATE_ICON = {
  "Not Started": <CircleDashed className="h-4 w-4 text-muted-foreground" />,
  "Awaiting Report": <LoaderCircle className="h-4 w-4 animate-spin text-primary" />,
  "Confirmed": <CircleCheck className="h-4 w-4 text-success" />,
  "Problem": <TriangleAlert className="h-4 w-4 text-destructive" />,
};

/**
 * The design's Device Setup card (`jds`), driven by device verification
 * (POST /auth/installer/jobs/:id/devices/verification and its monitor). Set Up and Retry start
 * verification for every device on the job: the endpoint is per job, not per device.
 *
 * A failed unit lists its model's saved commands for troubleshooting.
 *
 * ponytail: the design's per-device "fitted" tick, IMEI link, pre-checks, Send It Myself and setup
 * log have no installer API yet; add them when it does.
 */
export function DeviceSetupCard({ job }: { job: InstallerJobDetail }) {
  const verification = useJobVerification(job);
  const start = useStartInstallerDeviceVerification();
  const started = job.status === "in_progress";
  const units = job.units;
  const stateOf = (u: Unit) => STATE[verification.statusOf(u)];
  const count = (state: string) => units.filter(u => stateOf(u) === state).length;
  const canSetUp = units.some(u => u.device && stateOf(u) === "Not Started");
  const canRetry = units.some(u => u.device && stateOf(u) === "Problem");
  const guideOf = (u: Unit) => (u.device
    ? job.deviceGuides?.find(g => `${g.manufacturer}|${g.model}`.toLowerCase() === `${u.device?.manufacturer}|${u.device?.model}`.toLowerCase())
    : undefined);

  const setUp = () => start.mutate(
    { jobId: job.id },
    { onError: error => toast.error(error.message || "Could not start the device setup.") },
  );

  return (
    <Card data-testid="device-setup">
      <CardHeader>
        <CardTitle>Device Setup</CardTitle>
        <CardDescription>
          {started
            ? "Fit each device, link it to its vehicle, then set it up. The system sends every command for you."
            : "Setup opens once you start the installation on arrival."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          {([
            [
              "Confirmed",
              count("Confirmed"),
              "text-success",
            ],
            [
              "Waiting",
              count("Awaiting Report"),
              "text-primary",
            ],
            [
              "Problem",
              count("Problem"),
              "text-destructive",
            ],
            [
              "Not Started",
              count("Not Started"),
              "text-muted-foreground",
            ],
          ] as const).map(([
            label,
            value,
            tone,
          ]) => (
            <div
              key={label}
              className="rounded-xl border p-3"
            >
              <p className={`text-xl font-semibold ${tone}`}>{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
        {units.length > 1 && (
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={!started || !canSetUp || start.isPending}
              onClick={setUp}
            >
              <Cpu className="mr-1 h-4 w-4" />
              Set Up All
            </Button>
            <Button
              variant="outline"
              disabled={!started || !canRetry || start.isPending}
              onClick={setUp}
            >
              <RotateCw className="mr-1 h-4 w-4" />
              Retry All Failed
            </Button>
          </div>
        )}
        <div className={units.length > 1 ? "grid gap-4 lg:grid-cols-2" : "grid gap-4"}>
          {units.map((u) => {
            const state = stateOf(u);
            const plate = u.vehicle?.registrationNumber ?? `Unit ${u.index + 1}`;
            const confirmed = state === "Confirmed";
            const commands = guideOf(u)?.commands ?? [];
            return (
              <div
                key={u.index}
                className="space-y-3 rounded-2xl border p-4"
                data-testid={`setup-${plate}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    {STATE_ICON[state]}
                    {plate}
                  </p>
                  <StatusBadge value={state} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {u.vehicle ? `${u.vehicle.make} ${u.vehicle.model}` : "-"}
                  {" · "}
                  {u.device ? `${u.device.manufacturer} ${u.device.model}` : "No device bound yet"}
                  {" · Reserved IMEI "}
                  {u.device?.imei || "not recorded"}
                </p>
                {state === "Not Started" && (
                  <Button
                    className="w-full"
                    disabled={!started || !u.device || start.isPending}
                    onClick={setUp}
                  >
                    <Cpu className="mr-1 h-4 w-4" />
                    Set Up Device
                  </Button>
                )}
                {state === "Awaiting Report" && (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    Waiting for the device to report. Keep it powered on with the antenna facing the sky.
                  </p>
                )}
                {(confirmed || state === "Problem") && (
                  <div className={`space-y-2 rounded-xl border p-3 text-sm ${confirmed ? "border-success/40 bg-success/5" : "border-destructive/40 bg-destructive/5"}`}>
                    <p className="flex items-center gap-2 font-semibold">
                      {confirmed
                        ? <CircleCheck className="h-4 w-4 text-success" />
                        : <CircleX className="h-4 w-4 text-destructive" />}
                      {confirmed ? "Confirmed" : "Problem"}
                    </p>
                    <p>{confirmed ? "The device reported in with a GPS position." : verification.reasonOf(u)}</p>
                    <p>
                      <span className="text-muted-foreground">Next: </span>
                      {confirmed ? "Hand over the vehicle." : "Check ignition is on and the SIM has data, then retry."}
                    </p>
                    {!confirmed && commands.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs font-semibold">Troubleshooting commands</p>
                        <ul className="space-y-1 text-xs">
                          {commands.map(c => (
                            <li
                              key={c.name}
                              className="flex flex-wrap items-center gap-2"
                            >
                              <code className="rounded bg-muted px-1.5 py-0.5">{c.command}</code>
                              <span>{c.name}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {!confirmed && (
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        <ToneBadge variant="secondary">You can fix this on site</ToneBadge>
                      </div>
                    )}
                    {!confirmed && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          disabled={!started || start.isPending}
                          onClick={setUp}
                        >
                          <RotateCw className="mr-1 h-4 w-4" />
                          Retry
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
