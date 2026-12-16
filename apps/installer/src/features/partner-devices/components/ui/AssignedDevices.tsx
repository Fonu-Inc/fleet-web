import type {
  PartnerDevice, PartnerDevicesQuery, PartnerDeviceStatus,
} from "@truckmoov/api/auth/device-partner";
import type { FilterDraft } from "@/components/shadcn/platform-filter-popover";
import { useQuery } from "@tanstack/react-query";
import {
  PARTNER_DEVICE_STATUSES,
  partnerDevicesQueryOptions,
  partnerModelsQueryOptions,
  useReactivatePartnerDevice,
  useSuspendPartnerDevice,
} from "@truckmoov/api/auth/device-partner";
import { formatRelative } from "@truckmoov/app-core/utils/time-utils";
import { DeviceLifecycleBadge } from "@truckmoov/reusables/components/device/DeviceLifecycleBadge";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  Ban,
  Battery,
  Building2,
  CircleCheck,
  CircleCheckBig,
  CirclePause,
  CircleX,
  Cpu,
  Ellipsis,
  Eye,
  Pencil,
  Search,
  Signal,
  SignalLow,
  SignalZero,
  UserPlus,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { PaginationBar } from "@/components/shadcn/data-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { ExportButton } from "@/components/shadcn/export-button";
import { Input } from "@/components/shadcn/input";
import {
  buildEmptyDraft, PlatformFilterPopover,
} from "@/components/shadcn/platform-filter-popover";
import { Progress } from "@/components/shadcn/progress";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { Textarea } from "@/components/shadcn/textarea";
import { EditDeviceForm } from "@/features/partner-devices/components/forms/EditDeviceForm";
import {
  allDevices,
  assignedAtLabel,
  DEVICE_STATE_CLASS,
  DEVICE_STATE_LABEL,
  lastSeenLabel,
  percentLabel,
  simLabel,
  tenantTypeOf,
} from "@/features/partner-devices/utils/assignedDevices";
import { useDebouncedValue } from "@/features/partner-devices/utils/useDebouncedValue";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { IconCell } from "@/shared/components/ui/IconCell";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

const LAST_SEEN_DAYS: Record<string, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
};

function filterFields(tenants: {
  id: string; name: string;
}[], models: {
  id: string; label: string;
}[]) {
  return [
    {
      key: "lastSeen",
      label: "Last Seen",
      type: "select" as const,
      options: [
        {
          value: "7d",
          label: "Last 7 days",
        },
        {
          value: "30d",
          label: "Last 30 days",
        },
        {
          value: "90d",
          label: "Last 90 days",
        },
      ],
    },
    {
      key: "tenant",
      label: "Tenant",
      type: "select" as const,
      options: tenants.map(t => ({
        value: t.id,
        label: t.name,
      })),
    },
    {
      key: "model",
      label: "Manufacturer / Model",
      type: "select" as const,
      options: models.map(m => ({
        value: m.id,
        label: m.label,
      })),
    },
  ];
}

const picked = (filters: FilterDraft, key: string) => (filters[key]?.enabled && filters[key].value) || undefined;

function signalIcon(signal: number | null) {
  if (!signal)
    return <SignalZero className="h-4 w-4 text-muted-foreground" />;
  if (signal >= 70)
    return <Signal className="h-4 w-4 text-success" />;
  return signal >= 30 ? <SignalLow className="h-4 w-4 text-warning" /> : <SignalZero className="h-4 w-4 text-destructive" />;
}

const assignLink = (d: PartnerDevice) => `/inventory?view=waitlist${d.waitlistRequestId ? `&assign=${encodeURIComponent(d.waitlistRequestId)}` : ""}`;

function SuspendDialog({
  device, onClose,
}: {
  device: PartnerDevice | null;
  onClose: () => void;
}) {
  const suspend = useSuspendPartnerDevice();
  const [
    reason,
    setReason,
  ] = useState("");
  const trimmed = reason.trim();
  const close = () => {
    setReason("");
    onClose();
  };
  return (
    <Dialog
      open={!!device}
      onOpenChange={o => !o && close()}
    >
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Suspend Device</DialogTitle>
          <DialogDescription>
            {`The customer stops receiving data from ${device?.imei ?? ""} until you reactivate it.`}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Textarea
            placeholder="Reason for suspending (at least 3 characters)"
            value={reason}
            maxLength={500}
            onChange={e => setReason(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">{`${trimmed.length}/500`}</p>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={close}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={trimmed.length < 3 || suspend.isPending}
            onClick={() => device && suspend.mutate(
              {
                imei: device.imei, reason: trimmed,
              },
              {
                onSuccess: () => {
                  toast.success("Device suspended");
                  close();
                },
                onError: error => toast.error(error.message),
              },
            )}
          >
            Suspend Device
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({
  k, v, mono,
}: {
  k: string;
  v: string;
  mono?: boolean;
}) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-muted-foreground">{k}</span>
      <span className={mono ? "font-mono" : undefined}>{v}</span>
    </div>
  );
}

function DeviceDetailsDialog({
  device, onClose,
}: {
  device: PartnerDevice | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={!!device}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
              <Cpu className="h-6 w-6 text-primary" />
            </div>
            <div>
              <span className="block">
                {device?.model.manufacturer}
                {" "}
                {device?.model.model}
              </span>
              <span className="text-sm font-normal text-muted-foreground font-mono">
                IMEI:
                {" "}
                {device?.imei}
              </span>
            </div>
          </DialogTitle>
          <DialogDescription className="sr-only">Device details</DialogDescription>
        </DialogHeader>
        {device && (
          <div className="mt-6 space-y-4">
            <Card>
              <CardContent className="p-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Lifecycle / Operational</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <DeviceLifecycleBadge status={device.lifecycleStatus ?? "assigned"} />
                      <DeviceLifecycleBadge
                        status={device.status}
                        size="sm"
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Last Seen</p>
                    <p className="text-sm font-medium mt-1">{lastSeenLabel(device)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Tenant assigned to</p>
                    <p className="text-sm font-medium mt-1">{device.tenant?.name ?? "-"}</p>
                    {device.tenant && <p className="text-xs text-muted-foreground">{tenantTypeOf(device)}</p>}
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Protocol</p>
                    <p className="text-sm font-medium mt-1 uppercase">{device.protocol ?? "-"}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">SIM Card</CardTitle>
                <CardDescription className="mt-1.5">{device.sim ? "The SIM bound to this device." : "No SIM is bound to this device."}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Row
                  k="ICCID"
                  v={device.sim?.iccid ?? "-"}
                  mono
                />
                <Row
                  k="Phone Number"
                  v={device.sim?.msisdn ?? "-"}
                  mono
                />
                <Row
                  k="Carrier"
                  v={device.sim?.carrier ?? "-"}
                />
                <Row
                  k="IMSI"
                  v={device.sim?.imsi ?? "-"}
                  mono
                />
                <div className="space-y-2 rounded-xl border p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Data Usage</span>
                    <span className="font-medium">{device.sim?.dataUsageMb == null ? "-" : `${device.sim.dataUsageMb.toLocaleString()} MB`}</span>
                  </div>
                </div>
                <div className="space-y-3 rounded-xl border p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Connection</p>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Signal Strength</span>
                    <span className="font-medium">{percentLabel(device.signalStrength)}</span>
                  </div>
                  <Row
                    k="Network Type"
                    v={device.sim?.networkType ?? "-"}
                  />
                  <Row
                    k="Last Active"
                    v={device.sim?.lastActiveAt ? formatRelative(device.sim.lastActiveAt) : "-"}
                  />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Device Health</CardTitle>
                <CardDescription className="mt-1.5">From the device's latest report.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <Signal className="h-4 w-4 text-muted-foreground" />
                      <span>Signal Strength</span>
                    </div>
                    <span className="font-medium">{percentLabel(device.signalStrength)}</span>
                  </div>
                  <Progress
                    value={device.signalStrength ?? 0}
                    className="h-2"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <Battery className="h-4 w-4 text-muted-foreground" />
                      <span>Battery Level</span>
                    </div>
                    <span className="font-medium">{percentLabel(device.batteryLevel)}</span>
                  </div>
                  <Progress
                    value={device.batteryLevel ?? 0}
                    className="h-2"
                  />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Configuration</CardTitle>
                <CardDescription className="mt-1.5">Firmware, manufacturer and model on record.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Row
                  k="Firmware Version"
                  v={device.firmwareVersion || "Unknown"}
                  mono
                />
                <Row
                  k="Manufacturer"
                  v={device.model.manufacturer}
                />
                <Row
                  k="Model"
                  v={device.model.model}
                />
              </CardContent>
            </Card>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Devices → Assigned Devices: devices with customers, and paid units whose automatic assignment failed. */
export function AssignedDevices() {
  const models = useQuery(partnerModelsQueryOptions()).data?.items ?? [];
  const reactivate = useReactivatePartnerDevice();
  const [
    searchInput,
    setSearchInput,
  ] = useState("");
  const search = useDebouncedValue(searchInput.trim());
  const [
    status,
    setStatus,
  ] = useState<"all" | PartnerDeviceStatus>("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterDraft>(() => buildEmptyDraft(filterFields(
    [],
    [],
  )));
  const [
    viewing,
    setViewing,
  ] = useState<PartnerDevice | null>(null);
  const [
    editing,
    setEditing,
  ] = useState<PartnerDevice | null>(null);
  const [
    suspending,
    setSuspending,
  ] = useState<PartnerDevice | null>(null);

  const lastSeen = picked(
    filters,
    "lastSeen",
  );
  const query: PartnerDevicesQuery = {
    search: search || undefined,
    status: status === "all" ? undefined : status,
    tenantId: picked(
      filters,
      "tenant",
    ),
    modelId: picked(
      filters,
      "model",
    ),
    seenWithinDays: lastSeen ? LAST_SEEN_DAYS[lastSeen] : undefined,
  };
  const {
    page, pageSize, pagination,
  } = useServerPagination([query]);
  const result = useQuery(partnerDevicesQueryOptions({
    ...query, page, limit: pageSize,
  }));
  const data = result.data;
  const shown = data?.items ?? [];
  const summary = data?.summary;
  const fields = filterFields(
    data?.tenants ?? [],
    models.map(m => ({
      id: m.id,
      label: `${m.manufacturer} ${m.model}`,
    })),
  );
  const filtering = !!(search || status !== "all" || query.tenantId || query.modelId || query.seenWithinDays);

  const kpis = [
    {
      title: "All Devices",
      value: summary?.total ?? 0,
      icon: Cpu,
    },
    {
      title: "Active",
      value: summary?.active ?? 0,
      icon: CircleCheck,
      variant: "success" as const,
    },
    {
      title: "Inactive",
      value: summary?.inactive ?? 0,
      icon: CirclePause,
      variant: "warning" as const,
    },
    {
      title: "Suspended",
      value: summary?.suspended ?? 0,
      icon: Ban,
      variant: "warning" as const,
    },
    {
      title: "Failed",
      value: summary?.failed ?? 0,
      icon: CircleX,
      variant: "warning" as const,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {kpis.map(k => (
          <KpiTile
            key={k.title}
            {...k}
          />
        ))}
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Cpu className="h-5 w-5 text-primary" />
                Assigned Devices
              </CardTitle>
              <CardDescription>Your devices with customers, and paid devices that still need assigning</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <ExportButton
                label="Export Data"
                filename="assigned-devices"
                rows={shown}
                loadRows={() => allDevices(query)}
                columns={[
                  {
                    header: "IMEI",
                    accessor: d => d.imei,
                  },
                  {
                    header: "Manufacturer",
                    accessor: d => d.model.manufacturer,
                  },
                  {
                    header: "Model",
                    accessor: d => d.model.model,
                  },
                  {
                    header: "Tenant",
                    accessor: d => d.tenant?.name ?? "",
                  },
                  {
                    header: "Tenant Type",
                    accessor: d => (d.tenant ? tenantTypeOf(d) : ""),
                  },
                  {
                    header: "SIM Card",
                    accessor: d => (d.sim ? simLabel(d) : ""),
                  },
                  {
                    header: "Status",
                    accessor: d => DEVICE_STATE_LABEL[d.status],
                  },
                  {
                    header: "Signal",
                    accessor: d => (d.signalStrength === null ? "" : `${d.signalStrength}%`),
                  },
                  {
                    header: "Last Seen",
                    accessor: d => d.lastSeenAt ?? "",
                  },
                  {
                    header: "Date Assigned",
                    accessor: d => d.assignedAt ?? "",
                  },
                ]}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4 md:flex-row md:items-center mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by IMEI, tenant, manufacturer or model..."
                className="pl-10"
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
              />
            </div>
            <Select
              value={status}
              onValueChange={v => setStatus(v as typeof status)}
            >
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {PARTNER_DEVICE_STATUSES.map(s => (
                  <SelectItem
                    key={s}
                    value={s}
                  >
                    {DEVICE_STATE_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <PlatformFilterPopover
              entity="devices"
              fields={fields}
              value={filters}
              onApply={setFilters}
              onReset={() => setFilters(buildEmptyDraft(fields))}
            />
          </div>
          <div className="rounded-lg border overflow-x-auto">
            <Table className="min-w-[1150px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="whitespace-nowrap min-w-[150px]">IMEI</TableHead>
                  <TableHead className="whitespace-nowrap min-w-[150px]">Manufacturer / Model</TableHead>
                  <TableHead className="whitespace-nowrap min-w-[170px]">Tenant</TableHead>
                  <TableHead className="whitespace-nowrap min-w-[190px]">SIM Card</TableHead>
                  <TableHead className="whitespace-nowrap min-w-[110px]">Status</TableHead>
                  <TableHead className="whitespace-nowrap min-w-[90px]">Signal</TableHead>
                  <TableHead className="whitespace-nowrap min-w-[110px]">Last Seen</TableHead>
                  <TableHead className="whitespace-nowrap min-w-[170px]">Date Assigned</TableHead>
                  <TableHead className="w-[50px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.length === 0
                  ? (
                      <TableRow>
                        <TableCell
                          colSpan={9}
                          className="text-center py-8 text-muted-foreground"
                        >
                          {result.isLoading
                            ? "Loading devices…"
                            : result.isError
                              ? "Devices could not be loaded."
                              : filtering ? "No devices match your filters." : "None of your devices are with customers yet."}
                        </TableCell>
                      </TableRow>
                    )
                  : shown.map(d => (
                      <TableRow key={d.id}>
                        <IconCell
                          icon={Cpu}
                          className="font-mono text-sm whitespace-nowrap"
                        >
                          {d.imei}
                        </IconCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{d.model.manufacturer}</p>
                            <p className="text-xs text-muted-foreground">{d.model.model}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Building2 className="h-4 w-4 text-muted-foreground" />
                            {!d.tenant
                              ? <span className="text-xs text-muted-foreground">-</span>
                              : (
                                  <div className="min-w-0">
                                    <p
                                      className="text-sm truncate max-w-[150px]"
                                      title={d.tenant.name}
                                    >
                                      {d.tenant.name}
                                    </p>
                                    <p className="text-xs text-muted-foreground">{tenantTypeOf(d)}</p>
                                  </div>
                                )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className={d.sim ? "text-sm" : "text-xs text-muted-foreground"}>{simLabel(d)}</span>
                        </TableCell>
                        <TableCell>
                          <ToneBadge
                            variant="outline"
                            title={d.status === "failed" ? "The system could not assign this paid device to the customer. Assign it manually." : undefined}
                            className={`border-transparent ${DEVICE_STATE_CLASS[d.status]}`}
                          >
                            {DEVICE_STATE_LABEL[d.status]}
                          </ToneBadge>
                        </TableCell>
                        <TableCell>
                          {d.signalStrength !== null
                            ? (
                                <div className="flex items-center gap-2">
                                  {signalIcon(d.signalStrength)}
                                  <span className="text-sm">{percentLabel(d.signalStrength)}</span>
                                </div>
                              )
                            : (
                                <span
                                  className="text-muted-foreground"
                                  title={d.status === "failed" ? "Not assigned yet" : "No signal reported yet"}
                                >
                                  -
                                </span>
                              )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{lastSeenLabel(d)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{assignedAtLabel(d)}</TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                aria-label={`Actions for ${d.imei}`}
                              >
                                <Ellipsis className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setViewing(d)}>
                                <Eye className="h-4 w-4 mr-2" />
                                View Details
                              </DropdownMenuItem>
                              {d.status === "failed"
                                ? (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem asChild>
                                        <Link to={assignLink(d)}>
                                          <UserPlus className="h-4 w-4 mr-2" />
                                          Assign Manually
                                        </Link>
                                      </DropdownMenuItem>
                                    </>
                                  )
                                : (
                                    <>
                                      <DropdownMenuItem onClick={() => setEditing(d)}>
                                        <Pencil className="h-4 w-4 mr-2" />
                                        Edit Details
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      {d.status === "suspended"
                                        ? (
                                            <DropdownMenuItem
                                              className="text-success"
                                              disabled={reactivate.isPending}
                                              onClick={() => reactivate.mutate(
                                                d.imei,
                                                {
                                                  onSuccess: () => toast.success("Device reactivated"),
                                                  onError: error => toast.error(error.message),
                                                },
                                              )}
                                            >
                                              <CircleCheckBig className="h-4 w-4 mr-2" />
                                              Reactivate
                                            </DropdownMenuItem>
                                          )
                                        : (
                                            <DropdownMenuItem
                                              className="text-warning"
                                              onClick={() => setSuspending(d)}
                                            >
                                              <CircleX className="h-4 w-4 mr-2" />
                                              Suspend Device
                                            </DropdownMenuItem>
                                          )}
                                    </>
                                  )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
            <PaginationBar pagination={pagination(data?.total ?? 0)} />
          </div>
        </CardContent>
      </Card>

      <DeviceDetailsDialog
        device={viewing}
        onClose={() => setViewing(null)}
      />
      <EditDeviceForm
        device={editing}
        onClose={() => setEditing(null)}
      />
      <SuspendDialog
        device={suspending}
        onClose={() => setSuspending(null)}
      />
    </div>
  );
}
