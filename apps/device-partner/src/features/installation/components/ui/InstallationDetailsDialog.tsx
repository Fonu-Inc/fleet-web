import type { ReactNode } from "react";
import type { Installation } from "@/shared/utils/partnerDemoSeed";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Progress } from "@/components/shadcn/progress";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { usePartnerStore } from "@/shared/stores/partnerStore";
import {
  attentionHelp, confirmedDevices, isWaitlistedJob, JOB_STATUS_LABEL, jobDeviceCount, jobScheduleLabel,
  waitlistJobStatus,
} from "@/shared/utils/installations";

function Item({
  label, value,
}: {
  label: string;
  value?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium">{value || "—"}</dd>
    </div>
  );
}

function Section({
  title, children, className = "text-base font-semibold",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className="space-y-3 border-b pb-4">
      <h3 className={className}>{title}</h3>
      {children}
    </section>
  );
}

/** Installation Details: customer, installer, devices, progress and evidence for one job. */
export function InstallationDetailsDialog({
  job, onOpenChange,
}: {
  job: Installation | null;
  onOpenChange: (open: boolean) => void;
}) {
  const installers = usePartnerStore(s => s.installers);
  const models = usePartnerStore(s => s.models);
  const stock = usePartnerStore(s => s.stock);
  const installations = usePartnerStore(s => s.installations);
  const c = job ? installations.find(j => j.id === job.id) ?? job : null;
  if (!c)
    return null;

  const model = models.find(m => m.id === c.modelId);
  const installer = installers.find(i => i.id === c.installerId);
  const started = [
    "In Progress",
    "Problem",
    "Done",
  ].includes(c.status);
  const waitStatus = isWaitlistedJob(c) ? waitlistJobStatus(
    c,
    installers,
  ) : null;
  const help = waitStatus === "Requires Attention" ? attentionHelp(c) : null;
  const total = jobDeviceCount(c);

  return (
    <Dialog
      open={!!job}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Installation Details</DialogTitle>
          <DialogDescription>
            {c.id}
            {" · "}
            {c.customer}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          <StatusBadge value={waitStatus ?? JOB_STATUS_LABEL[c.status]} />
        </div>
        {help && (
          <div
            role="alert"
            className="space-y-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning"
          >
            <p>
              {c.status === "Problem"
                ? help.problem
                : `No installer available in this location (${[
                  c.city,
                  c.state,
                ].filter(Boolean).join(", ")}).`}
              {" "}
              {help.solution}
            </p>
          </div>
        )}
        <Section title="Customer & Fleet">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item
              label="Customer / Organisation"
              value={c.customer}
            />
            <Item
              label="Tenant Type"
              value={c.tenantType || "Not recorded"}
            />
            <Item
              label="Site contact"
              value={[
                c.siteContact,
                c.sitePhone,
              ].filter(Boolean).join(" · ")}
            />
            <Item
              label="Device model"
              value={model ? `${model.manufacturer} ${model.model}` : undefined}
            />
            <Item
              label="Vehicles included"
              value={String(c.vehicles.length)}
            />
            <Item
              label="Devices included"
              value={String(total)}
            />
            <Item
              label="Installation Location"
              value={[
                c.address,
                c.city,
                c.state,
              ].filter(Boolean).join(", ")}
            />
            <Item
              label="Scheduled date"
              value={jobScheduleLabel(c)}
            />
          </dl>
        </Section>
        <Section title="Assigned Installer">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item
              label="Installer"
              value={installer?.name ?? "Awaiting assignment"}
            />
            <Item
              label="Phone"
              value={installer?.phone}
            />
            <Item
              label="Email"
              value={installer?.email}
            />
            <Item
              label="Location"
              value={installer
                ? [
                    installer.cities.join(", "),
                    installer.states.join(", "),
                  ].filter(Boolean).join(", ")
                : undefined}
            />
            <Item
              label="Capabilities"
              value={installer?.capabilities.join(", ")}
            />
          </dl>
        </Section>
        <Section title="Vehicles & Devices">
          {c.vehicles.length > 0 && <p className="text-sm">{c.vehicles.join(", ")}</p>}
          {c.imeis.length
            ? (
                <div className="overflow-x-auto rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>IMEI</TableHead>
                        <TableHead>Model</TableHead>
                        <TableHead>SIM Number</TableHead>
                        <TableHead>Setup Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {c.imeis.map((imei) => {
                        const device = stock.find(d => d.imei === imei);
                        return (
                          <TableRow key={imei}>
                            <TableCell className="font-mono text-xs">{imei}</TableCell>
                            <TableCell>{model?.model ?? "-"}</TableCell>
                            <TableCell>{device?.sim ?? "-"}</TableCell>
                            <TableCell>
                              {/* ponytail: the design reads per-device setup state from the installer's setup run. */}
                              <StatusBadge value={c.status === "Done" ? "Installed" : device?.status ?? "Reserved"} />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )
            : <p className="text-sm text-muted-foreground">Individual device identifiers have not been recorded yet. Devices are reserved when an installer accepts the job.</p>}
        </Section>
        <Section title="Progress & Checklist">
          {started
            ? (
                <>
                  <div className="flex items-center gap-3">
                    <Progress
                      value={c.progress}
                      className="flex-1"
                    />
                    <span className="text-sm tabular-nums">
                      {c.progress}
                      %
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {confirmedDevices(
                      c.progress,
                      total,
                    )}
                    {" of "}
                    {total}
                    {" devices confirmed"}
                  </p>
                  {c.logs.length > 0 && (
                    <ul className="space-y-2 text-sm">
                      {c.logs.map(log => (
                        <li
                          key={`${log.at}-${log.text}`}
                          className="flex items-start justify-between gap-3"
                        >
                          <span>{log.text}</span>
                          <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDayMonthYearTime(log.at)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )
            : (
                <p className="text-sm text-muted-foreground">
                  {installer
                    ? "The progress checklist has not been included yet. It will appear once the installation is in progress."
                    : "No installer has been assigned yet, so the progress checklist has not been included. It will appear once the installation is in progress."}
                </p>
              )}
        </Section>
        {c.problem && !help && (
          <Section
            title="Requires Attention"
            className="text-base font-semibold text-destructive"
          >
            <p className="text-sm">{c.problem}</p>
          </Section>
        )}
        <Section title="Completion Evidence">
          <p className="text-sm text-muted-foreground">No uploaded completion evidence is recorded.</p>
        </Section>
      </DialogContent>
    </Dialog>
  );
}
