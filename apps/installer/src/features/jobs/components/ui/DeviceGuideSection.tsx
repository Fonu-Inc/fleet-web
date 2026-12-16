import type {
  InstallerCommandSetup, InstallerDeviceGuide,
} from "@truckmoov/api/auth";
import { useSendInstallerDeviceCommand } from "@truckmoov/api/auth";
import {
  Check, ChevronDown, Loader2, Send, Timer, X,
} from "lucide-react";
import {
  useEffect, useState,
} from "react";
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
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { DeviceCheckPanel } from "@/features/jobs/components/ui/DeviceCheckPanel";
import {
  DEFAULT_SEQUENCE, describeStep, featureLabel, inputLabel, needsDetails,
} from "@/features/jobs/utils/deviceGuide";

type SavedCommand = InstallerDeviceGuide["commands"][number];
type SendState = { state: "sending" } | {
  state: "sent"; at: string; via: "gprs" | "installer_phone";
} | {
  state: "failed"; error: string;
};

const SEND_LABELS: Record<string, string> = {
  awaiting_reply: "Waiting for reply",
  replied: "Replied",
  no_reply: "No reply",
  opened_on_phone: "Opened in Messages",
  failed: "Failed",
  sent: "Sent",
};

function lagosTime(iso: string) {
  return new Date(iso).toLocaleTimeString(
    "en-NG",
    {
      hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos",
    },
  );
}

function SendStatus({ status }: { status?: SendState }) {
  if (!status)
    return <Send className="h-4 w-4 shrink-0 text-muted-foreground" />;
  if (status.state === "sending")
    return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />;
  if (status.state === "sent") {
    return (
      <span className="flex shrink-0 items-center gap-1 text-xs text-emerald-600">
        <Check className="h-3.5 w-3.5" />
        {status.via === "gprs" ? `Sent ${lagosTime(status.at)}` : "Opened in Messages"}
      </span>
    );
  }
  return (
    <span
      className="flex max-w-[50%] shrink-0 items-center gap-1 text-xs text-destructive"
      title={status.error}
    >
      <X className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{status.error}</span>
    </span>
  );
}

function WaitStep({
  label, seconds,
}: {
  label: string;
  seconds: number;
}) {
  const [
    left,
    setLeft,
  ] = useState<number | null>(null);
  useEffect(
    () => {
      if (left === null || left <= 0)
        return;
      const timer = setTimeout(
        setLeft,
        1000,
        left - 1,
      );
      return () => clearTimeout(timer);
    },
    [left],
  );
  return (
    <button
      type="button"
      onClick={() => setLeft(seconds)}
      className="flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left hover:bg-muted/40"
    >
      <span>{label}</span>
      <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
        <Timer className="h-3.5 w-3.5" />
        {left === null ? "Start timer" : left > 0 ? `${left}s` : "Done"}
      </span>
    </button>
  );
}

/**
 * The design's "Device Installation & Setup" section of a device's details (change log #28): the
 * model's specifications, fitting/wiring guide and setup sequence. Steps and commands send by SMS
 * when tapped.
 */
export function DeviceGuideSection({
  jobId, manufacturer, model, deviceType, guide, setup,
}: {
  jobId: string;
  manufacturer: string;
  model: string;
  deviceType: string | null;
  guide?: InstallerDeviceGuide;
  setup?: InstallerCommandSetup | null;
}) {
  const features = guide?.features ?? [];
  const sequence = guide?.setupSequence.length ? guide.setupSequence : null;
  const units = (setup?.units ?? []).filter(u => u.imei && `${u.manufacturer}|${u.model}`.toLowerCase() === `${manufacturer}|${model}`.toLowerCase());
  const [
    unitIndex,
    setUnitIndex,
  ] = useState<number | null>(null);
  const unit = units.find(u => u.index === unitIndex) ?? units[0] ?? null;
  const sendable = !!setup?.canSend && !!unit;
  const [
    results,
    setResults,
  ] = useState<Record<string, SendState>>({});
  const [
    asking,
    setAsking,
  ] = useState<SavedCommand | null>(null);
  const [
    values,
    setValues,
  ] = useState<Record<string, string>>({});
  const [
    simNumber,
    setSimNumber,
  ] = useState("");
  const sendCommand = useSendInstallerDeviceCommand();

  const keyOf = (command: SavedCommand) => `${unit?.index}|${command.command}`;

  function send(command: SavedCommand, typed: Record<string, string> = {}, sim?: string) {
    if (!unit)
      return;
    const key = keyOf(command);
    setResults(r => ({
      ...r, [key]: { state: "sending" },
    }));
    sendCommand.mutate(
      {
        jobId, unit: unit.index, command: command.command, values: typed, simNumber: sim || undefined,
      },
      {
        onSuccess: (res) => {
          setResults(r => ({
            ...r, [key]: {
              state: "sent", at: new Date().toISOString(), via: res.data.sentVia,
            },
          }));
          setAsking(null);
          if (res.data.smsLink)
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

  function tap(command: SavedCommand) {
    if (!sendable || results[keyOf(command)]?.state === "sending")
      return;
    if (needsDetails(
      command,
      unit?.simNumber ?? null,
    )) {
      setValues({});
      setSimNumber("");
      setAsking(command);
      return;
    }
    send(command);
  }

  function commandRow(command: SavedCommand, label: string) {
    return (
      <button
        type="button"
        disabled={!sendable}
        onClick={() => tap(command)}
        className="flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left enabled:hover:bg-muted/40 disabled:cursor-default"
      >
        <span className="min-w-0">
          {label}
          <code className="ml-2 break-all rounded bg-muted px-1.5 py-0.5 text-xs">{command.command}</code>
        </span>
        {sendable && <SendStatus status={results[keyOf(command)]} />}
      </button>
    );
  }

  const hint = sendable
    ? "Tap a step or command to send it. Before the device is online, your Messages app opens with the SMS ready to send. Once it is online, the platform sends it and shows the reply."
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">Setup Sequence</p>
            {units.length > 1 && (
              <Select
                value={String(unit?.index ?? "")}
                onValueChange={v => setUnitIndex(Number(v))}
              >
                <SelectTrigger className="h-8 w-auto min-w-48">
                  <SelectValue placeholder="Choose a unit" />
                </SelectTrigger>
                <SelectContent>
                  {units.map(u => (
                    <SelectItem
                      key={u.index}
                      value={String(u.index)}
                    >
                      {`Unit ${u.index} · IMEI ${u.imei}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          {hint && <p className="text-muted-foreground">{hint}</p>}
          <ol className="space-y-2">
            {(sequence ?? DEFAULT_SEQUENCE).map((step, i) => {
              const {
                text, command, saved, waitSeconds,
              } = describeStep(
                step,
                guide?.commands ?? [],
              );
              const label = `${i + 1}. ${text}`;
              return (
                <li
                  // eslint-disable-next-line react/no-array-index-key -- steps may repeat
                  key={i}
                >
                  {saved
                    ? commandRow(
                        saved,
                        label,
                      )
                    : waitSeconds && sequence
                      ? (
                          <WaitStep
                            label={label}
                            seconds={waitSeconds}
                          />
                        )
                      : (
                          <div className={sequence ? "rounded-xl border p-3" : "rounded-xl border border-dashed bg-muted/30 p-3"}>
                            {label}
                            {command && <code className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs">{command}</code>}
                          </div>
                        )}
                </li>
              );
            })}
          </ol>
        </div>
        {!!guide?.commands.length && (
          <div className="space-y-2">
            <p className="font-semibold">Commands</p>
            <ul className="space-y-1.5">
              {guide.commands.map(c => (
                <li key={`${c.name}|${c.command}`}>
                  {commandRow(
                    c,
                    c.description ? `${c.name} · ${c.description}` : c.name,
                  )}
                </li>
              ))}
            </ul>
          </div>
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
                  <span className={s.status === "failed" || s.status === "no_reply" ? "text-destructive" : "text-emerald-600"}>
                    {SEND_LABELS[s.status] ?? s.status}
                    {s.status === "failed" && s.error ? `: ${s.error}` : ""}
                  </span>
                  {s.reply && (s.replyHidden
                    ? <span className="text-muted-foreground">{s.reply}</span>
                    : <code className="block w-full break-all rounded bg-muted px-1.5 py-1">{s.reply}</code>)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <Dialog
        open={!!asking}
        onOpenChange={open => !open && setAsking(null)}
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
            {(asking?.inputs ?? []).map(name => (
              <div
                key={name}
                className="space-y-1.5"
              >
                <Label htmlFor={`device-input-${name}`}>{inputLabel(name)}</Label>
                <Input
                  id={`device-input-${name}`}
                  value={values[name] ?? ""}
                  onChange={event => setValues(v => ({
                    ...v, [name]: event.target.value,
                  }))}
                  maxLength={64}
                  required
                />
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
              {askingFailed?.state === "sending" ? "Sending…" : "Send"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
