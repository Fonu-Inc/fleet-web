import type { ColumnDef } from "@tanstack/react-table";
import type {
  AdminPartnerModel, PartnerModelStatus,
} from "@truckmoov/api/auth/device-partner";
import type { ReactNode } from "react";
import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import { useQuery } from "@tanstack/react-query";
import {
  adminPartnerModelQueryOptions, adminPartnerModelsQueryOptions, COMMAND_PURPOSE_LABELS, missingCommandPurposes, useApprovePartnerModel, useRejectPartnerModel,
} from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import {
  AlertTriangle, Bluetooth, CheckCircle2, CircleCheck, CircleX, ClipboardList, Clock, Cpu, Eye, Fuel, Gauge, Hand, Hourglass, Lock, MoreHorizontal, Network, Send, ShieldCheck, Tag, Thermometer, XCircle,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { ExportButton } from "@/components/shadcn/export-button";
import { Label } from "@/components/shadcn/label";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { Textarea } from "@/components/shadcn/textarea";
import { usePreferences } from "@/contexts/PreferencesContext";
import { PlatformValuesSection } from "@/features/devices/components/ui/PlatformValuesSection";
import { cn } from "@/lib/utils";
import { KpiTile } from "@/shared/components/ui/KpiTile";

const STATUS_LABEL = {
  waiting: "Waiting for Approval",
  approved: "Approved",
  rejected: "Rejected",
} as const satisfies Record<PartnerModelStatus, string>;
type ReviewStatus = (typeof STATUS_LABEL)[PartnerModelStatus];
const REVIEW_STATUSES: ReviewStatus[] = [
  "Waiting for Approval",
  "Approved",
  "Rejected",
];
const STATUS_TONE: Record<ReviewStatus, string> = {
  "Waiting for Approval": "bg-warning/15 text-warning",
  "Approved": "bg-success/15 text-success",
  "Rejected": "bg-destructive/15 text-destructive",
};
const FEATURES: Record<string, {
  label: string; icon: typeof Gauge;
}> = {
  obd: {
    label: "OBD", icon: Gauge,
  },
  fuel_monitoring: {
    label: "Fuel Monitoring", icon: Fuel,
  },
  sos: {
    label: "SOS", icon: AlertTriangle,
  },
  immobiliser: {
    label: "Immobiliser", icon: Lock,
  },
  can_bus: {
    label: "CAN Bus", icon: Network,
  },
  temperature_sensor: {
    label: "Temperature Sensor", icon: Thermometer,
  },
  bluetooth: {
    label: "Bluetooth", icon: Bluetooth,
  },
};
const featureLabel = (f: string) => FEATURES[f]?.label ?? f;

/** The partner portal stores the install guide inside wiringNotes, after this marker. */
const GUIDE_MARK = "\n\n--- Installation guide ---\n";
function splitGuide(wiringNotes: string | null) {
  const [
    notes,
    guide,
  ] = (wiringNotes ?? "").split(GUIDE_MARK);
  return {
    notes: notes ?? "", guide: guide ?? "",
  };
}

function StatusBadge({ value }: { value: ReviewStatus }) {
  return (
    <Badge className={cn(
      "whitespace-nowrap rounded-full hover:opacity-100",
      STATUS_TONE[value],
    )}
    >
      {value}
    </Badge>
  );
}
function FeatureChip({ name }: { name: string }) {
  const Icon = FEATURES[name]?.icon ?? Tag;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      {featureLabel(name)}
    </span>
  );
}
function Row({
  label, value,
}: {
  label: string; value?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium">{value || "—"}</dd>
    </div>
  );
}
function Section({
  title, children,
}: {
  title: string; children: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-xl border p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

const name = (m: AdminPartnerModel) => `${m.manufacturer} ${m.model}`;
const rejectionReasonError = (reason: string) => (reason.trim().length < 10 ? "Enter the reason for rejecting this device model (at least 10 characters)." : "");
/** A new model, or new version of an approved one, waiting for a decision. */
const needsReview = (m: AdminPartnerModel) => m.status === "waiting" || !!m.pendingRevision;
/** The design app's review status: a new version of an approved model waits for approval again. */
const reviewStatus = (m: AdminPartnerModel): ReviewStatus => needsReview(m) ? "Waiting for Approval" : STATUS_LABEL[m.status];
/** The details under review: a waiting new version replaces the live ones. */
function reviewed(m: AdminPartnerModel) {
  return m.pendingRevision ? {
    ...m, ...m.pendingRevision,
  } : m;
}
/** Required command purposes the version under review does not cover. */
function missingPurposes(m: AdminPartnerModel) {
  return m.pendingRevision ? missingCommandPurposes(m.pendingRevision.commands) : m.missingRequiredPurposes ?? missingCommandPurposes(m.commands);
}
const missingText = (m: AdminPartnerModel) => `Add commands for: ${missingPurposes(m).map(p => COMMAND_PURPOSE_LABELS[p]).join(", ")}`;
/** Commands no setup step sends: kept for later use, such as checking or resetting a unit. */
function otherCommands(m: Pick<AdminPartnerModel, "commands" | "setupSequence">) {
  return m.commands.filter(c => !m.setupSequence.includes(`Send command: ${c.name}`));
}
/** Setup steps are stored as text; the prefix says which kind of step it is. */
function StepIcon({ step }: { step: string }) {
  const className = "mt-0.5 h-4 w-4 shrink-0 text-muted-foreground";
  if (step.startsWith("Send command:"))
    return <Send className={className} />;
  if (step.startsWith("Wait "))
    return <Clock className={className} />;
  return <Hand className={className} />;
}
const pick = (filters: FilterValues, key: string) => (filters[key]?.enabled ? filters[key].value : undefined);

/** Fleetflow's Devices → Device Approval tab: platform review of the models device partners submit. */
export function DeviceModelApprovalTab() {
  const { timezone } = usePreferences();
  const query = useQuery(adminPartnerModelsQueryOptions());
  // Waiting first, then newest first, as the design app.
  const requests = [...(query.data?.items ?? [])].sort((a, b) =>
    Number(!needsReview(a)) - Number(!needsReview(b)) || b.createdAt.localeCompare(a.createdAt));
  const approveModel = useApprovePartnerModel();
  const rejectModel = useRejectPartnerModel();
  const [
    q,
    setQ,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const [
    openId,
    setOpenId,
  ] = useState<string | null>(null);
  const detail = useQuery(adminPartnerModelQueryOptions(openId ?? ""));
  const [
    rejectId,
    setRejectId,
  ] = useState<string | null>(null);
  const [
    reason,
    setReason,
  ] = useState("");
  const [
    tried,
    setTried,
  ] = useState(false);

  const stamp = (iso: string) => formatDayMonthYearTimeInTimezone(
    iso,
    timezone,
  );
  const partnerFilter = pick(
    filters,
    "partner",
  );
  const typeFilter = pick(
    filters,
    "deviceType",
  );
  const shown = requests.filter(r => (status === "all" || reviewStatus(r) === status) && (!partnerFilter || r.partner.id === partnerFilter) && (!typeFilter || r.deviceType === typeFilter)
    && `${r.brand} ${r.manufacturer} ${r.model} ${r.partner.companyName}`.toLowerCase().includes(q.trim().toLowerCase()));
  const count = (s: ReviewStatus) => requests.filter(r => reviewStatus(r) === s).length;
  const partners = new Map(requests.map(r => [
    r.partner.id,
    r.partner.companyName,
  ]));
  const filterFields: FilterField[] = [
    {
      type: "select", key: "partner", label: "Device Partner", options: [...partners].map(([
        value,
        label,
      ]) => ({
        value, label,
      })),
    },
    {
      // deviceType is free text, so the options are the types the loaded models carry.
      type: "select", key: "deviceType", label: "Device Type", options: [...new Set(requests.map(r => r.deviceType).filter(Boolean))].sort().map(v => ({
        value: v, label: v,
      })),
    },
  ];
  const open = requests.find(r => r.id === openId) ?? null;
  const rejecting = requests.find(r => r.id === rejectId) ?? null;
  const reasonError = rejectionReasonError(reason);

  const [
    approveError,
    setApproveError,
  ] = useState<string | null>(null);
  const approve = (r: AdminPartnerModel) => {
    setApproveError(null);
    approveModel.mutate(
      r.id,
      {
        onSuccess: () => {
          toast.success(`${name(r)} approved`);
          setOpenId(null);
        },
        onError: (error) => {
          setApproveError(error.message);
          toast.error(error.message);
        },
      },
    );
  };
  const startReject = (r: AdminPartnerModel) => {
    setRejectId(r.id);
    setReason("");
    setTried(false);
  };
  const confirmReject = () => {
    if (!rejecting)
      return;
    if (reasonError)
      return void setTried(true);
    rejectModel.mutate(
      {
        id: rejecting.id, reason: reason.trim(),
      },
      {
        onSuccess: () => {
          toast.success(`${name(rejecting)} rejected`);
          setRejectId(null);
          setOpenId(null);
        },
        onError: error => toast.error(error.message),
      },
    );
  };

  const columns: ColumnDef<AdminPartnerModel>[] = [
    {
      id: "brand",
      header: "Brand Name",
      meta: { className: "font-medium" },
      cell: ({ row: { original: r } }) => (
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <Cpu className="h-5 w-5" />
          </span>
          {r.brand || "-"}
        </div>
      ),
    },
    {
      id: "model",
      header: "Manufacturer / Model",
      cell: ({ row: { original: r } }) => (
        <>
          <div className="font-medium">{r.manufacturer}</div>
          <p className="text-xs text-muted-foreground">{`${r.model} · v${reviewed(r).version}`}</p>
        </>
      ),
    },
    {
      id: "imei",
      header: "IMEI Number",
      meta: { className: "font-mono text-sm" },
      cell: ({ row: { original: r } }) => r.sampleImei || "-",
    },
    {
      id: "deviceType",
      header: "Device Type",
      cell: ({ row: { original: r } }) => r.deviceType || "-",
    },
    {
      id: "features",
      header: "Features",
      cell: ({ row: { original: r } }) => (
        <div className="flex flex-nowrap gap-1.5">
          {r.features.length ? r.features.map(f => (
            <FeatureChip
              key={f}
              name={f}
            />
          )) : <span className="text-sm text-muted-foreground">Basic</span>}
        </div>
      ),
    },
    {
      id: "partner",
      header: "Device Partner",
      cell: ({ row: { original: r } }) => r.partner.companyName,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row: { original: r } }) => (
        <div className="space-y-1">
          <StatusBadge value={reviewStatus(r)} />
          {!!missingPurposes(r).length && <p className="whitespace-nowrap text-xs text-warning">Missing required commands</p>}
        </div>
      ),
    },
    {
      id: "createdAt",
      header: "Date Added",
      cell: ({ row: { original: r } }) => stamp(r.createdAt),
    },
    {
      id: "action",
      header: "Action",
      meta: { className: "text-right" },
      cell: ({ row: { original: r } }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label={`Actions for ${name(r)}`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => {
              setApproveError(null);
              setOpenId(r.id);
            }}
            >
              <Eye className="mr-2 h-4 w-4" />
              View Details
            </DropdownMenuItem>
            {needsReview(r) && (
              <>
                <DropdownMenuItem
                  disabled={!!missingPurposes(r).length}
                  title={missingPurposes(r).length ? missingText(r) : undefined}
                  onClick={() => approve(r)}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Approve
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => startReject(r)}
                >
                  <XCircle className="mr-2 h-4 w-4" />
                  Reject
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiTile
          label="Total Requests"
          value={requests.length}
          icon={ClipboardList}
          loading={query.isLoading}
        />
        <KpiTile
          label="Waiting for Approval"
          value={count("Waiting for Approval")}
          icon={Hourglass}
          tone="warning"
          loading={query.isLoading}
        />
        <KpiTile
          label="Approved"
          value={count("Approved")}
          icon={CircleCheck}
          tone="success"
          loading={query.isLoading}
        />
        <KpiTile
          label="Rejected"
          value={count("Rejected")}
          icon={CircleX}
          tone="warning"
          loading={query.isLoading}
        />
      </div>

      <div className="rounded-2xl surface-sleek text-card-foreground min-w-0">
        <div className="flex flex-col p-6 space-y-3 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Device Model Requests
              </h3>
              <p className="text-sm text-muted-foreground">Device models submitted by device partners for approval.</p>
            </div>
            <ExportButton
              rows={shown}
              filename="device-model-approvals"
              label="Export Data"
              columns={[
                {
                  header: "Brand Name", accessor: (r: AdminPartnerModel) => r.brand,
                },
                {
                  header: "Manufacturer", accessor: (r: AdminPartnerModel) => r.manufacturer,
                },
                {
                  header: "Model", accessor: (r: AdminPartnerModel) => r.model,
                },
                {
                  header: "IMEI Number", accessor: (r: AdminPartnerModel) => r.sampleImei ?? "",
                },
                {
                  header: "Device Type", accessor: (r: AdminPartnerModel) => r.deviceType,
                },
                {
                  header: "Features", accessor: (r: AdminPartnerModel) => r.features.map(featureLabel).join(", "),
                },
                {
                  header: "Device Partner", accessor: (r: AdminPartnerModel) => r.partner.companyName,
                },
                {
                  header: "Version", accessor: (r: AdminPartnerModel) => `v${reviewed(r).version}`,
                },
                {
                  header: "Status", accessor: (r: AdminPartnerModel) => reviewStatus(r),
                },
                {
                  header: "Rejection Reason", accessor: (r: AdminPartnerModel) => (reviewStatus(r) === "Approved" ? "" : r.rejectionReason ?? ""),
                },
                {
                  header: "Date Added", accessor: (r: AdminPartnerModel) => stamp(r.createdAt),
                },
              ]}
            />
          </div>
          <TableToolbar
            search={q}
            onSearchChange={setQ}
            searchPlaceholder="Search brand, manufacturer, model or partner..."
            status={status}
            onStatusChange={setStatus}
            statusOptions={REVIEW_STATUSES.map(v => ({
              value: v, label: v,
            }))}
            filterEntity="device models"
            filterFields={filterFields}
            filterValues={filters}
            onFiltersApply={setFilters}
          />
        </div>
        <div className="p-6 pt-0">
          <div className="overflow-x-auto rounded-lg border">
            <DataTable
              columns={columns}
              data={shown}
              className="w-max min-w-full"
              isLoading={query.isLoading}
              isError={query.isError}
              errorMessage={query.error?.message ?? "Couldn't load device models."}
              onRetry={() => void query.refetch()}
              hasActiveFilters={requests.length > 0}
              emptyState="No device models have been submitted for approval yet."
              filteredEmptyState="No device models match your search."
            />
          </div>
        </div>
      </div>

      <Dialog
        open={!!open}
        onOpenChange={o => !o && setOpenId(null)}
      >
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-4xl">
          {open && (() => {
            const model = reviewed(open);
            const {
              notes, guide,
            } = splitGuide(model.wiringNotes);
            const others = otherCommands(model);
            const photos = detail.data?.photoUrls ?? [];
            const platformValues = detail.data?.platformValues ?? open.platformValues ?? [];
            return (
              <>
                <DialogHeader>
                  <DialogTitle>{name(open)}</DialogTitle>
                  <DialogDescription>
                    {`Submitted by ${open.partner.companyName}${open.pendingRevision ? ` · new version v${model.version} of an approved model` : ""}`}
                  </DialogDescription>
                </DialogHeader>
                <div className="flex flex-wrap gap-2"><StatusBadge value={reviewStatus(open)} /></div>
                {!!missingPurposes(open).length && (
                  <div
                    role="alert"
                    className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm"
                  >
                    <p className="font-semibold">Missing required commands</p>
                    <p className="mt-1">{`${missingText(open)}. The partner must add them before this model can be approved.`}</p>
                  </div>
                )}
                {open.revisionRejectionReason && !open.pendingRevision && (
                  <div className="rounded-xl border p-3 text-sm">
                    <p className="font-semibold">Last proposed version was rejected</p>
                    <p className="mt-1">{open.revisionRejectionReason}</p>
                  </div>
                )}
                {reviewStatus(open) === "Rejected" && open.rejectionReason && (
                  <div
                    role="alert"
                    className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm"
                  >
                    <p className="font-semibold text-destructive">Reason for rejection</p>
                    <p className="mt-1">{open.rejectionReason}</p>
                  </div>
                )}
                <div className="space-y-4">
                  <Section title="Model Details">
                    <dl className="grid gap-3 sm:grid-cols-3">
                      <Row
                        label="Brand Name"
                        value={model.brand}
                      />
                      <Row
                        label="Manufacturer"
                        value={model.manufacturer}
                      />
                      <Row
                        label="Model Name"
                        value={model.model}
                      />
                      <Row
                        label="Device Type"
                        value={model.deviceType}
                      />
                      <Row
                        label="Device Partner"
                        value={open.partner.companyName}
                      />
                      <Row
                        label="Version"
                        value={`v${model.version}`}
                      />
                      <Row
                        label="Date Added"
                        value={stamp(open.createdAt)}
                      />
                    </dl>
                  </Section>
                  <Section title="Features">
                    <div className="flex flex-wrap gap-1.5">
                      {model.features.length
                        ? model.features.map(f => (
                            <FeatureChip
                              key={f}
                              name={f}
                            />
                          ))
                        : <span className="text-sm text-muted-foreground">Basic tracking only</span>}
                    </div>
                  </Section>
                  <Section title="Device Media">
                    {photos.length
                      ? (
                          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {photos.map((url, i) => (
                              <img
                                key={url}
                                src={url}
                                alt={`${name(open)} photo ${i + 1}`}
                                className="h-28 w-full rounded-xl border object-cover"
                              />
                            ))}
                          </div>
                        )
                      : <p className="text-sm text-muted-foreground">{detail.isLoading ? "Loading device photos…" : "No device photos were uploaded."}</p>}
                  </Section>
                  <Section title="Installation Information">
                    <dl className="grid gap-3 sm:grid-cols-2">
                      <Row
                        label="Wiring Notes"
                        value={notes && <span className="whitespace-pre-line font-normal">{notes}</span>}
                      />
                      <Row
                        label="Installation Guide"
                        value={guide && <span className="whitespace-pre-line font-normal">{guide}</span>}
                      />
                    </dl>
                  </Section>
                  <Section title="Security">
                    <dl>
                      <Row
                        label="SMS Password"
                        value={model.smsPasswordSet ? "Set by the partner (hidden)" : "Not set"}
                      />
                    </dl>
                  </Section>
                  <Section title="Command Library">
                    {model.commands.length
                      ? (
                          <div className="overflow-x-auto rounded-lg border">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Command</TableHead>
                                  <TableHead>Purpose</TableHead>
                                  <TableHead>Description</TableHead>
                                  <TableHead>Command Text</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {model.commands.map((c, i) => (
                                  // eslint-disable-next-line react/no-array-index-key -- commands carry no id
                                  <TableRow key={i}>
                                    <TableCell className="whitespace-nowrap font-medium">{c.name || "Untitled command"}</TableCell>
                                    <TableCell className="whitespace-nowrap">{c.purpose ? COMMAND_PURPOSE_LABELS[c.purpose] ?? c.purpose : "Not set"}</TableCell>
                                    <TableCell>{c.description || "—"}</TableCell>
                                    <TableCell><code className="break-all rounded bg-muted px-2 py-1 text-xs">{c.command || "—"}</code></TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        )
                      : <p className="text-sm text-muted-foreground">No commands were added.</p>}
                  </Section>
                  <Section title="Platform Values">
                    {platformValues.length
                      ? (
                          <PlatformValuesSection
                            key={JSON.stringify(platformValues)}
                            modelId={open.id}
                            values={platformValues}
                            editable={open.status === "approved"}
                          />
                        )
                      : <p className="text-sm text-muted-foreground">{detail.isLoading ? "Loading platform values…" : "No platform values are available for this model yet."}</p>}
                  </Section>
                  <Section title="Setup Sequence">
                    {model.setupSequence.length
                      ? (
                          <ol className="space-y-2 text-sm">
                            {model.setupSequence.map((step, i) => {
                              return (
                                <li
                                  // eslint-disable-next-line react/no-array-index-key -- steps are plain strings and may repeat
                                  key={i}
                                  className="flex items-start gap-3 rounded-xl border p-3"
                                >
                                  <StepIcon step={step} />
                                  <span>{`${i + 1}. ${step}`}</span>
                                </li>
                              );
                            })}
                          </ol>
                        )
                      : <p className="text-sm text-muted-foreground">No setup steps were added.</p>}
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">Other commands (not part of the sequence)</p>
                      {others.length
                        ? (
                            <div className="flex flex-wrap gap-1.5">
                              {others.map((c, i) => (
                                <span
                                  // eslint-disable-next-line react/no-array-index-key -- commands carry no id
                                  key={i}
                                  className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium"
                                >
                                  {c.name || "Untitled command"}
                                </span>
                              ))}
                            </div>
                          )
                        : <p className="text-sm text-muted-foreground">None.</p>}
                    </div>
                  </Section>
                </div>
                {needsReview(open) && (
                  <DialogFooter className="sticky -bottom-6 -mx-6 -mb-6 gap-2 border-t bg-background px-6 py-4 sm:items-center">
                    {(approveError || !!missingPurposes(open).length) && (
                      <p className="mr-auto text-sm text-destructive">{approveError ?? `${missingText(open)} before approving.`}</p>
                    )}
                    <Button
                      variant="outline"
                      className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => startReject(open)}
                    >
                      <XCircle className="mr-2 h-4 w-4" />
                      Reject
                    </Button>
                    <Button
                      loading={approveModel.isPending}
                      disabled={!!missingPurposes(open).length}
                      onClick={() => approve(open)}
                    >
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Approve
                    </Button>
                  </DialogFooter>
                )}
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!rejecting}
        onOpenChange={o => !o && setRejectId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Device Model</DialogTitle>
            <DialogDescription>{rejecting ? `${name(rejecting)} from ${rejecting.partner.companyName}. The partner will see this reason and can edit and resubmit.` : ""}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="model-reject-reason">Reason for Rejection (Required)</Label>
            <Textarea
              id="model-reject-reason"
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder="Explain what needs to change before this model can be approved"
              aria-invalid={tried && !!reasonError}
            />
            {tried && reasonError && <p className="text-sm text-destructive">{reasonError}</p>}
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setRejectId(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={rejectModel.isPending}
              onClick={confirmReject}
            >
              Reject Model
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
