import type {
  AdminPartnerModel, PartnerModelStatus,
} from "@truckmoov/api/auth/device-partner";
import type { ReactNode } from "react";
import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import { useQuery } from "@tanstack/react-query";
import {
  adminPartnerModelQueryOptions, adminPartnerModelsQueryOptions, useApprovePartnerModel, useRejectPartnerModel,
} from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import {
  AlertTriangle, Bluetooth, CheckCircle2, ClipboardList, Clock, Eye, Fuel, Gauge, Hand, Hourglass, Lock, MoreHorizontal, Network, Send, ShieldCheck, Tag, Thermometer, XCircle,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { StatCard } from "@/components/dashboard/StatCard";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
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
import { cn } from "@/lib/utils";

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
/** The design app's device types; the partner portal offers the same list. */
const DEVICE_TYPES = [
  "Vehicle Tracker",
  "OBD Tracker",
  "Asset Tracker",
  "Video Telematics",
];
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
      type: "select", key: "deviceType", label: "Device Type", options: DEVICE_TYPES.map(v => ({
        value: v, label: v,
      })),
    },
  ];
  const open = requests.find(r => r.id === openId) ?? null;
  const rejecting = requests.find(r => r.id === rejectId) ?? null;
  const reasonError = rejectionReasonError(reason);

  const approve = (r: AdminPartnerModel) => approveModel.mutate(
    r.id,
    {
      onSuccess: () => {
        toast.success(`${name(r)} approved`);
        setOpenId(null);
      },
      onError: error => toast.error(error.message),
    },
  );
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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title="Total Requests"
          value={requests.length}
          icon={ClipboardList}
          loading={query.isLoading}
        />
        <StatCard
          title="Waiting for Approval"
          value={count("Waiting for Approval")}
          icon={Hourglass}
          variant="warning"
          loading={query.isLoading}
        />
        <StatCard
          title="Approved"
          value={count("Approved")}
          icon={CheckCircle2}
          variant="success"
          loading={query.isLoading}
        />
        <StatCard
          title="Rejected"
          value={count("Rejected")}
          icon={XCircle}
          variant="warning"
          loading={query.isLoading}
        />
      </div>

      <Card>
        <CardHeader className="space-y-3 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Device Model Requests
              </CardTitle>
              <CardDescription>Device models submitted by device partners for approval.</CardDescription>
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
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table className="w-max min-w-full [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap [&_td]:px-5 [&_th]:px-5">
              <TableHeader>
                <TableRow>
                  <TableHead>Brand Name</TableHead>
                  <TableHead>Manufacturer</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead>Device Type</TableHead>
                  <TableHead>Features</TableHead>
                  <TableHead>Device Partner</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date Added</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.isLoading && (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="py-8 text-center text-muted-foreground"
                    >
                      Loading device models…
                    </TableCell>
                  </TableRow>
                )}
                {query.isError && (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="py-8 text-center text-muted-foreground"
                    >
                      {query.error.message}
                      {" "}
                      <Button
                        variant="link"
                        className="h-auto p-0"
                        onClick={() => void query.refetch()}
                      >
                        Try again
                      </Button>
                    </TableCell>
                  </TableRow>
                )}
                {query.isSuccess && !shown.length && (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="py-8 text-center text-muted-foreground"
                    >
                      {requests.length ? "No device models match your search." : "No device models have been submitted for approval yet."}
                    </TableCell>
                  </TableRow>
                )}
                {shown.map(r => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.brand || "—"}</TableCell>
                    <TableCell>{r.manufacturer}</TableCell>
                    <TableCell>
                      <div>{r.model}</div>
                      <p className="text-xs text-muted-foreground">{r.pendingRevision ? `New version v${r.pendingRevision.version}` : `v${r.version}`}</p>
                    </TableCell>
                    <TableCell>{r.deviceType || "—"}</TableCell>
                    <TableCell>
                      <div className="flex flex-nowrap gap-1.5">
                        {r.features.length ? r.features.map(f => (
                          <FeatureChip
                            key={f}
                            name={f}
                          />
                        )) : <span className="text-sm text-muted-foreground">Basic</span>}
                      </div>
                    </TableCell>
                    <TableCell>{r.partner.companyName}</TableCell>
                    <TableCell>
                      <StatusBadge value={reviewStatus(r)} />
                    </TableCell>
                    <TableCell>{stamp(r.createdAt)}</TableCell>
                    <TableCell className="text-right">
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
                          <DropdownMenuItem onClick={() => setOpenId(r.id)}>
                            <Eye className="mr-2 h-4 w-4" />
                            View Details
                          </DropdownMenuItem>
                          {needsReview(r) && (
                            <>
                              <DropdownMenuItem onClick={() => approve(r)}>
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
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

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
            return (
              <>
                <DialogHeader>
                  <DialogTitle>{name(open)}</DialogTitle>
                  <DialogDescription>
                    {`Submitted by ${open.partner.companyName}${open.pendingRevision ? ` · new version v${model.version} of an approved model` : ""}`}
                  </DialogDescription>
                </DialogHeader>
                <div className="flex flex-wrap gap-2"><StatusBadge value={reviewStatus(open)} /></div>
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
                        value={model.smsPasswordSet ? "Set by the partner (hidden)" : "Not required"}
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
                                  <TableHead>Command Text</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {model.commands.map((c, i) => (
                                  // eslint-disable-next-line react/no-array-index-key -- commands carry no id
                                  <TableRow key={i}>
                                    <TableCell className="whitespace-nowrap font-medium">{c.name || "Untitled command"}</TableCell>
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
                  <DialogFooter className="sticky -bottom-6 -mx-6 -mb-6 gap-2 border-t bg-background px-6 py-4">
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
