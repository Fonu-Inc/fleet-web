import type { InstallerJobDetail } from "@truckmoov/api/auth";
import type { JobVerification } from "@/features/jobs/hooks/useJobVerification";
import type { SetupState } from "@/features/jobs/utils/deviceSetup";
import {
  CircleCheck,
  CircleDashed,
  CircleX,
  Cpu,
  LoaderCircle,
  RotateCw,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Progress } from "@/components/shadcn/progress";
import { useStartDeviceSetup } from "@/features/jobs/hooks/useStartDeviceSetup";
import { guideForDevice } from "@/features/jobs/utils/deviceGuide";
import { SETUP_STATE } from "@/features/jobs/utils/deviceSetup";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

type Unit = InstallerJobDetail["units"][number];
const STATE_ICON = {
  "Not Started": <CircleDashed className="h-4 w-4 text-muted-foreground" />,
  "Awaiting Report": <LoaderCircle className="h-4 w-4 animate-spin text-primary" />,
  "Confirmed": <CircleCheck className="h-4 w-4 text-success" />,
  "Problem": <TriangleAlert className="h-4 w-4 text-destructive" />,
};

/**
 * The design's Device Setup Progress (change log #29), above the Installation Units tabs: devices
 * confirmed out of total, a progress bar and each state's count, with Set Up All and Retry All
 * Failed for multi-device work.
 */
export function DeviceSetupSummary({
  job, verification,
}: {
  job: InstallerJobDetail; verification: JobVerification;
}) {
  const setup = useStartDeviceSetup(job.id);
  const started = job.status === "in_progress";
  const units = job.units;
  const stateOf = (u: Unit) => SETUP_STATE[verification.statusOf(u)];
  const count = (state: SetupState) => units.filter(u => stateOf(u) === state).length;
  const confirmed = count("Confirmed");
  const canSetUp = units.some(u => u.device && stateOf(u) === "Not Started");
  const canRetry = units.some(u => u.device && stateOf(u) === "Problem");

  return (
    <div
      className="space-y-3 rounded-2xl border p-4"
      data-testid="device-setup-summary"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">Device Setup Progress</p>
          <p className="text-sm text-muted-foreground">
            {`${confirmed} of ${units.length} device${units.length === 1 ? "" : "s"} set up and confirmed. Open a device's details to fit it and set it up.`}
          </p>
        </div>
        {units.length > 1 && (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={!started || !canSetUp || setup.isPending}
              onClick={setup.run}
            >
              <Cpu className="mr-1 h-4 w-4" />
              Set Up All
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!started || !canRetry || setup.isPending}
              onClick={setup.run}
            >
              <RotateCw className="mr-1 h-4 w-4" />
              Retry All Failed
            </Button>
          </div>
        )}
      </div>
      <Progress
        value={units.length ? (confirmed / units.length) * 100 : 0}
        className="h-2"
      />
      <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        {([
          [
            "Confirmed",
            confirmed,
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
    </div>
  );
}

/**
 * The design's Device Setup section of one device's details: its state and, depending on it,
 * Set Up Device, the wait message, or the result with Retry. A failed device lists its model's
 * saved commands for troubleshooting.
 *
 * ponytail: the design's "fitted" tick, IMEI link, pre-checks, Send It Myself and setup log have
 * no installer API yet; add them when it does.
 */
export function UnitSetupPanel({
  job, unit, verification,
}: {
  job: InstallerJobDetail; unit: Unit; verification: JobVerification;
}) {
  const setup = useStartDeviceSetup(job.id);
  const started = job.status === "in_progress";
  const state = SETUP_STATE[verification.statusOf(unit)];
  const plate = unit.vehicle?.registrationNumber ?? `Unit ${unit.index + 1}`;
  const confirmed = state === "Confirmed";
  const commands = guideForDevice(
    job.deviceGuides,
    unit.device,
  )?.commands ?? [];

  return (
    <section
      className="space-y-3"
      data-testid="device-setup"
    >
      <div>
        <p className="text-sm font-semibold">Device Setup</p>
        <p className="text-sm text-muted-foreground">
          {started
            ? "Fit this device, link it to its vehicle, then send each setup step from your own phone. We confirm it from the device's data."
            : "Setup opens once you start the installation on arrival."}
        </p>
      </div>
      <div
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
          {unit.vehicle ? `${unit.vehicle.make} ${unit.vehicle.model}` : "-"}
          {" · "}
          {unit.device ? `${unit.device.manufacturer} ${unit.device.model}` : "No device bound yet"}
          {" · Reserved IMEI "}
          {unit.device?.imei || "not recorded"}
        </p>
        {state === "Not Started" && (
          <Button
            className="w-full"
            disabled={!started || !unit.device || setup.isPending}
            onClick={setup.run}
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
            <p>{confirmed ? "The device reported in with a GPS position." : verification.reasonOf(unit)}</p>
            <p>
              <span className="text-muted-foreground">Next: </span>
              {confirmed ? "Hand over the vehicle." : "Check ignition is on and the TruckMoov MTN SIM has data, send the setup steps again from your phone, then retry."}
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
                  disabled={!started || setup.isPending}
                  onClick={setup.run}
                >
                  <RotateCw className="mr-1 h-4 w-4" />
                  Retry
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
