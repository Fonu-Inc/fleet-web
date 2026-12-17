import type { ColumnDef } from "@tanstack/react-table";
import type {
  DeviceLastSeenBucket,
  FleetDevice, VehicleType,
} from "@truckmoov/api/fleet";
import type {
  IoTDevice, SIMCard,
} from "@/types";
import {
  keepPreviousData, useQuery,
} from "@tanstack/react-query";
import { getSimsQueryOptions } from "@truckmoov/api/auth";
import {
  exportDevices,
  getDevicesQueryOptions,
  getVehiclesQueryOptions,
  useDevice,
  useDevicesFilters,
  useDevicesSummary,
  useReinstateDevice,
  useSuspendDevice,
  useUpdateDevice,
  useUpdateDeviceFirmware,
} from "@truckmoov/api/fleet";
import {
  formatRelative, formatWithPattern,
} from "@truckmoov/app-core/utils/time-utils";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  CheckCircle2,
  Cpu,
  Download,
  Edit,
  Eye,
  Loader2,
  MoreHorizontal,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Signal,
  SlidersHorizontal,
} from "lucide-react";
import {
  useEffect, useMemo, useState,
} from "react";
import { Navigate } from "react-router";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/shadcn/alert-dialog";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import { DataTable } from "@/components/shadcn/data-table";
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
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/shadcn/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { DeviceDetailsSheet } from "@/features/device/components/ui/DeviceDetailsSheet";
import { DeviceFormDialog } from "@/features/device/components/ui/DeviceFormDialog";
import { DeviceProvisionBadge } from "@/features/device/components/ui/DeviceProvisionBadge";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/shared/components/layout/PageHeader";

type DeviceState = "active" | "offline" | "suspended";
type DeviceBadge = "online" | "offline" | "never_reported" | "suspended" | "decommissioned";

/** The server's heartbeat for the device, the same rule as the summary cards, unless its lifecycle overrides it. */
function deviceBadge(device: FleetDevice): DeviceBadge {
  if (device.lifecycleStatus === "decommissioned")
    return "decommissioned";
  if (device.lifecycleStatus === "suspended" || String(device.status) === "suspended")
    return "suspended";
  return device.heartbeat ?? (device.lastSeen ? "offline" : "never_reported");
}

const BADGE_STYLE: Record<DeviceBadge, string> = {
  online: "bg-success/10 text-success",
  offline: "bg-muted text-muted-foreground",
  never_reported: "bg-muted text-muted-foreground",
  suspended: "bg-warning/10 text-warning",
  decommissioned: "bg-destructive/10 text-destructive",
};
const BADGE_LABEL: Record<DeviceBadge, string> = {
  online: "Online",
  offline: "Offline",
  never_reported: "Never reported",
  suspended: "Suspended",
  decommissioned: "Decommissioned",
};

const LAST_SEEN_OPTIONS: Array<{
  v: DeviceLastSeenBucket; l: string;
}> = [
  {
    v: "5min", l: "Last 5 minutes",
  },
  {
    v: "1hr", l: "Last hour",
  },
  {
    v: "24hr", l: "Last 24 hours",
  },
  {
    v: "7day", l: "Last 7 days",
  },
  {
    v: "never", l: "Never seen",
  },
];

const STATUS_PARAM: Record<DeviceState, "online" | "offline" | "suspended"> = {
  active: "online",
  offline: "offline",
  suspended: "suspended",
};

function toIoTDevice(device: FleetDevice): IoTDevice {
  return {
    id: device.id,
    imei: device.imei,
    manufacturer: device.manufacturer,
    model: device.model || "",
    status: device.status as IoTDevice["status"],
    firmwareVersion: device.firmwareVersion || "",
    vehicleId: device.vehicleId || undefined,
    lastSeen: device.lastSeen ? new Date(device.lastSeen) : undefined,
    signalStrength: device.signalStrength ?? undefined,
    batteryLevel: device.batteryLevel ?? undefined,
  };
}

export default function DeviceManagement() {
  const individual = useIsOwnerOperatorAccount();
  // Aggregator admins have no device list of their own: their /devices is the requests tab.
  const isAggregatorAdmin = useAuthStore(s => s.user?.role) === "AGGREGATOR_ADMIN";

  const [
    searchQuery,
    setSearchQuery,
  ] = useState("");
  const [
    debouncedSearch,
    setDebouncedSearch,
  ] = useState("");
  const [
    statusFilter,
    setStatusFilter,
  ] = useState<"all" | DeviceState>("all");
  // Draft values live in the popover until Apply; applied values drive the table.
  const [
    draftManufacturers,
    setDraftManufacturers,
  ] = useState<string[]>([]);
  const [
    draftLastSeen,
    setDraftLastSeen,
  ] = useState<DeviceLastSeenBucket[]>([]);
  const [
    manufacturerFilters,
    setManufacturerFilters,
  ] = useState<string[]>([]);
  const [
    lastSeenFilters,
    setLastSeenFilters,
  ] = useState<DeviceLastSeenBucket[]>([]);
  const [
    isFilterOpen,
    setIsFilterOpen,
  ] = useState(false);
  const [
    isEditDialogOpen,
    setIsEditDialogOpen,
  ] = useState(false);
  const [
    selectedDevice,
    setSelectedDevice,
  ] = useState<FleetDevice | null>(null);
  const [
    isDetailsOpen,
    setIsDetailsOpen,
  ] = useState(false);
  const [
    isExporting,
    setIsExporting,
  ] = useState(false);
  const [
    firmwareDevice,
    setFirmwareDevice,
  ] = useState<FleetDevice | null>(null);
  const [
    firmwareVersion,
    setFirmwareVersion,
  ] = useState("");
  const [
    devicePendingSuspend,
    setDevicePendingSuspend,
  ] = useState<FleetDevice | null>(null);

  useEffect(
    () => {
      const timer = window.setTimeout(
        setDebouncedSearch,
        300,
        searchQuery,
      );
      return () => window.clearTimeout(timer);
    },
    [searchQuery],
  );

  const deviceFilterParams = {
    query: debouncedSearch.trim() || undefined,
    status: statusFilter === "all" ? undefined : STATUS_PARAM[statusFilter],
    manufacturer: manufacturerFilters.length > 0 ? manufacturerFilters : undefined,
    lastSeenBucket: lastSeenFilters.length > 0 ? lastSeenFilters : undefined,
  };
  const {
    page, pageSize, pagination,
  } = useServerPagination([
    debouncedSearch,
    statusFilter,
    manufacturerFilters,
    lastSeenFilters,
  ]);
  const devicesQuery = useQuery({
    ...getDevicesQueryOptions({
      params: {
        ...deviceFilterParams,
        page,
        limit: pageSize,
      },
    }),
    placeholderData: keepPreviousData,
  });
  const devicesSummaryQuery = useDevicesSummary();
  const devicesFiltersQuery = useDevicesFilters();
  const pageDeviceIds = (devicesQuery.data?.data ?? []).map(device => device.id);
  // Only this page's vehicles, by id, so every fitted device shows its vehicle however big the fleet.
  const pageVehicleIds = [...new Set((devicesQuery.data?.data ?? []).map(device => device.vehicleId).filter(Boolean))].sort().join(",");
  const { data: vehiclesResponse } = useQuery({
    ...getVehiclesQueryOptions({
      params: {
        ids: pageVehicleIds, limit: 100,
      },
    }),
    enabled: !!pageVehicleIds,
  });
  const simsQuery = useQuery({
    ...getSimsQueryOptions({
      params: {
        deviceIds: pageDeviceIds, limit: Math.max(
          pageDeviceIds.length,
          1,
        ),
      },
    }),
    enabled: pageDeviceIds.length > 0,
  });
  const { data: deviceResponse } = useDevice(selectedDevice?.id ?? "");
  const updateDevice = useUpdateDevice();
  const suspendDevice = useSuspendDevice();
  const reinstateDevice = useReinstateDevice();
  const isSuspendPending = suspendDevice.isPending || reinstateDevice.isPending;
  const updateFirmware = useUpdateDeviceFirmware();

  const devices = useMemo(
    () => devicesQuery.data?.data ?? [],
    [devicesQuery.data?.data],
  );
  const summary = devicesSummaryQuery.data?.data ?? null;
  const kpiPending = devicesSummaryQuery.isLoading || devicesQuery.isLoading;
  const vehicles = useMemo(
    () => new Map((vehiclesResponse?.data ?? []).map(v => [
      v.id,
      v,
    ])),
    [vehiclesResponse?.data],
  );
  // The device record carries no SIM — SIMs point at their device instead.
  const simForDevice = useMemo(
    () => {
      const byKey = new Map<string, (typeof sims)[number]>();
      const sims = simsQuery.data?.data?.items ?? [];
      for (const sim of sims) {
        if (sim.assignedDevice) {
          byKey.set(
            sim.assignedDevice.id,
            sim,
          );
          byKey.set(
            sim.assignedDevice.imei,
            sim,
          );
        }
      }
      return (device: FleetDevice) => byKey.get(device.id) ?? byKey.get(device.imei);
    },
    [simsQuery.data?.data?.items],
  );

  const totalDevices = devicesQuery.data?.meta?.total ?? devices.length;

  const manufacturers = [
    ...new Set([
      ...(devicesFiltersQuery.data?.data?.manufacturers ?? []),
      ...devices.map(device => device.manufacturer),
    ]),
  ];

  const stats = {
    total: summary?.total ?? totalDevices,
    active: summary?.online,
    offline: summary?.offline,
    suspended: summary?.suspended,
  };

  const handleEditDevice = async (updatedDevice: Partial<IoTDevice>) => {
    if (!selectedDevice)
      return;
    try {
      await updateDevice.mutateAsync({
        id: selectedDevice.id,
        data: {
          name: (updatedDevice as IoTDevice & { deviceName?: string }).deviceName?.trim() || undefined,
          manufacturer: updatedDevice.manufacturer,
          model: updatedDevice.model,
          firmwareVersion: updatedDevice.firmwareVersion || undefined,
        },
      });
      toast.success("Device updated");
      setIsEditDialogOpen(false);
    }
    catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update device");
    }
  };

  // POST /fleet/devices/:id/suspend | reinstate. Suspending frees the vehicle; reinstating
  // restores the pre-suspension state. Platform suspensions can't be lifted here.
  const setSuspended = (device: FleetDevice, suspended: boolean) => {
    (suspended ? suspendDevice : reinstateDevice).mutate(
      { id: device.id },
      {
        onSuccess: () => {
          toast.success(suspended ? "Device suspended" : "Device reinstated");
          setDevicePendingSuspend(null);
        },
        onError: error => toast.error(error.message),
      },
    );
  };

  const handleUpdateFirmware = async () => {
    if (!firmwareDevice)
      return;
    const nextVersion = firmwareVersion.trim();
    if (!nextVersion) {
      toast.error("Firmware version is required");
      return;
    }
    try {
      await updateFirmware.mutateAsync({
        id: firmwareDevice.id,
        data: { firmwareVersion: nextVersion },
      });
      toast.success("Firmware updated");
      setFirmwareDevice(null);
      setFirmwareVersion("");
    }
    catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update firmware");
    }
  };

  const handleExportDevices = async () => {
    try {
      setIsExporting(true);
      const blob = await exportDevices({ params: deviceFilterParams });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `devices-${new Date().toISOString().split("T")[0]}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success("Devices export downloaded");
    }
    catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to export devices");
    }
    finally {
      setIsExporting(false);
    }
  };

  const toggle = <T extends string>(list: T[], value: T, on: boolean) => on
    ? [
        ...list,
        value,
      ]
    : list.filter(x => x !== value);

  const detailDevice = deviceResponse?.data ?? selectedDevice;
  const detailVehicle = detailDevice?.vehicleId ? vehicles.get(detailDevice.vehicleId) : undefined;
  const detailSim = detailDevice ? simForDevice(detailDevice) : undefined;
  const kpis = [
    {
      label: "Total Devices", value: stats.total, icon: Cpu, tone: "text-primary", bg: "bg-primary/10",
    },
    {
      label: "Devices Active", value: stats.active, icon: CheckCircle2, tone: "text-success", bg: "bg-success/10",
    },
    {
      label: "Devices Offline", value: stats.offline, icon: Signal, tone: "text-muted-foreground", bg: "bg-muted",
    },
    {
      label: "Devices Suspended", value: stats.suspended, icon: ShieldAlert, tone: "text-warning", bg: "bg-warning/10",
    },
  ];

  const deviceColumns: ColumnDef<FleetDevice>[] = [
    {
      id: "model",
      header: "Device",
      accessorFn: device => device.name || device.manufacturer,
      cell: ({ row }) => {
        const device = row.original;
        const state = deviceBadge(device) === "online" ? "active" : "other";
        return (
          <div className="flex items-center gap-3">
            <div className={cn(
              "flex h-10 w-10 items-center justify-center rounded-lg",
              state === "active" ? "bg-success/10" : "bg-secondary",
            )}
            >
              <Cpu className={cn(
                "h-5 w-5",
                state === "active" ? "text-success" : "text-muted-foreground",
              )}
              />
            </div>
            <div>
              <p className="font-medium">{device.name || device.manufacturer}</p>
              <p className="text-xs text-muted-foreground">
                {device.name ? `${device.manufacturer} · ${device.model || "-"}` : device.model || "-"}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "imei",
      header: "IMEI",
      cell: ({ row }) => <span className="rounded bg-secondary px-2 py-1 font-mono text-sm">{row.original.imei}</span>,
    },
    {
      id: "vehicle",
      header: "Vehicle Assigned",
      enableSorting: false,
      cell: ({ row }) => {
        const vehicle = row.original.vehicleId ? vehicles.get(row.original.vehicleId) : undefined;
        return vehicle
          ? (
              <>
                <p className="text-sm">{vehicle.plateNumber}</p>
                <p className="text-xs text-muted-foreground">
                  {[
                    vehicle.make,
                    vehicle.model,
                  ].filter(Boolean).join(" ")}
                </p>
              </>
            )
          : (
              <span className="text-xs text-muted-foreground">
                {row.original.vehicleId ? "Loading…" : deviceBadge(row.original) === "decommissioned" ? "Retired" : "Awaiting installation"}
              </span>
            );
      },
    },
    {
      id: "sim",
      header: "SIM Card",
      enableSorting: false,
      cell: ({ row }) => {
        const sim = simForDevice(row.original);
        return sim
          ? (
              <>
                <p className="text-sm">{sim.mobileNumber}</p>
                <p className="text-xs text-muted-foreground">{sim.operator}</p>
              </>
            )
          : <span className="text-muted-foreground">-</span>;
      },
    },
    {
      id: "status",
      header: "Status",
      accessorFn: device => deviceBadge(device),
      cell: ({ row }) => {
        const badge = deviceBadge(row.original);
        return (
          <>
            <span className={cn(
              "rounded-full px-2.5 py-1 text-xs font-medium",
              BADGE_STYLE[badge],
            )}
            >
              {BADGE_LABEL[badge]}
            </span>
            <DeviceProvisionBadge
              device={row.original}
              className="mt-1.5 max-w-64"
            />
          </>
        );
      },
    },
    {
      id: "signal",
      header: "Signal",
      accessorFn: device => device.signalStrength ?? -1,
      cell: ({ row }) => {
        const signal = row.original.signalStrength;
        return signal !== null && signal !== undefined
          ? (
              <div className="flex items-center gap-2">
                <Signal className={cn(
                  "h-4 w-4",
                  signal > 70 ? "text-success" : signal > 40 ? "text-warning" : "text-destructive",
                )}
                />
                <span className="text-sm">
                  {signal}
                  %
                </span>
              </div>
            )
          : <span className="text-muted-foreground">-</span>;
      },
    },
    {
      id: "lastSeen",
      header: "Last Seen",
      accessorFn: device => device.lastSeen ?? "",
      meta: { className: "text-sm text-muted-foreground" },
      cell: ({ row }) => (row.original.lastSeen ? formatRelative(row.original.lastSeen) : "Never"),
    },
    {
      id: "dateAdded",
      header: "Date Added",
      accessorFn: device => device.createdAt,
      meta: { className: "text-sm text-muted-foreground" },
      cell: ({ row }) => formatWithPattern(
        row.original.createdAt,
        "d MMM yyyy, HH:mm",
      ),
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      meta: { className: "text-right" },
      cell: ({ row }) => {
        const device = row.original;
        const suspended = deviceBadge(device) === "suspended";
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => {
                setSelectedDevice(device);
                setIsDetailsOpen(true);
              }}
              >
                <Eye className="mr-2 h-4 w-4" />
                View Details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => {
                setSelectedDevice(device);
                setIsEditDialogOpen(true);
              }}
              >
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => {
                setFirmwareDevice(device);
                setFirmwareVersion(device.firmwareVersion || "");
              }}
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Update Firmware
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {suspended
                ? device.suspendedBy !== "platform" && (
                  <DropdownMenuItem onClick={() => setSuspended(
                    device,
                    false,
                  )}
                  >
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Reinstate Device
                  </DropdownMenuItem>
                )
                : (
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => setDevicePendingSuspend(device)}
                    >
                      <ShieldAlert className="mr-2 h-4 w-4" />
                      Suspend Device
                    </DropdownMenuItem>
                  )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  if (isAggregatorAdmin) {
    return (
      <Navigate
        to="/devices/requests"
        replace
      />
    );
  }

  return (
    <>
      <div className="space-y-6">
        <PageHeader
          title="Devices"
          description={individual ? "Monitor the trackers on your vehicles, their status, signal health and last-seen times." : "Monitor the trackers in your fleet, their status, signal health and last-seen times."}
          align="start"
        />
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map(k => (
            <div
              key={k.label}
              className="rounded-2xl surface-sleek text-card-foreground"
            >
              <div className="p-4">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-lg shrink-0",
                    k.bg,
                  )}
                  >
                    <k.icon className={cn(
                      "h-5 w-5",
                      k.tone,
                    )}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-muted-foreground truncate">{k.label}</p>
                    {kpiPending
                      ? <Skeleton className="mt-1 h-7 w-12" />
                      : (
                          <p className={cn(
                            "text-xl font-bold mt-1 truncate",
                            k.tone,
                          )}
                          >
                            {k.value ?? "-"}
                          </p>
                        )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        {devicesSummaryQuery.isError && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
            <span className="text-destructive">Couldn&apos;t load the device counts.</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => devicesSummaryQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        )}

        <div className="rounded-2xl surface-sleek text-card-foreground">
          <div className="flex flex-col p-6 pb-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
                  <Cpu className="h-5 w-5 text-primary" />
                  Devices
                  {devicesQuery.isLoading ? <Skeleton className="h-4 w-8" /> : ` (${totalDevices.toLocaleString()})`}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">{individual ? "All trackers on your vehicles, monitor lifecycle status, signal health, and last-seen timestamps." : "All trackers in your fleet, monitor lifecycle status, signal health, and last-seen timestamps."}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportDevices}
                disabled={isExporting}
              >
                {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                {isExporting ? "Exporting..." : "Export Data"}
              </Button>
            </div>
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by IMEI, manufacturer, model..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select
                value={statusFilter}
                onValueChange={value => setStatusFilter(value as typeof statusFilter)}
              >
                <SelectTrigger className="w-full sm:w-[170px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="offline">Offline</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                </SelectContent>
              </Select>
              <Popover
                open={isFilterOpen}
                onOpenChange={(open) => {
                  setIsFilterOpen(open);
                  if (open) {
                    setDraftManufacturers(manufacturerFilters);
                    setDraftLastSeen(lastSeenFilters);
                  }
                }}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="relative"
                  >
                    <SlidersHorizontal className="h-4 w-4 mr-2" />
                    Filter
                    {(manufacturerFilters.length > 0 || lastSeenFilters.length > 0) && (
                      <Badge
                        variant="secondary"
                        className="ml-2 h-5 px-1.5 text-[10px]"
                      >
                        {manufacturerFilters.length + lastSeenFilters.length}
                      </Badge>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  sideOffset={8}
                  className="w-80 p-3 rounded-xl space-y-3 max-h-[70vh] overflow-y-auto"
                >
                  <h4 className="text-xs font-medium text-foreground px-0.5">Only show devices by...</h4>
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium">Manufacturer</p>
                    <div className="space-y-1.5 pl-0.5">
                      {manufacturers.map(m => (
                        <label
                          key={m}
                          className="flex items-center gap-2 cursor-pointer select-none"
                        >
                          <Checkbox
                            checked={draftManufacturers.includes(m)}
                            onCheckedChange={c => setDraftManufacturers(prev => toggle(
                              prev,
                              m,
                              Boolean(c),
                            ))}
                            className="h-3.5 w-3.5"
                          />
                          <span className="text-xs">{m}</span>
                        </label>
                      ))}
                      {manufacturers.length === 0 && (
                        <p className="text-xs text-muted-foreground">No manufacturers</p>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5 pt-2 border-t border-border">
                    <p className="text-xs font-medium">Last Seen</p>
                    <div className="space-y-1.5 pl-0.5">
                      {LAST_SEEN_OPTIONS.map(opt => (
                        <label
                          key={opt.v}
                          className="flex items-center gap-2 cursor-pointer select-none"
                        >
                          <Checkbox
                            checked={draftLastSeen.includes(opt.v)}
                            onCheckedChange={c => setDraftLastSeen(prev => toggle(
                              prev,
                              opt.v,
                              Boolean(c),
                            ))}
                            className="h-3.5 w-3.5"
                          />
                          <span className="text-xs">{opt.l}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2 pt-2 border-t border-border">
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        setManufacturerFilters(draftManufacturers);
                        setLastSeenFilters(draftLastSeen);
                        setIsFilterOpen(false);
                      }}
                    >
                      Apply
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        setManufacturerFilters([]);
                        setLastSeenFilters([]);
                        setIsFilterOpen(false);
                      }}
                    >
                      Show All
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </div>
          <div className="p-6 pt-0">
            <div className="overflow-x-auto">
              <DataTable
                columns={deviceColumns}
                data={devices}
                pagination={pagination(totalDevices)}
                isLoading={devicesQuery.isLoading}
                isError={devicesQuery.isError}
                errorMessage={devicesQuery.error?.message}
                onRetry={() => void devicesQuery.refetch()}
                rowClassName={() => "group transition-colors hover:bg-secondary/30"}
                hasActiveFilters={!!searchQuery || statusFilter !== "all" || manufacturerFilters.length > 0 || lastSeenFilters.length > 0}
                emptyState={(
                  <div className="flex flex-col items-center justify-center py-4 text-center">
                    <Cpu className="h-12 w-12 text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium text-foreground">No devices found</h3>
                    <p className="text-sm text-muted-foreground mt-1">Request your first device to get started</p>
                  </div>
                )}
                filteredEmptyState={(
                  <div className="flex flex-col items-center justify-center py-4 text-center">
                    <Cpu className="h-12 w-12 text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium text-foreground">No devices found</h3>
                    <p className="text-sm text-muted-foreground mt-1">Try adjusting your filters</p>
                  </div>
                )}
              />
            </div>
          </div>
        </div>
      </div>

      <DeviceFormDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        onSubmit={handleEditDevice}
        title="Edit Device"
        device={selectedDevice ? toIoTDevice(selectedDevice) : undefined}
        isSubmitting={updateDevice.isPending}
      />

      <AlertDialog
        open={Boolean(devicePendingSuspend)}
        onOpenChange={(open) => {
          if (!open && !isSuspendPending)
            setDevicePendingSuspend(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Suspend this device?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to suspend this device? Device
              {" "}
              {devicePendingSuspend?.imei || devicePendingSuspend?.id}
              {" "}
              will be released from its assigned vehicle and stay inactive until you reinstate it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSuspendPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={isSuspendPending}
              onClick={(event) => {
                event.preventDefault();
                if (devicePendingSuspend) {
                  setSuspended(
                    devicePendingSuspend,
                    true,
                  );
                }
              }}
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={!!firmwareDevice}
        onOpenChange={(open) => {
          if (!open) {
            setFirmwareDevice(null);
            setFirmwareVersion("");
          }
        }}
      >
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Update Firmware</DialogTitle>
            <DialogDescription>
              Set the firmware version for
              {" "}
              {firmwareDevice?.manufacturer}
              {" "}
              {firmwareDevice?.model}
              .
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label
              htmlFor="firmware-version"
              required
            >
              Firmware Version
            </Label>
            <Input
              id="firmware-version"
              value={firmwareVersion}
              onChange={event => setFirmwareVersion(event.target.value)}
              placeholder="e.g. 3.28.07"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setFirmwareDevice(null);
                setFirmwareVersion("");
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleUpdateFirmware}
              disabled={updateFirmware.isPending}
            >
              {updateFirmware.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
              Update Firmware
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {detailDevice && (
        <DeviceDetailsSheet
          open={isDetailsOpen}
          onOpenChange={setIsDetailsOpen}
          device={toIoTDevice(detailDevice)}
          provisioning={detailDevice}
          vehicle={detailVehicle
            ? {
                id: detailVehicle.id,
                vin: detailVehicle.vin,
                registrationNumber: detailVehicle.registrationNumber,
                make: detailVehicle.make,
                model: detailVehicle.model,
                year: detailVehicle.year,
                type: detailVehicle.type as VehicleType,
                status: detailVehicle.status,
                capacity: detailVehicle.capacity || 0,
                currentDriver: detailVehicle.assignedDriverName ?? undefined,
              }
            : undefined}
          sim={detailSim
            ? {
                id: detailSim.id,
                iccid: detailSim.iccid,
                imsi: detailSim.imsi,
                mobileNumber: detailSim.mobileNumber,
                networkOperator: detailSim.operator,
                status: detailSim.status as SIMCard["status"],
                dataUsage: detailSim.dataUsedGb ?? 0,
                dataLimit: detailSim.dataLimitGb ?? 0,
                deviceId: detailSim.assignedDevice?.id,
                simType: detailSim.simType,
                simStatus: detailSim.status,
              }
            : null}
          onUpdateFirmware={() => {
            setFirmwareDevice(detailDevice);
            setFirmwareVersion(detailDevice.firmwareVersion || "");
          }}
        />
      )}
    </>
  );
}
