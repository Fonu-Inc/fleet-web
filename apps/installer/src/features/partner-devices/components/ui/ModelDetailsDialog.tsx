import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { DeviceModel } from "@/shared/utils/partnerDemoSeed";
import { useQuery } from "@tanstack/react-query";
import {
  COMMAND_PURPOSE_LABELS, missingCommandPurposes, partnerModelQueryOptions,
} from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import {
  Bluetooth,
  Fuel,
  Gauge,
  Hand,
  IdCard,
  Lock,
  Network,
  SquarePen,
  Tag,
  Terminal,
  Thermometer,
  Timer,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import {
  BUILT_IN_VARIABLES, withSampleValues,
} from "@/features/partner-devices/utils/deviceModels";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";

const FEATURE_ICONS: Record<string, LucideIcon> = {
  "OBD": Gauge,
  "Fuel Monitoring": Fuel,
  "SOS": TriangleAlert,
  "Driver ID": IdCard,
  "Immobiliser": Lock,
  "CAN Bus": Network,
  "Temperature Sensor": Thermometer,
  "Bluetooth": Bluetooth,
};

function FeatureChip({ name }: { name: string }) {
  const Icon = FEATURE_ICONS[name] ?? Tag;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      {name}
    </span>
  );
}

function Detail({
  k, v,
}: {
  k: string;
  v: ReactNode;
}) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{k}</p>
      <div className="font-medium break-words">{v || "-"}</div>
    </div>
  );
}

function Section({
  title, children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-xl border p-4 text-sm">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

const muted = (text: string) => <p className="text-muted-foreground">{text}</p>;

function editLabel(model: DeviceModel) {
  if (model.status === "Rejected")
    return "Edit & Resubmit";
  return model.status === "Waiting for Approval" ? "View Submission" : "Edit Model";
}

/** A device model as registered: details, media, commands and setup sequence. */
export function ModelDetailsDialog({
  model, onOpenChange, onEdit,
}: {
  model: DeviceModel | null;
  onOpenChange: (open: boolean) => void;
  onEdit?: (model: DeviceModel) => void;
}) {
  const variables = model?.variables ?? [];
  const detail = useQuery(partnerModelQueryOptions(model?.id ?? ""));
  const photos = detail.data?.photoUrls ?? [];
  const missing = model ? model.missingRequiredPurposes ?? missingCommandPurposes(model.commands) : [];

  return (
    <Dialog
      open={!!model}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto">
        {model && (
          <>
            <DialogHeader>
              <DialogTitle>
                {model.manufacturer}
                {" "}
                {model.model}
              </DialogTitle>
              <DialogDescription>Device model details, as submitted at registration.</DialogDescription>
            </DialogHeader>
            <Section title="Basic Information">
              <div className="grid gap-4 sm:grid-cols-2">
                <Detail
                  k="Brand Name"
                  v={model.brand}
                />
                <Detail
                  k="Manufacturer"
                  v={model.manufacturer}
                />
                <Detail
                  k="Model Name"
                  v={model.model}
                />
                <Detail
                  k="Device Type"
                  v={model.deviceType}
                />
                <Detail
                  k="Version"
                  v={`v${model.version}`}
                />
                <Detail
                  k="Date Added"
                  v={formatDayMonthYearTime(model.addedAt)}
                />
                <Detail
                  k="Approval Status"
                  v={<StatusBadge value={model.status} />}
                />
                {model.pendingRevision && (
                  <Detail
                    k="Pending Update"
                    v={`v${model.pendingRevision.version} awaiting approval`}
                  />
                )}
                {model.revisionRejectionReason && (
                  <div className="sm:col-span-2">
                    <Detail
                      k="Last Update Rejected"
                      v={model.revisionRejectionReason}
                    />
                  </div>
                )}
                {model.status === "Rejected" && model.rejectionReason && (
                  <div className="sm:col-span-2">
                    <Detail
                      k="Rejection Reason"
                      v={model.rejectionReason}
                    />
                  </div>
                )}
                {!!missing.length && (
                  <div className="sm:col-span-2">
                    <Detail
                      k="Missing Required Commands"
                      v={`Add commands for: ${missing.map(p => COMMAND_PURPOSE_LABELS[p]).join(", ")}`}
                    />
                  </div>
                )}
              </div>
            </Section>
            <Section title="Features">
              {model.features.length
                ? (
                    <div className="flex flex-wrap gap-1.5">
                      {model.features.map(f => (
                        <FeatureChip
                          key={f}
                          name={f}
                        />
                      ))}
                    </div>
                  )
                : muted("Basic tracking only. No extra features were selected.")}
            </Section>
            <Section title="Device Media">
              {detail.isLoading
                ? muted("Loading device photos…")
                : photos.length
                  ? (
                      <div className="flex flex-wrap gap-3">
                        {photos.map((src, i) => (
                          <img
                            key={src}
                            src={src}
                            alt={`${model.model} photo ${i + 1}`}
                            className="h-28 w-28 rounded-xl border object-cover"
                          />
                        ))}
                      </div>
                    )
                  : muted(detail.isError ? "Device photos could not be loaded." : "No device photos were uploaded.")}
            </Section>
            <Section title="Installation Information">
              <div className="grid gap-4">
                <Detail
                  k="Wiring Notes"
                  v={model.wiringNotes && <span className="whitespace-pre-wrap">{model.wiringNotes}</span>}
                />
                <Detail
                  k="Installation Guide"
                  v={model.installGuide && <span className="whitespace-pre-wrap">{model.installGuide}</span>}
                />
              </div>
            </Section>
            <Section title="Security">
              {/* The API never returns the password, so it stays masked and the design's Show / Hide button is left out. */}
              {model.smsPasswordSet
                ? (
                    <div className="flex items-end gap-2">
                      <Detail
                        k="SMS Password"
                        v={<span className="font-mono">••••••</span>}
                      />
                    </div>
                  )
                : muted("This model does not need an SMS password.")}
            </Section>
            <Section title={`Command Library (${model.commands.length})`}>
              {model.commands.length
                ? (
                    <ul className="space-y-2">
                      {model.commands.map(c => (
                        <li
                          key={c.id}
                          className="space-y-1 rounded-lg bg-muted/50 p-3"
                        >
                          <p className="font-medium">
                            {c.label || "Untitled command"}
                            <span className="ml-2 text-xs font-normal text-muted-foreground">{COMMAND_PURPOSE_LABELS[c.purpose] ?? c.purpose}</span>
                          </p>
                          {c.description && <p className="text-xs text-muted-foreground">{c.description}</p>}
                          <p className="break-all font-mono text-xs">{c.text}</p>
                          <p className="break-all text-xs text-muted-foreground">
                            Example:
                            {" "}
                            <span className="font-mono">
                              {withSampleValues(
                                c.text,
                                variables,
                              )}
                            </span>
                          </p>
                        </li>
                      ))}
                    </ul>
                  )
                : muted("No commands were registered.")}
              <div>
                <p className="mb-1.5 text-xs text-muted-foreground">Variables</p>
                <div className="flex flex-wrap gap-1.5">
                  {BUILT_IN_VARIABLES.map(v => (
                    <span
                      key={v}
                      className="rounded-full bg-muted px-2 py-0.5 font-mono text-xs"
                    >
                      {v}
                    </span>
                  ))}
                  {variables.map(v => (
                    <span
                      key={v.name}
                      className="rounded-full bg-muted px-2 py-0.5 font-mono text-xs"
                    >
                      {v.name}
                      {" = "}
                      {v.value}
                    </span>
                  ))}
                </div>
              </div>
            </Section>
            <Section title={`Setup Sequence (${model.sequence.length + 2} steps)`}>
              <ol className="space-y-2">
                <li className="flex items-center gap-3 rounded-lg border border-dashed p-3">
                  <span className="w-5 text-center text-xs font-semibold text-muted-foreground">1</span>
                  Start: device linked to vehicle
                </li>
                {model.sequence.map((s, i) => {
                  const command = s.kind === "command" ? model.commands.find(c => c.id === s.commandId) : undefined;
                  const Icon = s.kind === "command" ? Terminal : s.kind === "wait" ? Timer : Hand;
                  return (
                    <li
                      key={s.id}
                      className="flex items-start gap-3 rounded-lg bg-muted/50 p-3"
                    >
                      <span className="w-5 text-center text-xs font-semibold text-muted-foreground">{i + 2}</span>
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0">
                        {s.kind === "command" && (
                          <>
                            <p className="font-medium">
                              Send command:
                              {" "}
                              {command?.label ?? "Missing command"}
                            </p>
                            {command && <p className="break-all font-mono text-xs text-muted-foreground">{command.text}</p>}
                          </>
                        )}
                        {s.kind === "wait" && (
                          <p className="font-medium">
                            Wait
                            {" "}
                            {s.seconds}
                            {" "}
                            seconds
                          </p>
                        )}
                        {s.kind === "action" && (
                          <>
                            <p className="font-medium">Installer action</p>
                            <p className="text-muted-foreground">{s.instruction || "No instruction given."}</p>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
                <li className="flex items-center gap-3 rounded-lg border border-dashed p-3">
                  <span className="w-5 text-center text-xs font-semibold text-muted-foreground">{model.sequence.length + 2}</span>
                  End: wait for device report, then confirmed
                </li>
              </ol>
            </Section>
            <DialogFooter>
              {onEdit && model.status !== "Blocked" && (
                <Button
                  variant="outline"
                  onClick={() => onEdit(model)}
                >
                  <SquarePen className="mr-1 h-4 w-4" />
                  {editLabel(model)}
                </Button>
              )}
              <Button onClick={() => onOpenChange(false)}>Close</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
