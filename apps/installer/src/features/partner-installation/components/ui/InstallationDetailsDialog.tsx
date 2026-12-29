import type { ReactNode } from "react";
import type { Installation } from "@/shared/utils/partnerDemoSeed";
import type { InstallationHistoryEntry } from "@truckmoov/api/auth";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import {
  useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  DEVICE_PARTNER_QUERY_KEY, partnerInstallationQueryOptions, useAssignPartnerInstallation,
} from "@truckmoov/api/auth/device-partner";
import { jobHistoryWords } from "@truckmoov/app-core/installations/jobHistory";
import { formatAddress } from "@truckmoov/app-core/address/formatAddress";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Progress } from "@/components/shadcn/progress";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { usePartnerStore } from "@/shared/stores/partnerStore";
import {
  attentionHelp, JOB_STATUS_LABEL, jobScheduleLabel, waitlistJobStatus,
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

/** What happened on the job, newest first, as the server recorded it. */
export function JobHistory({ history }: { history: InstallationHistoryEntry[] | undefined }) {
  if (!history)
    return <p className="text-sm text-muted-foreground">Loading what has happened…</p>;
  if (!history.length)
    return <p className="text-sm text-muted-foreground">Nothing has been recorded on this installation yet.</p>;
  return (
    <ol className="space-y-3 text-sm">
      {history.map((entry) => {
        const words = jobHistoryWords(entry);
        return (
          <li
            key={entry.id}
            className="flex items-start justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="font-medium">{words.title}</p>
              {words.detail && <p className="break-words text-muted-foreground">{words.detail}</p>}
            </div>
            <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDayMonthYearTime(entry.at)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** The installer row: who is on the job. The system assigns installers; the partner chooses one only once it has run out of people to ask. */
function InstallerRow({
  job, name, canPick,
}: {
  job: Installation;
  name: string;
  canPick: boolean;
}) {
  const installers = usePartnerStore(s => s.installers).filter(i => i.status === "Active" && i.kycCompleted);
  const assign = useAssignPartnerInstallation();
  const queryClient = useQueryClient();
  const current = job.installerId ?? "";
  const [
    editing,
    setEditing,
  ] = useState(false);
  const [
    picked,
    setPicked,
  ] = useState(current);
  if (!editing) {
    return (
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">Installer</dt>
        <dd className="mt-1 flex flex-wrap items-center gap-2 text-sm font-medium">
          <span className="break-words">{name}</span>
          {canPick && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => {
                setPicked(current);
                setEditing(true);
              }}
            >
              Choose an installer
            </Button>
          )}
        </dd>
      </div>
    );
  }

  const save = () => assign.mutate(
    {
      id: job.id, installerId: picked,
    },
    {
      onSuccess: (res) => {
        toast.success(`${res.jobNumber} assigned to ${res.installer.fullName}`);
        setEditing(false);
      },
      onError: (raw) => {
        const error = raw as unknown as ServerErrorResponse;
        if (error.code === "HAND_PICK_NOT_ALLOWED") {
          toast.error("The system has found an installer for this job in the meantime, so you can't choose one now.");
          setEditing(false);
          void queryClient.invalidateQueries({ queryKey: DEVICE_PARTNER_QUERY_KEY.partner });
          return;
        }
        toast.error(error.message);
      },
    },
  );

  return (
    <div className="min-w-0 sm:col-span-2">
      <dt className="text-xs text-muted-foreground">Installer</dt>
      <dd className="mt-1 flex flex-wrap items-center gap-2">
        <Select
          value={picked}
          onValueChange={setPicked}
        >
          <SelectTrigger className="h-8 w-full sm:w-72">
            <SelectValue placeholder={installers.length ? "Pick a verified installer" : "No verified installer yet"} />
          </SelectTrigger>
          <SelectContent>
            {installers.map(i => (
              <SelectItem
                key={i.id}
                value={i.id}
              >
                {i.name}
                {i.states.length ? ` · ${i.states.join(", ")}` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="sm"
          variant="outline"
          className="h-8"
          disabled={!picked || picked === current || assign.isPending}
          loading={assign.isPending}
          onClick={save}
        >
          Save
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-8"
          disabled={assign.isPending}
          onClick={() => setEditing(false)}
        >
          Cancel
        </Button>
      </dd>
    </div>
  );
}

/** Installation Details: the job as the server records it, its installer, devices, checklist and evidence. */
export function InstallationDetailsDialog({
  job, onOpenChange,
}: {
  job: Installation | null;
  onOpenChange: (open: boolean) => void;
}) {
  const installers = usePartnerStore(s => s.installers);
  const models = usePartnerStore(s => s.models);
  const detail = useQuery(partnerInstallationQueryOptions(job?.id ?? "")).data;
  if (!job)
    return null;

  const model = models.find(m => m.id === job.modelId);
  const installer = installers.find(i => i.id === job.installerId);
  const waitStatus = job.status === "Unassigned" ? waitlistJobStatus(job) : null;
  const needsHelp = waitStatus === "Requires Attention" || job.status === "Overdue" || job.status === "Issue Reported";
  const help = needsHelp ? attentionHelp(job) : null;
  const units = detail?.units ?? [];
  const devices = units.filter(u => u.device);
  const verified = devices.filter(u => u.device?.verificationStatus === "verified").length;
  const checklist = detail?.checklist;
  const progress = checklist?.total ? Math.round(checklist.completed / checklist.total * 100) : 0;
  const location = formatAddress(
    detail?.customer.address,
    job.city,
    job.state,
  );

  return (
    <Dialog
      open={!!job}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Installation Details</DialogTitle>
          <DialogDescription>
            {job.jobNumber}
            {" · "}
            {job.customer}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          <StatusBadge value={waitStatus ?? JOB_STATUS_LABEL[job.status]} />
        </div>
        {help && (
          <div
            role="alert"
            className="space-y-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning"
          >
            <p>
              {help.problem}
              {" "}
              {help.solution}
            </p>
          </div>
        )}
        <Section title="Customer & Fleet">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item
              label="Customer"
              value={(
                <>
                  {job.customer || detail?.customer.customerName}
                  {(job.customerEmail ?? detail?.customer.email) && (
                    <span className="block text-xs font-normal text-muted-foreground">{job.customerEmail ?? detail?.customer.email}</span>
                  )}
                </>
              )}
            />
            <Item
              label="Tenant Type"
              value={job.tenantType}
            />
            <Item
              label="Site contact"
              value={[
                job.siteContact,
                job.sitePhone,
              ].filter(Boolean).join(" · ")}
            />
            <Item
              label="Device model"
              value={model ? `${model.manufacturer} ${model.model}` : undefined}
            />
            <Item
              label="Vehicles included"
              value={String(job.vehicleCount)}
            />
            <Item
              label="Devices included"
              value={String(job.deviceCount)}
            />
            <Item
              label="Installation Location"
              value={location}
            />
            <Item
              label="Scheduled date"
              value={jobScheduleLabel(job)}
            />
          </dl>
        </Section>
        <Section title="Assigned Installer">
          <dl className="grid gap-3 sm:grid-cols-2">
            <InstallerRow
              key={`${job.id}-${job.installerId ?? ""}`}
              job={job}
              canPick={detail?.canPickInstaller ?? job.canPickInstaller ?? false}
              name={[
                detail?.installer?.fullName ?? job.installerName ?? "Awaiting assignment",
                installer?.states.join(", "),
              ].filter(Boolean).join(" · ")}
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
          {units.length
            ? (
                <div className="overflow-x-auto rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Vehicle</TableHead>
                        <TableHead>IMEI</TableHead>
                        <TableHead>Model</TableHead>
                        <TableHead>Setup Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {units.map(u => (
                        <TableRow key={u.index}>
                          <TableCell>{u.vehicle?.registrationNumber ?? "—"}</TableCell>
                          <TableCell className="font-mono text-xs">{u.device?.imei ?? "—"}</TableCell>
                          <TableCell>{u.device ? `${u.device.manufacturer} ${u.device.model}` : "—"}</TableCell>
                          <TableCell>
                            {u.device ? <StatusBadge value={u.device.statusLabel} /> : "Not yet reserved"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )
            : <p className="text-sm text-muted-foreground">{detail ? "No vehicles or devices are recorded on this installation." : "Loading vehicles and devices…"}</p>}
        </Section>
        <Section title="Progress & Checklist">
          {checklist?.total
            ? (
                <>
                  <div className="flex items-center gap-3">
                    <Progress
                      value={progress}
                      className="flex-1"
                    />
                    <span className="text-sm tabular-nums">
                      {progress}
                      %
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {`${checklist.completed} of ${checklist.total} checklist items done · ${verified} of ${devices.length} devices verified`}
                  </p>
                  <ul className="space-y-2 text-sm">
                    {checklist.groups.flatMap(g => g.items).filter(i => i.checked).map(i => (
                      <li
                        key={i.key}
                        className="flex items-start justify-between gap-3"
                      >
                        <span>{i.label}</span>
                        <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDayMonthYearTime(i.checkedAt)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )
            : <p className="text-sm text-muted-foreground">{detail ? "No checklist is recorded for this installation yet." : "Loading the checklist…"}</p>}
        </Section>
        {(detail?.problem || job.problem) && (
          <Section
            title="Problem Reported"
            className="text-base font-semibold text-destructive"
          >
            {detail?.problem
              ? (
                  <div className="space-y-1 text-sm">
                    <p className="font-medium">{`${detail.problem.displayId} · ${detail.problem.subject}`}</p>
                    <p className="whitespace-pre-line break-words">{`"${detail.problem.description}"`}</p>
                    <p className="text-xs text-muted-foreground">{`Reported ${formatDayMonthYearTime(detail.problem.reportedAt)}`}</p>
                  </div>
                )
              : <p className="text-sm">{job.problem}</p>}
          </Section>
        )}
        <Section title="What has happened">
          <JobHistory history={detail ? detail.history ?? [] : undefined} />
        </Section>
        <Section title="Completion Evidence">
          {detail?.evidence.length
            ? (
                <ul className="space-y-2 text-sm">
                  {detail.evidence.map(e => (
                    <li
                      key={e.id}
                      className="flex items-start justify-between gap-3"
                    >
                      <span>{`${e.label} · ${e.fileName}`}</span>
                      <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDayMonthYearTime(e.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )
            : <p className="text-sm text-muted-foreground">{detail ? "No uploaded completion evidence is recorded." : "Loading evidence…"}</p>}
        </Section>
      </DialogContent>
    </Dialog>
  );
}
