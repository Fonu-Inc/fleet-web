import type {
  InstallerCommandSetup, InstallerDeviceGuide, InstallerSetupStep,
} from "@truckmoov/api/auth";
import { useSendInstallerDeviceCommand } from "@truckmoov/api/auth";
import {
  Check, ChevronDown, Loader2, MessageSquare, TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/shadcn/collapsible";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { DeviceCheckPanel } from "@/features/jobs/components/ui/DeviceCheckPanel";
import { DeviceLivePanel } from "@/features/jobs/components/ui/DeviceLivePanel";
import {
  featureLabel, inputHint, inputLabel, needsDetails, stepSent, stepSetsText, typedInputs,
} from "@/features/jobs/utils/deviceGuide";

type SetupStep = Pick<InstallerSetupStep, "name" | "command" | "inputs" | "values" | "blocked"> & { purpose?: string };
type SendState = { state: "sending" } | { state: "opened" } | {
  state: "failed"; error: string;
};

const SEND_LABELS: Record<string, string> = {
  opened_on_phone: "Opened in Messages",
  failed: "Failed",
  sent: "Sent",
  awaiting_reply: "Sent",
  replied: "Sent",
  no_reply: "Sent",
};

function lagosTime(iso: string) {
  return new Date(iso).toLocaleTimeString(
    "en-NG",
    {
      hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos",
    },
  );
}

/**
 * The design's "Device Installation & Setup" section of one unit's details (change log #28): the
 * model's specifications and fitting guide, the setup steps the installer sends from their own
 * phone, and what the platform sees from the device.
 */
export function DeviceGuideSection({
  jobId, unitIndex, manufacturer, model, deviceType, guide, setup, live,
}: {
  jobId: string;
  unitIndex: number;
  manufacturer: string;
  model: string;
  deviceType: string | null;
  guide?: InstallerDeviceGuide;
  setup?: InstallerCommandSetup | null;
  /** The installation is under way: poll the device's data. */
  live: boolean;
}) {
  const features = guide?.features ?? [];
  const found = setup?.units.find(u => u.index === unitIndex);
  const unit = found?.imei ? found : null;
  const sendable = !!setup?.canSend && !!unit;
  const steps: SetupStep[] = found?.steps ?? guide?.steps ?? [];
  const stepNames = new Set(steps.map(s => s.name));
  const others: SetupStep[] = (guide?.commands ?? [])
    .filter(c => !stepNames.has(c.name))
    .map(c => ({
      name: c.name, command: c.command, inputs: c.inputs ?? [],
    }));
  const [
    results,
    setResults,
  ] = useState<Record<string, SendState>>({});
  const [
    asking,
    setAsking,
  ] = useState<SetupStep | null>(null);
  const [
    values,
    setValues,
  ] = useState<Record<string, string>>({});
  const [
    simNumber,
    setSimNumber,
  ] = useState("");
  const sendCommand = useSendInstallerDeviceCommand();

  const keyOf = (step: SetupStep) => `${unitIndex}|${step.name}|${step.command}`;

  function send(step: SetupStep, typed: Record<string, string> = {}, sim?: string) {
    if (!unit)
      return;
    const key = keyOf(step);
    setResults(r => ({
      ...r, [key]: { state: "sending" },
    }));
    sendCommand.mutate(
      {
        jobId, unit: unit.index, command: step.command, values: typed, simNumber: sim || undefined,
      },
      {
        onSuccess: (res) => {
          setResults(r => ({
            ...r, [key]: { state: "opened" },
          }));
          setAsking(null);
          window.location.href = res.data.smsLink;
        },
        onError: (error) => {
          setResults(r => ({
            ...r, [key]: {
              state: "failed", error: error.message,
            },
          }));
        },
      },
    );
  }

  function open(step: SetupStep) {
    if (!sendable || step.blocked || results[keyOf(step)]?.state === "sending")
      return;
    if (needsDetails(
      step,
      unit?.simNumber ?? null,
    )) {
      setValues({});
      setSimNumber("");
      setAsking(step);
      return;
    }
    send(step);
  }

  function stepRow(step: SetupStep, label: string, done: boolean) {
    const state = results[keyOf(step)];
    return (
      <div className="space-y-2 rounded-xl border p-3">
        <div className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2">
            {done
              ? <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              : <span className="h-4 w-4 shrink-0 rounded-full border" />}
            <span className="min-w-0">
              {label}
              <code className="ml-2 break-all rounded bg-muted px-1.5 py-0.5 text-xs">{step.command}</code>
              {!!step.values?.length && <span className="block text-xs text-muted-foreground">{stepSetsText(step.values)}</span>}
              {state?.state === "failed" && <span className="block text-xs text-destructive">{state.error}</span>}
            </span>
          </span>
          {sendable && (
            <Button
              size="sm"
              variant={done ? "outline" : "default"}
              className="shrink-0"
              disabled={!!step.blocked || state?.state === "sending"}
              onClick={() => open(step)}
            >
              {state?.state === "sending"
                ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                : <MessageSquare className="mr-1 h-3.5 w-3.5" />}
              Open in Messages
            </Button>
          )}
        </div>
        {step.blocked && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-2 text-xs"
          >
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
            {step.blocked}
          </p>
        )}
      </div>
    );
  }

  const isDone = (step: SetupStep) => results[keyOf(step)]?.state === "opened" || stepSent(
    step,
    unit?.sends ?? [],
  );
  const nextStep = steps.findIndex(s => !isDone(s));
  const hint = sendable
    ? "Send each step from your own phone, in order. Open in Messages fills in the device's SIM number and the command; tap send in your Messages app, then come back for the next step."
    : setup && !setup.canSend
      ? setup.reason
      : setup
        ? "Bind the device to its unit to send these commands."
        : null;
  const askingFailed = asking ? results[keyOf(asking)] : undefined;

  return (
    <section
      className="space-y-3"
      data-testid="device-installation-setup"
    >
      <div>
        <p className="text-sm font-semibold">Device Installation & Setup</p>
        <p className="text-sm text-muted-foreground">
          {guide?.source === "catalog"
            ? `${manufacturer} ${model}: the platform's record for fitting and setting up this model.`
            : `${manufacturer} ${model}: what the device partner recorded for fitting and setting up this model.`}
        </p>
      </div>
      <div className="space-y-5 text-sm">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            [
              "Brand",
              guide?.brand || "-",
            ],
            [
              "Manufacturer and Model",
              `${manufacturer} ${model}`,
            ],
            [
              "Device Type",
              guide?.deviceType || deviceType || "-",
            ],
          ].map(([
            label,
            value,
          ]) => (
            <div
              key={label}
              className="rounded-xl border p-3"
            >
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
              <p className="mt-0.5 font-medium">{value}</p>
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <p className="font-semibold">Features</p>
          <div className="flex flex-wrap gap-1.5">
            {features.length
              ? features.map(f => (
                  <span
                    key={f}
                    className="rounded-full border bg-muted/40 px-2.5 py-0.5 text-xs font-medium"
                  >
                    {featureLabel(f)}
                  </span>
                ))
              : <span className="text-muted-foreground">Basic tracking</span>}
          </div>
        </div>
        {!!guide?.photoUrls.length && (
          <div className="flex flex-wrap gap-2">
            {guide.photoUrls.map((url, i) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noreferrer"
              >
                <img
                  src={url}
                  alt={`${manufacturer} ${model} photo ${i + 1}`}
                  className="h-20 w-20 rounded-lg border object-cover"
                />
              </a>
            ))}
          </div>
        )}
        <Collapsible defaultOpen>
          <CollapsibleTrigger className="flex w-full items-center justify-between text-left font-semibold">
            Installation Guide and Wiring Notes
            <ChevronDown className="h-4 w-4 shrink-0" />
          </CollapsibleTrigger>
          <CollapsibleContent className="grid gap-3 pt-3 sm:grid-cols-2">
            <div className="rounded-xl border p-3">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Installation Guide</p>
              <p className="mt-1 whitespace-pre-line">{guide?.installGuide || "No guide provided."}</p>
            </div>
            <div className="rounded-xl border p-3">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Wiring Notes</p>
              <p className="mt-1 whitespace-pre-line">{guide?.wiringNotes || "No wiring notes provided."}</p>
            </div>
          </CollapsibleContent>
        </Collapsible>
        <div className="space-y-2">
          <p className="font-semibold">Setup steps</p>
          {hint && <p className="text-muted-foreground">{hint}</p>}
          {steps.length
            ? (
                <ol
                  className="space-y-2"
                  data-testid="setup-steps"
                >
                  {steps.map((step, i) => (
                    <li
                      key={`${step.purpose}|${step.name}`}
                      aria-current={i === nextStep ? "step" : undefined}
                    >
                      {stepRow(
                        step,
                        `${i + 1}. ${step.name}`,
                        isDone(step),
                      )}
                    </li>
                  ))}
                </ol>
              )
            : <p className="rounded-xl border border-dashed bg-muted/30 p-3 text-muted-foreground">No setup steps are saved for this model.</p>}
          {nextStep === -1 && !!steps.length && (
            <p className="text-emerald-700">Every step has been opened in Messages. Watch below for the device to report.</p>
          )}
        </div>
        {!!others.length && (
          <div className="space-y-2">
            <p className="font-semibold">Other commands</p>
            <ul className="space-y-1.5">
              {others.map(c => (
                <li key={`${c.name}|${c.command}`}>
                  {stepRow(
                    c,
                    c.name,
                    false,
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {unit && live && (
          <DeviceLivePanel
            jobId={jobId}
            unit={unit.index}
            active={live}
          />
        )}
        {unit && (
          <DeviceCheckPanel
            jobId={jobId}
            unit={unit.index}
            check={unit.check}
            canRun={!!setup?.canSend}
          />
        )}
        {!!unit?.sends.length && (
          <div className="space-y-2">
            <p className="font-semibold">Sent to this device</p>
            <ul className="space-y-1 text-xs">
              {unit.sends.slice(
                0,
                8,
              ).map(s => (
                <li
                  key={s.id}
                  className="flex flex-wrap items-center gap-2"
                >
                  <span className="text-muted-foreground">{lagosTime(s.sentAt)}</span>
                  <span className="break-all font-medium">{s.command}</span>
                  <span className={s.status === "failed" ? "text-destructive" : "text-emerald-600"}>
                    {SEND_LABELS[s.status] ?? s.status}
                    {s.status === "failed" && s.error ? `: ${s.error}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <Dialog
        open={!!asking}
        onOpenChange={o => !o && setAsking(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{asking?.name ?? "Send command"}</DialogTitle>
            <DialogDescription>
              {asking && <code className="break-all rounded bg-muted px-1.5 py-0.5 text-xs">{asking.command}</code>}
            </DialogDescription>
          </DialogHeader>
          <form
            id="device-command-form"
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (asking) {
                send(
                  asking,
                  values,
                  simNumber.trim(),
                );
              }
            }}
          >
            {!unit?.simNumber && (
              <div className="space-y-1.5">
                <Label htmlFor="device-sim">Device SIM number</Label>
                <Input
                  id="device-sim"
                  inputMode="tel"
                  placeholder="0803 123 4567"
                  value={simNumber}
                  onChange={event => setSimNumber(event.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">The number of the SIM inside the device. It is saved for the next commands.</p>
              </div>
            )}
            {typedInputs(asking?.inputs).map(name => (
              <div
                key={name}
                className="space-y-1.5"
              >
                <Label htmlFor={`device-input-${name}`}>{inputLabel(name)}</Label>
                <Input
                  id={`device-input-${name}`}
                  placeholder={inputHint(name)}
                  aria-describedby={`device-input-${name}-hint`}
                  value={values[name] ?? ""}
                  onChange={event => setValues(v => ({
                    ...v, [name]: event.target.value,
                  }))}
                  maxLength={64}
                  required
                />
                <p
                  id={`device-input-${name}-hint`}
                  className="text-xs text-muted-foreground"
                >
                  {inputHint(name)}
                </p>
              </div>
            ))}
            {askingFailed?.state === "failed" && <p className="text-sm text-destructive">{askingFailed.error}</p>}
          </form>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAsking(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="device-command-form"
              disabled={askingFailed?.state === "sending"}
            >
              <MessageSquare className="mr-1 h-4 w-4" />
              Open in Messages
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
