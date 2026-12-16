import type { FleetDevice } from "@truckmoov/api/fleet";
import type { DeviceHealth } from "@truckmoov/api/tracking";
import type { DeviceHealthStatus } from "./DeviceHealthBadge";
import type {
  IoTDevice, SIMCard, Vehicle,
} from "@/types";
import {
  useDeviceConnectivity,
  useDeviceFirmware,
  useDeviceOverview,
  useDeviceTelemetry,
} from "@truckmoov/api/tracking";
import {
  formatRelative, formatTime, formatWithPattern,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Activity,
  Battery,
  Clock,
  Cpu,
  Database,
  RefreshCw,
  Settings,
  Signal,
  Truck,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Progress } from "@/components/shadcn/progress";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { cn } from "@/lib/utils";
import { DeviceProvisionBadge } from "./DeviceProvisionBadge";

type ExtendedDevice = {
  health_status?: DeviceHealthStatus | null;
  expected_heartbeat_seconds?: number;
  online_threshold_seconds?: number;
  offline_threshold_seconds?: number;
  last_health_check_at?: string | null;
  last_status_change_at?: string | null;
  last_seen?: string | null;
  lifecycle_status?: string;
} & IoTDevice;

type DeviceDetailsSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  device: ExtendedDevice | null;
  vehicle?: Vehicle | null;
  sim?: (SIMCard & {
    simType?: string | null; simStatus?: string | null;
  }) | null;
  provisioning?: Pick<FleetDevice, "provisionStatus" | "provisionAttempts" | "provisionNextAttemptAt" | "provisionError"> | null;
  /** Opens the shared firmware-version dialog from the page. */
  onUpdateFirmware?: () => void;
};

const healthTone: Record<DeviceHealth, string> = {
  online: "text-success",
  degraded: "text-warning",
  offline: "text-destructive",
  unknown: "text-muted-foreground",
};

/** Five-minute averages: 288 points that cover the whole 24h. */
const TELEMETRY_BUCKET_SECONDS = 300;

function qualityTone(pct: number) {
  return pct >= 90 ? "text-success" : pct >= 50 ? "text-warning" : "text-destructive";
}

function healthLabel(health: DeviceHealth) {
  return health === "degraded" ? "Offline" : health === "unknown" ? "Unknown" : health === "online" ? "Online" : "Offline";
}

function formatSeconds(seconds: number | null | undefined) {
  if (seconds == null)
    return "-";
  if (seconds < 60)
    return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  return rem ? `${mins}m ${rem}s` : `${mins}m`;
}

export function DeviceDetailsSheet({
  open,
  onOpenChange,
  device,
  vehicle,
  sim,
  provisioning,
  onUpdateFirmware,
}: DeviceDetailsSheetProps) {
  const individual = useIsOwnerOperatorAccount();
  const deviceId = device?.id ?? "";
  const overviewQuery = useDeviceOverview(deviceId);
  const connectivityQuery = useDeviceConnectivity(deviceId);
  const telemetryQuery = useDeviceTelemetry(
    deviceId,
    undefined,
    TELEMETRY_BUCKET_SECONDS,
  );
  const firmwareQuery = useDeviceFirmware(deviceId);

  if (!device)
    return null;

  const overview = overviewQuery.data;
  const connectivity = connectivityQuery.data;
  const telemetry = telemetryQuery.data;
  const firmware = firmwareQuery.data;

  const health: DeviceHealth = overview?.health ?? connectivity?.health ?? "unknown";
  const lastSeen = device.last_seen ?? (device.lastSeen?.toISOString() ?? null);
  const signalStrength = device.signalStrength;
  const batteryLevel = device.batteryLevel;
  const averageIntervalSeconds = telemetry?.aggregates_24h?.avg_interval_seconds ?? null;

  const chartData = (telemetry?.history ?? [])
    .slice()
    .sort((a, b) => new Date(a.observed_at).getTime() - new Date(b.observed_at).getTime())
    .map(p => ({
      time: formatTime(p.observed_at),
      signal: p.signal_strength,
      battery: p.battery_level,
    }));

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className={cn(
              "flex h-12 w-12 items-center justify-center rounded-xl",
              health === "online" ? "bg-success/10" : "bg-secondary",
            )}
            >
              <Cpu className={cn(
                "h-6 w-6",
                healthTone[health],
              )}
              />
            </div>
            <div>
              <span className="block">
                {device.manufacturer}
                {" "}
                {device.model}
              </span>
              <span className="text-sm font-normal text-muted-foreground font-mono">
                IMEI:
                {" "}
                {device.imei}
              </span>
            </div>
          </DialogTitle>
          <DialogDescription className="sr-only">Device details and telemetry</DialogDescription>
          {provisioning && <DeviceProvisionBadge device={provisioning} />}
        </DialogHeader>

        <div className="mt-6">
          <Tabs
            defaultValue="overview"
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="connectivity">Connectivity &amp; Telemetry</TabsTrigger>
              <TabsTrigger value="telemetry">Signal &amp; Data</TabsTrigger>
              <TabsTrigger value="firmware">Firmware</TabsTrigger>
            </TabsList>

            {/* ─── Overview ─────────────────────────────────────────────── */}
            <TabsContent
              value="overview"
              className="mt-4 space-y-4"
            >
              <Card>
                <CardContent className="p-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Status</p>
                      <Badge
                        variant="outline"
                        className={cn(
                          "mt-1",
                          healthTone[health],
                        )}
                      >
                        {healthLabel(health)}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Last Seen</p>
                      <p className="text-sm font-medium mt-1">
                        {lastSeen ? formatRelative(lastSeen) : "Never"}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Device Health</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {signalStrength == null
                    ? (
                        <div className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <Signal className="h-4 w-4 text-muted-foreground" />
                            <span>Signal Strength</span>
                          </div>
                          <span className="text-muted-foreground">-</span>
                        </div>
                      )
                    : (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <div className="flex items-center gap-2">
                              <Signal className="h-4 w-4 text-muted-foreground" />
                              <span>Signal Strength</span>
                            </div>
                            <span className={cn(
                              "font-medium",
                              signalStrength > 70
                                ? "text-success"
                                : signalStrength > 40 ? "text-warning" : "text-destructive",
                            )}
                            >
                              {signalStrength}
                              %
                            </span>
                          </div>
                          <Progress
                            value={signalStrength}
                            className="h-2"
                          />
                        </div>
                      )}
                  {batteryLevel == null
                    ? (
                        <div className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <Battery className="h-4 w-4 text-muted-foreground" />
                            <span>Battery Level</span>
                          </div>
                          <span className="text-muted-foreground">-</span>
                        </div>
                      )
                    : (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <div className="flex items-center gap-2">
                              <Battery className="h-4 w-4 text-muted-foreground" />
                              <span>Battery Level</span>
                            </div>
                            <span className={cn(
                              "font-medium",
                              batteryLevel > 50
                                ? "text-success"
                                : batteryLevel > 20 ? "text-warning" : "text-destructive",
                            )}
                            >
                              {batteryLevel}
                              %
                            </span>
                          </div>
                          <Progress
                            value={batteryLevel}
                            className="h-2"
                          />
                        </div>
                      )}
                  {(signalStrength == null || batteryLevel == null) && (
                    <p className="text-xs text-muted-foreground">&quot;-&quot; means this tracker does not report the value.</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Truck className="h-4 w-4 text-primary" />
                    Assigned Vehicle
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {vehicle
                    ? (
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                            <Truck className="h-5 w-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium">{vehicle.registrationNumber}</p>
                            <p className="text-xs text-muted-foreground">
                              {[
                                vehicle.make,
                                vehicle.model,
                                vehicle.type ? `· ${vehicle.type}` : null,
                              ].filter(Boolean).join(" ")}
                            </p>
                            {!individual && vehicle.currentDriver && (
                              <p className="mt-2 flex items-center justify-between gap-3 text-xs">
                                <span className="text-muted-foreground">Assigned Driver</span>
                                <span className="font-medium text-foreground">{vehicle.currentDriver}</span>
                              </p>
                            )}
                          </div>
                        </div>
                      )
                    : (
                        <p className="text-sm text-muted-foreground">No vehicle assigned</p>
                      )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Wifi className="h-4 w-4 text-primary" />
                    SIM Card
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {sim
                    ? (
                        <div className="space-y-2">
                          {[
                            [
                              "ICCID",
                              sim.iccid,
                            ],
                            [
                              "Phone Number",
                              sim.mobileNumber,
                            ],
                            [
                              "IMSI",
                              sim.imsi,
                            ],
                            [
                              "Carrier",
                              sim.networkOperator,
                            ],
                            [
                              "Data Usage",
                              `${Number(sim.dataUsage ?? 0).toFixed(2)} / ${Number(sim.dataLimit ?? 0).toFixed(2)} GB`,
                            ],
                            [
                              "SIM Status",
                              sim.simStatus ?? sim.status,
                            ],
                            [
                              "SIM Type",
                              sim.simType,
                            ],
                          ].map(([
                            label,
                            value,
                          ]) => value
                            ? (
                                <div
                                  key={label}
                                  className="flex justify-between gap-4 text-sm"
                                >
                                  <span className="text-muted-foreground">{label}</span>
                                  <span className="truncate text-right font-medium">{value}</span>
                                </div>
                              )
                            : null)}
                        </div>
                      )
                    : (
                        <p className="text-sm text-muted-foreground">No SIM assigned</p>
                      )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* ─── Connectivity ─────────────────────────────────────────── */}
            <TabsContent
              value="connectivity"
              className="mt-4"
            >
              {connectivityQuery.isLoading ? (
                <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Loading connectivity…</CardContent></Card>
              ) : !connectivity ? (
                <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No connectivity data available.</CardContent></Card>
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <Activity className="h-4 w-4 text-primary" />
                      Connectivity &amp; Telemetry
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div>
                      <p className="text-sm font-medium mb-2">Connection Status</p>
                      <Badge
                        variant="outline"
                        className={cn(
                          "gap-1.5 capitalize",
                          healthTone[connectivity.health],
                        )}
                      >
                        {connectivity.health === "online" ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                        {connectivity.health ? healthLabel(connectivity.health) : "-"}
                      </Badge>
                      {connectivity.health === "offline" && (
                        <p className="mt-3 text-sm text-muted-foreground">
                          No telemetry received beyond offline threshold. Check device connectivity.
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-4 border-t pt-4">
                      <div>
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />
                          {" "}
                          Last Telemetry
                        </p>
                        <p className="text-sm font-medium mt-1">
                          {lastSeen
                            ? formatRelative(lastSeen)
                            : "Never"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Activity className="h-3.5 w-3.5" />
                          {" "}
                          {connectivity.last_health_check?.result ? `${healthLabel(connectivity.last_health_check.result)} since` : "Status since"}
                        </p>
                        <p className="text-sm font-medium mt-1">
                          {connectivity.last_health_check?.at
                            ? `${connectivity.last_health_check.at_least ? "at least " : ""}${formatRelative(connectivity.last_health_check.at)}`
                            : "-"}
                        </p>
                      </div>
                    </div>

                    <div className="border-t pt-4">
                      <p className="text-xs text-muted-foreground mb-3">Heartbeat Configuration</p>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="rounded-lg bg-secondary/50 p-3 text-center">
                          <p className="text-xs text-muted-foreground">Expected every</p>
                          <p className="text-sm font-semibold mt-1">
                            {formatSeconds(connectivity.heartbeat?.expected_interval_seconds)}
                          </p>
                        </div>
                        <div className="rounded-lg bg-warning/10 p-3 text-center">
                          <p className="text-xs text-warning">Online ≤</p>
                          <p className="text-sm font-semibold mt-1 text-warning">
                            {formatSeconds(connectivity.heartbeat?.online_threshold_seconds)}
                          </p>
                        </div>
                        <div className="rounded-lg bg-destructive/10 p-3 text-center">
                          <p className="text-xs text-destructive">Offline &gt;</p>
                          <p className="text-sm font-semibold mt-1 text-destructive">
                            {formatSeconds(connectivity.heartbeat?.offline_threshold_seconds)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* ─── Telemetry ────────────────────────────────────────────── */}
            <TabsContent
              value="telemetry"
              className="mt-4 space-y-4"
            >
              {telemetryQuery.isLoading
                ? (
                    <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Loading telemetry…</CardContent></Card>
                  )
                : !telemetry
                    ? (
                        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No telemetry data available.</CardContent></Card>
                      )
                    : (
                        <>
                          <Card>
                            <CardHeader>
                              <CardTitle className="text-sm font-medium flex items-center gap-2">
                                <Activity className="h-4 w-4 text-primary" />
                                Signal &amp; Battery (24h)
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              {chartData.length === 0
                                ? (
                                    <p className="py-8 text-center text-sm text-muted-foreground">No telemetry history in the last 24h.</p>
                                  )
                                : (
                                    <ResponsiveContainer
                                      width="100%"
                                      height={240}
                                    >
                                      <LineChart data={chartData}>
                                        <CartesianGrid
                                          strokeDasharray="3 3"
                                          stroke="hsl(var(--border))"
                                        />
                                        <XAxis
                                          dataKey="time"
                                          stroke="hsl(var(--muted-foreground))"
                                          fontSize={12}
                                        />
                                        <YAxis
                                          domain={[
                                            0,
                                            100,
                                          ]}
                                          stroke="hsl(var(--muted-foreground))"
                                          fontSize={12}
                                        />
                                        <Tooltip
                                          contentStyle={{
                                            background: "hsl(var(--card))",
                                            border: "1px solid hsl(var(--border))",
                                            borderRadius: 8,
                                            fontSize: 12,
                                          }}
                                        />
                                        <Legend />
                                        <Line
                                          type="monotone"
                                          dataKey="signal"
                                          name="Signal"
                                          stroke="hsl(var(--warning))"
                                          strokeWidth={2}
                                          dot={false}
                                          connectNulls
                                        />
                                        <Line
                                          type="monotone"
                                          dataKey="battery"
                                          name="Battery"
                                          stroke="hsl(var(--success))"
                                          strokeWidth={2}
                                          dot={false}
                                          connectNulls
                                        />
                                      </LineChart>
                                    </ResponsiveContainer>
                                  )}
                            </CardContent>
                          </Card>

                          <Card>
                            <CardHeader>
                              <CardTitle className="text-sm font-medium flex items-center gap-2">
                                <Database className="h-4 w-4 text-primary" />
                                Data Transmission
                              </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                              <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Records (last 24h)</span>
                                <span className="font-medium">{telemetry.aggregates_24h.sample_count.toLocaleString()}</span>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Avg. Interval</span>
                                <span className="font-medium">{formatSeconds(averageIntervalSeconds)}</span>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Data Quality</span>
                                <span className={cn(
                                  "font-medium",
                                  qualityTone(telemetry.aggregates_24h.data_quality_pct),
                                )}
                                >
                                  {telemetry.aggregates_24h.data_quality_pct}
                                  %
                                </span>
                              </div>
                            </CardContent>
                          </Card>
                        </>
                      )}
            </TabsContent>

            {/* ─── Firmware ─────────────────────────────────────────────── */}
            <TabsContent
              value="firmware"
              className="mt-4 space-y-4"
            >
              <Card>
                <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Settings className="h-4 w-4 text-primary" />
                    Current Configuration
                  </CardTitle>
                  {onUpdateFirmware && (
                    <Button
                      size="sm"
                      onClick={onUpdateFirmware}
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Update Firmware
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Firmware Version</span>
                    <span className="font-mono">{firmware?.current_version || device.firmwareVersion || "Unknown"}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Reporting Interval</span>
                    <span className="font-medium">{formatSeconds(firmware?.reporting_interval_seconds ?? connectivity?.reporting_interval_seconds)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Protocol</span>
                    <span className="font-medium uppercase">{firmware?.protocol || "-"}</span>
                  </div>
                  {connectivity && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Status Timeout</span>
                      <span className="font-medium">{formatSeconds(connectivity.status_timeout_seconds)}</span>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 text-primary" />
                    Firmware History
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {firmwareQuery.isLoading
                    ? (
                        <p className="text-sm text-muted-foreground">Loading firmware history…</p>
                      )
                    : !firmware?.history?.length
                        ? (
                            <p className="text-sm text-muted-foreground">No firmware history available.</p>
                          )
                        : (
                            firmware.history.map((entry) => {
                              const isCurrent = entry.version === (firmware.current_version ?? device.firmwareVersion);
                              const seenAt = entry.last_seen || entry.first_seen;
                              return (
                                <div
                                  key={`${entry.version}-${seenAt ?? "unknown"}`}
                                  className={cn(
                                    "flex items-center justify-between rounded-lg border p-3",
                                    isCurrent && "border-primary/50 bg-primary/5",
                                  )}
                                >
                                  <div>
                                    <p className="text-sm font-mono">{entry.version}</p>
                                    {seenAt && (
                                      <p className="text-xs text-muted-foreground">
                                        {formatWithPattern(
                                          seenAt,
                                          "MMMM do, yyyy",
                                        )}
                                      </p>
                                    )}
                                  </div>
                                  {isCurrent && <Badge className="bg-primary hover:bg-primary">Current</Badge>}
                                </div>
                              );
                            })
                          )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
