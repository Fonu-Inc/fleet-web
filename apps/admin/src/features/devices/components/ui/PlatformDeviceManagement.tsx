import type { ColumnDef } from "@tanstack/react-table";
import type {
  SystemDevicesQuery, SystemSimItem,
} from "@truckmoov/api/auth";
import type { PlatformDevice } from "./management/deviceStatus";
import type { FilterDraft } from "@/components/shadcn/platform-filter-popover";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  getSystemDeviceManufacturersQueryOptions,
  getSystemDevicesExportQueryOptions,
  getSystemDevicesQueryOptions,
  getSystemSimsQueryOptions,
  getSystemTenantsQueryOptions,
  useReinstateSystemDevice,
  useSuspendSystemDevice,
} from "@truckmoov/api/auth";
import { downloadBlob } from "@truckmoov/app-core/utils/general-utils";
import { formatWithPattern } from "@truckmoov/app-core/utils/time-utils";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  Ban,
  Building2,
  CheckCircle,
  CircleCheck,
  CirclePause,
  CircleX,
  Cpu,
  Download,
  Eye,
  MoreHorizontal,
  Pencil,
  Radio,
  Search,
  Signal,
  SignalLow,
  SignalZero,
  XCircle,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { Input } from "@/components/shadcn/input";
import {
  buildEmptyDraft,
  PlatformFilterPopover,
} from "@/components/shadcn/platform-filter-popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { useDebouncedValue } from "@/features/communications/useDebouncedValue";
import { cn } from "@/lib/utils";
import { PageActions } from "@/shared/components/layout/PageTitle";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { statusToneClass } from "@/shared/utils/statusTone";
import { DeviceDetailSheet } from "./management/DeviceDetailSheet";
import {
  assignedDeviceStatus,
  deviceStatusOptions,
  formatLastSeen,
  LAST_SEEN_DAYS,
  provisionFailureMessage,
  statusLabels,
} from "./management/deviceStatus";
import { EditDeviceDialog } from "./management/EditDeviceDialog";
import { SendTestTelemetryDialog } from "./management/SendTestTelemetryDialog";

// A testing aid the API refuses outside test environments, so production builds leave it out.
const TEST_TELEMETRY = import.meta.env.DEV || import.meta.env.VITE_TEST_TELEMETRY === "true";

// The design app's Assigned Devices lists only devices assigned to tenants.
const SCOPE = "assigned";

const ONLINE_STATUSES = [
  "active",
  "assigned",
  "verified_online",
  "assignable",
];

function getSignalIcon(strength: number | null, status: string) {
  // Only show signal for active/online devices
  if (!ONLINE_STATUSES.includes(status) || !strength) {
    return <SignalZero className="h-4 w-4 text-muted-foreground" />;
  }
  if (strength >= 70)
    return <Signal className="h-4 w-4 text-success" />;
  if (strength >= 30)
    return <SignalLow className="h-4 w-4 text-warning" />;
  return <SignalZero className="h-4 w-4 text-destructive" />;
}

export function PlatformDeviceManagement() {
  const queryClient = useQueryClient();
  const tenantsQuery = useQuery(getSystemTenantsQueryOptions());
  const manufacturersQuery = useQuery(getSystemDeviceManufacturersQueryOptions("all"));
  const suspendMutation = useSuspendSystemDevice();
  const reinstateMutation = useReinstateSystemDevice();

  const [
    searchQuery,
    setSearchQuery,
  ] = useState("");
  const [
    statusFilter,
    setStatusFilter,
  ] = useState("all");
  const [
    filterDraft,
    setFilterDraft,
  ] = useState<FilterDraft>({
    lastSeen: { enabled: false },
    tenant: { enabled: false },
    manufacturer: { enabled: false },
  });
  const [
    selectedDevice,
    setSelectedDevice,
  ] = useState<PlatformDevice | null>(null);
  const [
    showDetailsSheet,
    setShowDetailsSheet,
  ] = useState(false);
  const [
    editingDevice,
    setEditingDevice,
  ] = useState<PlatformDevice | null>(null);
  const [
    telemetryOpen,
    setTelemetryOpen,
  ] = useState(false);
  const [
    isExporting,
    setIsExporting,
  ] = useState(false);

  const debouncedSearch = useDebouncedValue(
    searchQuery.trim(),
    300,
  );
  const tenantId = filterDraft.tenant?.enabled ? filterDraft.tenant.value : undefined;
  const manufacturer = filterDraft.manufacturer?.enabled ? filterDraft.manufacturer.value : undefined;
  const lastSeen = filterDraft.lastSeen?.enabled && filterDraft.lastSeen.value ? LAST_SEEN_DAYS[filterDraft.lastSeen.value] : undefined;
  // The API has no Suspended bucket: Suspended filters on the lifecycle state, Active and Inactive on the bucket.
  // ponytail: nor a failed-registration filter, so Failed loads one wide page and filters it here.
  const failedOnly = statusFilter === "failed";
  const filters: NonNullable<SystemDevicesQuery["params"]> = {
    scope: SCOPE,
    search: debouncedSearch || undefined,
    bucket: statusFilter === "active" || statusFilter === "inactive" ? statusFilter : undefined,
    lifecycleStatus: statusFilter === "suspended" ? "suspended" : undefined,
    tenantId,
    manufacturer,
    lastSeenDays: lastSeen,
    hideFaulty: true,
  };
  const {
    page: serverPage, pageSize, pagination, setPage,
  } = useServerPagination(
    [
      debouncedSearch,
      statusFilter,
      tenantId,
      manufacturer,
      lastSeen,
    ],
    50,
  );
  const page = failedOnly ? 1 : serverPage;
  const devicesQuery = useQuery({
    ...getSystemDevicesQueryOptions({
      params: {
        ...filters,
        page,
        limit: failedOnly ? 100 : pageSize,
      },
    }),
    placeholderData: keepPreviousData,
  });

  const loaded = devicesQuery.data?.data.items ?? [];
  const devices = failedOnly ? loaded.filter(d => assignedDeviceStatus(d) === "failed") : loaded;
  const deviceIds = devices.map(d => d.id).join(",");
  const simsQuery = useQuery({
    ...getSystemSimsQueryOptions({
      params: {
        deviceIds,
        limit: 100,
      },
    }),
    enabled: deviceIds !== "",
    placeholderData: keepPreviousData,
  });
  // Placeholder data is the previous page's SIMs, so it can't answer for the current devices.
  const simsLoading = simsQuery.isFetching || simsQuery.isPlaceholderData;
  const stats = devicesQuery.data?.data.summary;
  // The list summary has no Suspended count, so it comes from the total of a suspended-only query.
  const suspendedQuery = useQuery(getSystemDevicesQueryOptions({
    params: {
      scope: SCOPE,
      lifecycleStatus: "suspended",
      hideFaulty: true,
      page: 1,
      limit: 1,
    },
  }));
  const suspendedCount = suspendedQuery.data?.data.total;
  // Without the suspended count, Inactive falls back to the server's own inactive bucket.
  const kpis = stats && !suspendedQuery.isLoading
    ? {
        all: stats.all,
        active: stats.active,
        inactive: suspendedCount === undefined
          ? stats.inactive
          : Math.max(
              0,
              stats.all - stats.active - suspendedCount,
            ),
        suspended: suspendedCount ?? "-",
      }
    : undefined;
  const total = devicesQuery.data?.data.total ?? 0;
  // Last row of the last page was removed: step back to the last valid page.
  useEffect(
    () => {
      if (!failedOnly && devices.length === 0 && total > 0 && page > 1) {
        setPage(Math.max(
          1,
          Math.ceil(total / pageSize),
        ));
      }
    },
    [
      failedOnly,
      devices.length,
      total,
      page,
      pageSize,
      setPage,
    ],
  );
  const hasActiveFilters = Boolean(debouncedSearch || tenantId || manufacturer || lastSeen || statusFilter !== "all");

  // SIM cards linked to devices (the system links SIMs; admins only view)
  const simByDevice = useMemo(
    () => {
      const map: Record<string, SystemSimItem> = {};
      for (const sim of simsQuery.data?.data?.sims ?? []) {
        if (sim.deviceId)
          map[sim.deviceId] = sim;
      }
      return map;
    },
    [simsQuery.data],
  );

  const handleViewDetails = (device: PlatformDevice) => {
    setSelectedDevice(device);
    setShowDetailsSheet(true);
  };

  const handleSuspend = (device: PlatformDevice) => {
    suspendMutation.mutate(
      { id: device.id },
      {
        onSuccess: () => toast.success("Device suspended"),
        onError: error => toast.error(error.message),
      },
    );
  };

  const handleReactivate = (device: PlatformDevice) => {
    reinstateMutation.mutate(
      { id: device.id },
      {
        onSuccess: () => toast.success("Device reactivated"),
        onError: error => toast.error(error.message),
      },
    );
  };

  const failedCount = stats?.failedProvision;

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const blob = await queryClient.fetchQuery(getSystemDevicesExportQueryOptions({ params: filters }));
      downloadBlob(
        blob as Blob,
        "devices.csv",
      );
    }
    catch {
      toast.error("Export failed");
    }
    finally {
      setIsExporting(false);
    }
  };

  const columns: ColumnDef<PlatformDevice>[] = [
    {
      id: "imei",
      header: "IMEI",
      meta: { className: "min-w-[150px]" },
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <Cpu className="h-5 w-5" />
          </span>
          <span className="font-mono text-sm">{row.original.imei}</span>
        </div>
      ),
    },
    {
      id: "model",
      header: "Manufacturer / Model",
      meta: { className: "min-w-[150px]" },
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.manufacturer}</p>
          {row.original.model && (
            <p className="text-xs text-muted-foreground">{row.original.model}</p>
          )}
        </div>
      ),
    },
    {
      id: "tenant",
      header: "Tenant",
      meta: { className: "min-w-[170px]" },
      cell: ({ row }) => {
        const device = row.original;
        return (
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            {device.tenantId
              ? (
                  <span
                    className="text-sm truncate max-w-[150px]"
                    title={device.tenantName ?? device.tenantId}
                  >
                    {device.tenantName ?? "Unknown tenant"}
                  </span>
                )
              : <span className="text-xs text-muted-foreground">-</span>}
          </div>
        );
      },
    },
    {
      id: "sim",
      header: "SIM Card",
      meta: { className: "min-w-[190px]" },
      cell: ({ row }) => {
        const sim = simByDevice[row.original.id];
        return sim
          ? (
              <p className="text-xs text-muted-foreground">
                {[
                  sim.msisdn,
                  sim.carrier,
                ].filter(Boolean).join(" · ") || "-"}
              </p>
            )
          : <span className="text-xs text-muted-foreground">{simsLoading ? "…" : simsQuery.isError ? "-" : "No SIM linked"}</span>;
      },
    },
    {
      id: "status",
      header: "Status",
      meta: { className: "min-w-[110px]" },
      cell: ({ row }) => {
        const device = row.original;
        const label = statusLabels[assignedDeviceStatus(device)];
        return (
          <Badge
            variant="outline"
            className={cn(
              "rounded-full",
              statusToneClass(label),
            )}
            title={provisionFailureMessage(device) ?? undefined}
          >
            {label}
          </Badge>
        );
      },
    },
    {
      id: "signal",
      header: "Signal",
      meta: { className: "min-w-[90px]" },
      cell: ({ row }) => {
        const device = row.original;
        if (assignedDeviceStatus(device) === "failed") {
          return (
            <span
              className="text-muted-foreground"
              title="Not registered with the tracking network"
            >
              -
            </span>
          );
        }
        return (
          <div className="flex items-center gap-2">
            {getSignalIcon(
              device.signalStrength,
              device.lifecycleStatus || device.operationalStatus,
            )}
            {device.signalStrength !== null && (
              <span className="text-sm">{`${device.signalStrength}%`}</span>
            )}
          </div>
        );
      },
    },
    {
      id: "lastSeen",
      header: "Last Seen",
      meta: { className: "min-w-[110px]" },
      cell: ({ row }) => <span className="text-sm text-muted-foreground">{formatLastSeen(row.original.lastSeen)}</span>,
    },
    {
      id: "assignedAt",
      header: "Date Assigned",
      meta: { className: "min-w-[170px]" },
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {row.original.tenantId && row.original.assignedAt
            ? formatWithPattern(
                row.original.assignedAt,
                "dd/MM/yyyy, HH:mm:ss",
              )
            : "-"}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      meta: { className: "w-[50px]" },
      cell: ({ row }) => {
        const device = row.original;
        const lifecycleStatus = device.lifecycleStatus || device.operationalStatus;
        const isSuspended = device.operationalStatus === "suspended" || lifecycleStatus === "suspended";
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleViewDetails(device)}>
                <Eye className="h-4 w-4 mr-2" />
                View Details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setEditingDevice(device)}>
                <Pencil className="h-4 w-4 mr-2" />
                Edit Details
              </DropdownMenuItem>
              {device.tenantId && (
                isSuspended
                  ? (
                      <DropdownMenuItem
                        className="text-success"
                        disabled={reinstateMutation.isPending}
                        onClick={() => handleReactivate(device)}
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Reactivate
                      </DropdownMenuItem>
                    )
                  : (
                      <DropdownMenuItem
                        className="text-warning"
                        disabled={suspendMutation.isPending}
                        onClick={() => handleSuspend(device)}
                      >
                        <XCircle className="h-4 w-4 mr-2" />
                        Suspend Device
                      </DropdownMenuItem>
                    )
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {TEST_TELEMETRY && (
        <PageActions>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setTelemetryOpen(true)}
          >
            <Radio className="h-4 w-4 mr-2" />
            Send test telemetry
          </Button>
        </PageActions>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiTile
          label="All Devices"
          value={kpis?.all ?? 0}
          icon={Cpu}
          loading={!kpis}
        />
        <KpiTile
          label="Active"
          value={kpis?.active ?? 0}
          icon={CircleCheck}
          tone="success"
          loading={!kpis}
        />
        <KpiTile
          label="Inactive"
          value={kpis?.inactive ?? 0}
          icon={CirclePause}
          tone="warning"
          loading={!kpis}
        />
        <KpiTile
          label="Suspended"
          value={kpis?.suspended ?? 0}
          icon={Ban}
          tone="warning"
          loading={!kpis}
        />
        <KpiTile
          label="Failed"
          value={failedCount ?? 0}
          icon={CircleX}
          tone="warning"
          loading={!kpis}
        />
      </div>
      <div className="rounded-2xl surface-sleek text-card-foreground min-w-0">
        <div className="flex flex-col space-y-1.5 p-6 pb-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
                <Cpu className="h-5 w-5 text-primary" />
                Assigned Devices
              </h3>
              <p className="text-sm text-muted-foreground">
                Devices that have been assigned to tenants across the platform
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExport}
                disabled={isExporting}
                className="bg-transparent border-input"
              >
                <Download className="h-4 w-4 mr-2" />
                Export Data
              </Button>
            </div>
          </div>
        </div>
        <div className="p-6 pt-0">
          <div className="flex flex-col gap-4 md:flex-row md:items-center mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by ID, IMEI, or tenant..."
                className="pl-10"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={setStatusFilter}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                {deviceStatusOptions.map(s => (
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
              fields={[
                {
                  key: "lastSeen",
                  label: "Last Seen",
                  type: "select",
                  options: [
                    {
                      value: "7d", label: "Last 7 days",
                    },
                    {
                      value: "30d", label: "Last 30 days",
                    },
                    {
                      value: "90d", label: "Last 90 days",
                    },
                  ],
                },
                {
                  key: "tenant",
                  label: "Tenant",
                  type: "select",
                  options: (tenantsQuery.data?.data.tenants ?? [])
                    .map(t => ({
                      value: t.id, label: t.name,
                    }))
                    .sort((a, b) => a.label.localeCompare(b.label)),
                },
                {
                  key: "manufacturer",
                  label: "Manufacturer",
                  type: "select",
                  options: (manufacturersQuery.data?.data.manufacturers ?? [])
                    .map(m => ({
                      value: m.manufacturer, label: m.manufacturer,
                    })),
                },
              ]}
              value={filterDraft}
              onApply={setFilterDraft}
              onReset={() => setFilterDraft(buildEmptyDraft([]))}
            />
          </div>

          {devicesQuery.isError && devicesQuery.data && (
            <p className="mb-3 text-sm text-destructive">
              Unable to refresh devices.
              {" "}
              <Button
                variant="link"
                className="h-auto p-0"
                onClick={() => devicesQuery.refetch()}
              >
                Try again
              </Button>
            </p>
          )}
          <div className={`rounded-lg border overflow-x-auto transition-opacity ${devicesQuery.isPlaceholderData ? "opacity-60" : ""}`}>
            <DataTable
              className="min-w-[1150px]"
              columns={columns}
              data={devices}
              isLoading={devicesQuery.isLoading}
              isError={devicesQuery.isError && !devicesQuery.data}
              errorMessage="Unable to load devices."
              onRetry={() => devicesQuery.refetch()}
              hasActiveFilters={hasActiveFilters}
              emptyState="No devices assigned to tenants."
              filteredEmptyState="No devices match your filters."
              pagination={failedOnly ? undefined : pagination(devicesQuery.data?.data.total ?? 0)}
            />
          </div>
        </div>
      </div>

      <DeviceDetailSheet
        device={selectedDevice}
        sim={selectedDevice ? simByDevice[selectedDevice.id] : undefined}
        simLoading={simsLoading}
        simError={simsQuery.isError}
        open={showDetailsSheet}
        onOpenChange={setShowDetailsSheet}
      />
      <EditDeviceDialog
        device={editingDevice}
        open={!!editingDevice}
        onOpenChange={open => !open && setEditingDevice(null)}
      />
      {TEST_TELEMETRY && (
        <SendTestTelemetryDialog
          open={telemetryOpen}
          onOpenChange={setTelemetryOpen}
        />
      )}
    </div>
  );
}
