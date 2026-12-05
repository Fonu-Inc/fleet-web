import type { FilterDraft } from "@/components/shadcn/platform-filter-popover";
import type {
  AssignedDevice, DeviceState,
} from "@/features/devices/utils/assignedDevices";
import {
  formatRelative, formatWithPattern, nowIso, subMinutes,
} from "@truckmoov/app-core/utils/time-utils";
import { DeviceLifecycleBadge } from "@truckmoov/reusables/components/device/DeviceLifecycleBadge";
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
} from "lucide-react";
import {
  useEffect, useState,
} from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Label } from "@/components/shadcn/label";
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
import {
  assignedDevices,
  DEVICE_STATE_CLASS,
  DEVICE_STATE_LABEL,
  lastSeenLabel,
  SIM_CARRIER,
} from "@/features/devices/utils/assignedDevices";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { usePartnerStore } from "@/shared/stores/partnerStore";

const STATUS_FILTERS = [
  {
    value: "all",
    label: "All Statuses",
  },
  {
    value: "active",
    label: "Active",
  },
  {
    value: "inactive",
    label: "Inactive",
  },
  {
    value: "suspended",
    label: "Suspended",
  },
];

const PROTOCOLS = [
  {
    value: "tcp",
    label: "TCP",
  },
  {
    value: "http",
    label: "HTTP",
  },
  {
    value: "mqtt",
    label: "MQTT",
  },
  {
    value: "udp",
    label: "UDP",
  },
];

function FILTER_FIELDS(tenants: string[], manufacturers: string[]) {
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
        value: t,
        label: t,
      })),
    },
    {
      key: "manufacturer",
      label: "Manufacturer",
      type: "select" as const,
      options: manufacturers.map(m => ({
        value: m,
        label: m,
      })),
    },
  ];
}

function signalIcon(d: AssignedDevice) {
  // The design keys this off the raw "assigned" status, so in practice only the signal decides.
  if (d.signal >= 70)
    return <Signal className="h-4 w-4 text-success" />;
  return d.signal >= 30 ? <SignalLow className="h-4 w-4 text-warning" /> : <SignalZero className="h-4 w-4 text-destructive" />;
}

const SIM_DESCRIPTION = "Tracking equipment, connectivity details, and current status.";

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

function EditDeviceDialog({
  device, manufacturers, models, onClose,
}: {
  device: AssignedDevice | null;
  manufacturers: string[];
  models: string[];
  onClose: () => void;
}) {
  const editDevice = usePartnerStore(s => s.editDevice);
  const [
    form,
    setForm,
  ] = useState({
    imei: "",
    manufacturer: "",
    model: "",
    firmwareVersion: "",
    protocol: "tcp",
    status: "active" as DeviceState,
  });
  const [
    error,
    setError,
  ] = useState("");

  useEffect(
    () => {
      if (!device)
        return;
      setForm({
        imei: device.imei,
        manufacturer: device.manufacturer,
        model: device.model,
        firmwareVersion: device.firmwareVersion,
        protocol: device.protocol,
        status: device.state,
      });
      setError("");
    },
    [device],
  );

  const set = (patch: Partial<typeof form>) => setForm(f => ({
    ...f,
    ...patch,
  }));
  const save = () => {
    if (!device)
      return;
    if (!/^\d{15}$/.test(form.imei)) {
      setError("IMEI must be 15 digits");
      return;
    }
    editDevice(
      device.key,
      form,
    );
    toast.success("Device details saved");
    onClose();
  };

  return (
    <Dialog
      open={!!device}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Edit Device Details</DialogTitle>
          <DialogDescription>
            Update the device record for
            {" "}
            {device?.manufacturer}
            {" "}
            {device?.model}
            .
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="space-y-2">
            <Label
              htmlFor="edit-imei"
              className={error ? "text-destructive" : undefined}
            >
              IMEI Number
            </Label>
            <Input
              id="edit-imei"
              placeholder="359779090012345"
              maxLength={15}
              value={form.imei}
              onChange={(e) => {
                set({ imei: e.target.value });
                setError("");
              }}
            />
            {error && <p className="text-sm font-medium text-destructive">{error}</p>}
          </div>
          <div className="space-y-2">
            <Label>Manufacturer</Label>
            <Select
              value={form.manufacturer}
              onValueChange={manufacturer => set({ manufacturer })}
            >
              <SelectTrigger><SelectValue placeholder="Select manufacturer" /></SelectTrigger>
              <SelectContent>
                {manufacturers.map(m => (
                  <SelectItem
                    key={m}
                    value={m}
                  >
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Model</Label>
            <Select
              value={form.model}
              onValueChange={model => set({ model })}
            >
              <SelectTrigger><SelectValue placeholder="Select model" /></SelectTrigger>
              <SelectContent>
                {[
                  ...new Set([
                    ...models,
                    form.model,
                  ].filter(Boolean)),
                ].map(m => (
                  <SelectItem
                    key={m}
                    value={m}
                  >
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-firmware">Firmware Version</Label>
            <Input
              id="edit-firmware"
              placeholder="e.g. 1.0.0"
              value={form.firmwareVersion}
              onChange={e => set({ firmwareVersion: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Protocol</Label>
              <Select
                value={form.protocol}
                onValueChange={protocol => set({ protocol })}
              >
                <SelectTrigger><SelectValue placeholder="Select protocol" /></SelectTrigger>
                <SelectContent>
                  {PROTOCOLS.map(p => (
                    <SelectItem
                      key={p.value}
                      value={p.value}
                    >
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                value={form.status}
                onValueChange={status => set({ status: status as DeviceState })}
              >
                <SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger>
                <SelectContent>
                  {STATUS_FILTERS.slice(1).map(s => (
                    <SelectItem
                      key={s.value}
                      value={s.value}
                    >
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeviceDetailsDialog({
  device, onClose,
}: {
  device: AssignedDevice | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={!!device}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className="w-full max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
              <Cpu className="h-6 w-6 text-primary" />
            </div>
            <div>
              <span className="block">
                {device?.manufacturer}
                {" "}
                {device?.model}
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
                      <DeviceLifecycleBadge status="assigned" />
                      <DeviceLifecycleBadge
                        status={device.state}
                        size="sm"
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Last Seen</p>
                    <p className="text-sm font-medium mt-1">
                      {formatRelative(subMinutes(
                        nowIso(),
                        device.minutesSinceSeen,
                      ))}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Tenant assigned to</p>
                    <p className="text-sm font-medium mt-1">{device.tenant}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Protocol</p>
                    <p className="text-sm font-medium mt-1 uppercase">{device.protocol}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">SIM Card</CardTitle>
                <CardDescription>{SIM_DESCRIPTION}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {device.sim
                  ? (
                      <>
                        <Row
                          k="ICCID"
                          v="—"
                          mono
                        />
                        <Row
                          k="Phone Number"
                          v={device.sim}
                          mono
                        />
                        <Row
                          k="Carrier"
                          v={SIM_CARRIER}
                        />
                        <Row
                          k="IMSI"
                          v="—"
                          mono
                        />
                        <div className="space-y-2 rounded-xl border p-3">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Data Usage</span>
                            <span className="font-medium">—</span>
                          </div>
                        </div>
                        <div className="space-y-3 rounded-xl border p-3">
                          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Connection</p>
                          <Row
                            k="Signal Strength"
                            v="—"
                          />
                          <Row
                            k="Network Type"
                            v="—"
                          />
                          <Row
                            k="Last Active"
                            v="—"
                          />
                        </div>
                      </>
                    )
                  : <p className="text-sm text-muted-foreground">No SIM card is linked to this device yet.</p>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Device Health</CardTitle>
                <CardDescription>{SIM_DESCRIPTION}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <Signal className="h-4 w-4 text-muted-foreground" />
                      <span>Signal Strength</span>
                    </div>
                    <span className="font-medium">
                      {device.signal}
                      %
                    </span>
                  </div>
                  <Progress
                    value={device.signal}
                    className="h-2"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <Battery className="h-4 w-4 text-muted-foreground" />
                      <span>Battery Level</span>
                    </div>
                    <span className="font-medium">—</span>
                  </div>
                  <Progress
                    value={0}
                    className="h-2"
                  />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Configuration</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Row
                  k="Firmware Version"
                  v={device.firmwareVersion || "Unknown"}
                  mono
                />
                <Row
                  k="Manufacturer"
                  v={device.manufacturer}
                />
                <Row
                  k="Model"
                  v={device.model || "N/A"}
                />
              </CardContent>
            </Card>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Devices → Assigned Devices: devices on customer jobs, with View / Edit / Suspend. */
export function AssignedDevices() {
  const stock = usePartnerStore(s => s.stock);
  const models = usePartnerStore(s => s.models);
  const installations = usePartnerStore(s => s.installations);
  const edits = usePartnerStore(s => s.deviceEdits);
  const editDevice = usePartnerStore(s => s.editDevice);
  const devices = assignedDevices(
    stock,
    models,
    installations,
    edits,
  );

  const [
    search,
    setSearch,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState("all");
  const tenants = [...new Set(devices.map(d => d.tenant))];
  const manufacturers = [...new Set(devices.map(d => d.manufacturer))];
  const fields = FILTER_FIELDS(
    tenants,
    manufacturers,
  );
  const [
    filters,
    setFilters,
  ] = useState<FilterDraft>(() => buildEmptyDraft(fields));
  const [
    viewing,
    setViewing,
  ] = useState<AssignedDevice | null>(null);
  const [
    editing,
    setEditing,
  ] = useState<AssignedDevice | null>(null);

  const q = search.toLowerCase();
  const lastSeenDays = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
  }[filters.lastSeen?.enabled ? filters.lastSeen.value ?? "" : ""];
  const shown = devices.filter(d => (d.imei.includes(search) || d.tenant.toLowerCase().includes(q))
    && (status === "all" || d.state === status)
    && (!filters.manufacturer?.enabled || !filters.manufacturer.value || d.manufacturer === filters.manufacturer.value)
    && (!filters.tenant?.enabled || !filters.tenant.value || d.tenant === filters.tenant.value)
    && (!lastSeenDays || d.minutesSinceSeen <= lastSeenDays * 1440));
  const count = (s: DeviceState) => devices.filter(d => d.state === s).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile
          title="All Devices"
          value={devices.length}
          icon={Cpu}
        />
        <KpiTile
          title="Active"
          value={count("active")}
          icon={CircleCheck}
          variant="success"
        />
        <KpiTile
          title="Inactive"
          value={count("inactive")}
          icon={CirclePause}
          variant="warning"
        />
        <KpiTile
          title="Suspended"
          value={count("suspended")}
          icon={Ban}
          variant="danger"
        />
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Cpu className="h-5 w-5 text-primary" />
                Assigned Devices
              </CardTitle>
              <CardDescription>Devices that have been assigned to tenants across the platform</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <ExportButton
                label="Export Data"
                filename="assigned-devices"
                rows={shown}
                columns={[
                  {
                    header: "IMEI",
                    accessor: d => d.imei,
                  },
                  {
                    header: "Manufacturer",
                    accessor: d => d.manufacturer,
                  },
                  {
                    header: "Model",
                    accessor: d => d.model,
                  },
                  {
                    header: "Tenant",
                    accessor: d => d.tenant,
                  },
                  {
                    header: "SIM Number",
                    accessor: d => d.sim,
                  },
                  {
                    header: "Status",
                    accessor: d => DEVICE_STATE_LABEL[d.state],
                  },
                  {
                    header: "Date Assigned",
                    accessor: d => d.assignedAt,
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
                placeholder="Search by ID, IMEI, or tenant..."
                className="pl-10"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <Select
              value={status}
              onValueChange={setStatus}
            >
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Status" /></SelectTrigger>
              <SelectContent>
                {STATUS_FILTERS.map(s => (
                  <SelectItem
                    key={s.value}
                    value={s.value}
                  >
                    {s.label}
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
                          {devices.length === 0 ? "No devices assigned to tenants." : "No devices match your filters."}
                        </TableCell>
                      </TableRow>
                    )
                  : shown.map(d => (
                      <TableRow key={d.key}>
                        <TableCell className="font-mono text-sm whitespace-nowrap">{d.imei}</TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{d.manufacturer}</p>
                            {d.model && <p className="text-xs text-muted-foreground">{d.model}</p>}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Building2 className="h-4 w-4 text-muted-foreground" />
                            <span
                              className="text-sm truncate max-w-[150px]"
                              title={d.tenant}
                            >
                              {d.tenant}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {d.sim
                            ? <p className="text-xs text-muted-foreground">{`${d.sim} · ${SIM_CARRIER}`}</p>
                            : <span className="text-xs text-muted-foreground">No SIM linked</span>}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={`border-transparent ${DEVICE_STATE_CLASS[d.state]}`}
                          >
                            {DEVICE_STATE_LABEL[d.state]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {signalIcon(d)}
                            <span className="text-sm">
                              {d.signal}
                              %
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{lastSeenLabel(d.minutesSinceSeen)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                          {formatWithPattern(
                            d.assignedAt,
                            "M/d/yyyy, h:mm:ss a",
                          )}
                        </TableCell>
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
                              <DropdownMenuItem onClick={() => setEditing(d)}>
                                <Pencil className="h-4 w-4 mr-2" />
                                Edit Details
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              {d.state === "suspended"
                                ? (
                                    <DropdownMenuItem
                                      className="text-success"
                                      onClick={() => {
                                        editDevice(
                                          d.key,
                                          { status: "active" },
                                        );
                                        toast.success("Device reactivated");
                                      }}
                                    >
                                      <CircleCheckBig className="h-4 w-4 mr-2" />
                                      Reactivate
                                    </DropdownMenuItem>
                                  )
                                : (
                                    <DropdownMenuItem
                                      className="text-warning"
                                      onClick={() => {
                                        editDevice(
                                          d.key,
                                          { status: "suspended" },
                                        );
                                        toast.success("Device suspended");
                                      }}
                                    >
                                      <CircleX className="h-4 w-4 mr-2" />
                                      Suspend Device
                                    </DropdownMenuItem>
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

      <DeviceDetailsDialog
        device={viewing}
        onClose={() => setViewing(null)}
      />
      <EditDeviceDialog
        device={editing}
        manufacturers={[...new Set(models.map(m => m.manufacturer))]}
        models={[...new Set(models.map(m => m.model))]}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}
