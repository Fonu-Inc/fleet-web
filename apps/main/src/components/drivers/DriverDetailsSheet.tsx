import type { Driver } from "@/types";
import { useQuery } from "@tanstack/react-query";
import {
  getVehiclesQueryOptions, useDriverConsent, useRequestDriverConsent,
} from "@truckmoov/api/fleet";
import { getInitials } from "@truckmoov/app-core/utils/general-utils";
import {
  daysUntil, formatDate, formatRelative,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Activity, AlertTriangle, Award, Car, Clock,
  CreditCard, Gauge,
  Mail, MessageSquare, Minus, Phone, RotateCcw, Route,
  Shield, Star, TrendingDown, TrendingUp, Truck, User, Zap,
} from "lucide-react";
import { useMemo } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Progress } from "@/components/shadcn/progress";
import { ScrollArea } from "@/components/shadcn/scroll-area";
import { Separator } from "@/components/shadcn/separator";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";

type DriverDetailsSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  driver: Driver | null;
};

const statusColors: Record<string, string> = {
  available: "bg-success/20 text-success border-success/30",
  active: "bg-primary/20 text-primary border-primary/30",
  offline: "bg-muted text-muted-foreground border-muted",
  suspended: "bg-destructive/20 text-destructive border-destructive/30",
};

const commIcons: Record<string, React.ReactNode> = {
  whatsapp: <MessageSquare className="h-4 w-4" />,
  sms: <Phone className="h-4 w-4" />,
  email: <Mail className="h-4 w-4" />,
  voice: <Phone className="h-4 w-4" />,
};

// Score gauge component
function ScoreGauge({
  score, label, size = "md",
}: {
  score: number; label: string; size?: "sm" | "md";
}) {
  const getScoreColor = (s: number) => {
    if (s >= 80)
      return "text-success";
    if (s >= 60)
      return "text-warning";
    return "text-destructive";
  };

  const dimensions = size === "sm" ? "w-14 h-14" : "w-16 h-16 sm:w-20 sm:h-20";
  const textSize = size === "sm" ? "text-sm" : "text-lg";

  return (
    <div className="text-center space-y-1">
      <div className={`relative ${dimensions} mx-auto`}>
        <svg
          className="w-full h-full transform -rotate-90"
          viewBox="0 0 36 36"
        >
          <path
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="text-muted/20"
          />
          <path
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray={`${score}, 100`}
            className={getScoreColor(score)}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`${textSize} font-bold ${getScoreColor(score)}`}>{score}</span>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function normalizeDeviceId(deviceId?: string) {
  if (!deviceId)
    return undefined;

  // Demo data uses dev1/dev2/... but real telemetry uses deterministic UUIDs.
  // Map: dev1 -> d1a1a1a1-0001-4000-8000-000000000001
  const match = /^dev(\d+)$/.exec(deviceId);
  if (!match)
    return deviceId;

  const n = match[1];
  const segment = n.padStart(
    4,
    "0",
  );
  const suffix = n.padStart(
    12,
    "0",
  );
  return `d1a1a1a1-${segment}-4000-8000-${suffix}`;
}

export function DriverDetailsSheet({
  open, onOpenChange, driver,
}: DriverDetailsSheetProps) {
  // TRU-FE-3 § 6 — real consent state; canSend drives what the WhatsApp row shows.
  const consentQuery = useDriverConsent(driver?.id ?? "");
  const consent = consentQuery.data?.data ?? null;
  const requestConsent = useRequestDriverConsent();
  const fleetVehicles = useQuery(getVehiclesQueryOptions()).data?.data ?? [];
  const events: any[] = [];
  const driverScores: any[] = [];

  // Find device ID(s) associated with this driver via their assigned vehicle
  const driverDeviceIds = useMemo(
    () => {
      if (!driver)
        return [];
      // Find vehicles where this driver is assigned
      const assignedVehicles = fleetVehicles.filter(
        v => v.assignedDriverId === driver.id || (driver.currentVehicle && v.id === driver.currentVehicle),
      );

      return assignedVehicles
        .map(v => normalizeDeviceId(v.gpsDevice?.imei))
        .filter(Boolean) as string[];
    },
    [
      driver,
      fleetVehicles,
    ],
  );

  // Get driver-specific data - match by driver_id OR device_id
  const driverScore = useMemo(
    () => {
      return driverScores.find(s =>
        s.driverId === driver?.id
        || driverDeviceIds.includes(s.driverId));
    },
    [
      driverScores,
      driver?.id,
      driverDeviceIds,
    ],
  );

  const driverEvents = useMemo(
    () => {
      return events.filter(e =>
        e.driverId === driver?.id
        || driverDeviceIds.includes(e.deviceId)).slice(
        0,
        10,
      );
    },
    [
      events,
      driver?.id,
      driverDeviceIds,
    ],
  );

  if (!driver)
    return null;

  const daysUntilExpiry = daysUntil(driver.licenseExpiry);
  const licenseWarning = daysUntilExpiry <= 30;

  // Calculate overall behavior score
  const overallBehaviorScore = driverScore?.overallScore ?? 85;

  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case "harsh_braking": return <Car className="h-3 w-3" />;
      case "harsh_acceleration": return <Zap className="h-3 w-3" />;
      case "harsh_cornering": return <RotateCcw className="h-3 w-3" />;
      case "overspeeding": return <Gauge className="h-3 w-3" />;
      default: return <AlertTriangle className="h-3 w-3" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical": return "bg-destructive/10 text-destructive border-destructive/30";
      case "high": return "bg-warning/10 text-warning border-warning/30";
      case "medium": return "bg-primary/10 text-primary border-primary/30";
      default: return "bg-muted text-muted-foreground border-border";
    }
  };

  const getTrendIcon = (trend?: string) => {
    switch (trend) {
      case "improving": return <TrendingUp className="h-4 w-4 text-success" />;
      case "declining": return <TrendingDown className="h-4 w-4 text-destructive" />;
      default: return <Minus className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-card border-border p-6">
        <DialogHeader className="space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 shrink-0 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-2xl font-bold text-primary-foreground">
                {getInitials(driver.name)}
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-xl">{driver.name}</DialogTitle>
                <div className="flex items-center gap-2 mt-1">
                  <Badge className={statusColors[driver.status]}>
                    {driver.status.replace(
                      "_",
                      " ",
                    )}
                  </Badge>
                  <div className="flex items-center gap-1 text-warning">
                    <Star className="h-4 w-4 fill-current" />
                    <span className="text-sm font-medium">{driver.rating.toFixed(1)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Score Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <Card className="bg-muted/30 border-border/50">
              <CardContent className="p-3 text-center">
                <Activity className="h-5 w-5 mx-auto mb-1 text-primary" />
                <p className="text-xl font-bold">{overallBehaviorScore}</p>
                <p className="text-xs text-muted-foreground">Behavior</p>
              </CardContent>
            </Card>
            <Card className="bg-muted/30 border-border/50">
              <CardContent className="p-3 text-center">
                <Shield className="h-5 w-5 mx-auto mb-1 text-success" />
                <p className="text-xl font-bold">{driverScore?.eventBreakdown.harshBraking ?? 0}</p>
                <p className="text-xs text-muted-foreground">Alerts</p>
              </CardContent>
            </Card>
          </div>
        </DialogHeader>

        <Tabs
          defaultValue="overview"
          className="mt-6"
        >
          <TabsList className="grid w-full grid-cols-3 bg-muted/50">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="behavior">Behavior</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          <TabsContent
            value="overview"
            className="space-y-4 mt-4"
          >
            {/* Contact Information */}
            <Card className="bg-muted/30 border-border/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <User className="h-4 w-4 text-primary" />
                  Contact Information
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span>{driver.phone}</span>
                </div>
                {driver.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span>{driver.email}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  {commIcons[driver.communicationPreference]}
                  <span className="capitalize">
                    Preferred:
                    {driver.communicationPreference}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-muted-foreground" />
                  <span>
                    {driver.totalTrips}
                    {" "}
                    total trips
                  </span>
                </div>
                {/* TRU-FE-3 § 6 — WhatsApp opt-in status. Drives from `canSend`; pending is *not* consent. */}
                <div className="col-span-2 flex items-center justify-between rounded-md border border-border/50 bg-background/40 p-2">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs">WhatsApp opt-in</span>
                    {(() => {
                      const state = consent?.whatsapp?.state ?? "unknown";
                      const label = state === "opted_in"
                        ? "Opted In"
                        : state === "pending"
                          ? "Opt-in requested"
                          : state === "opted_out"
                            ? "Opted Out"
                            : "Unknown";
                      const cls = state === "opted_in"
                        ? "bg-success/10 text-success border-success/30"
                        : state === "pending"
                          ? "bg-warning/10 text-warning border-warning/30"
                          : "bg-muted text-muted-foreground border-muted";
                      return (
                        <Badge
                          variant="outline"
                          className={`${cls} text-[10px]`}
                        >
                          {consentQuery.isLoading ? "Checking…" : label}
                        </Badge>
                      );
                    })()}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs"
                    disabled={requestConsent.isPending || !driver?.id}
                    onClick={async () => {
                      if (!driver?.id)
                        return;
                      try {
                        await requestConsent.mutateAsync({
                          id: driver.id, channel: "whatsapp",
                        });
                        toast.success(`Opt-in request sent to ${driver.name}`);
                      }
                      catch (err) {
                        toast.error(err instanceof Error ? err.message : "Failed to send opt-in request");
                      }
                    }}
                  >
                    {requestConsent.isPending ? "Sending…" : "Resend opt-in"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* License Information */}
            <Card className={`border-border/50 ${licenseWarning ? "bg-warning/10 border-warning/30" : "bg-muted/30"}`}>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-primary" />
                  License Information
                  {licenseWarning && <AlertTriangle className="h-4 w-4 text-warning" />}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">License Number</p>
                  <p className="font-medium">{driver.licenseNumber}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Expiry Date</p>
                  <p className={`font-medium ${licenseWarning ? "text-warning" : ""}`}>
                    {formatDate(driver.licenseExpiry)}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-muted-foreground mb-1">Days Until Expiry</p>
                  <div className="flex items-center gap-3">
                    <Progress
                      value={Math.min(
                        100,
                        (daysUntilExpiry / 365) * 100,
                      )}
                      className="flex-1 h-2"
                    />
                    <span className={`text-sm font-medium ${licenseWarning ? "text-warning" : ""}`}>
                      {daysUntilExpiry}
                      {" "}
                      days
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Unified Safety Overview */}
            <Card className="bg-gradient-to-br from-primary/5 to-transparent border-primary/20">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Award className="h-4 w-4 text-primary" />
                  Safety Overview
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <ScoreGauge
                      score={overallBehaviorScore}
                      label="Overall"
                      size="sm"
                    />
                    <div>
                      <p className="font-medium">Behavior Score</p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        {getTrendIcon(driverScore?.trend)}
                        {driverScore?.trend || "stable"}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent
            value="behavior"
            className="space-y-4 mt-4"
          >
            {/* Detailed Behavior Scores */}
            {driverScore ? (
              <>
                <Card className="bg-muted/30 border-border/50">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <Activity className="h-4 w-4 text-primary" />
                      Driving Behavior Scores
                    </CardTitle>
                    <CardDescription>
                      Based on
                      {" "}
                      {driverScore.totalEvents}
                      {" "}
                      recorded events
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                      <ScoreGauge
                        score={driverScore.brakingScore}
                        label="Braking"
                      />
                      <ScoreGauge
                        score={driverScore.accelerationScore}
                        label="Accel"
                      />
                      <ScoreGauge
                        score={driverScore.corneringScore}
                        label="Cornering"
                      />
                      <ScoreGauge
                        score={driverScore.speedingScore}
                        label="Speed"
                      />
                    </div>

                    <Separator className="my-4" />

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                      <div className="p-2 rounded-lg bg-destructive/10">
                        <p className="font-semibold text-destructive">{driverScore.eventBreakdown.harshBraking}</p>
                        <p className="text-muted-foreground">Hard Brake</p>
                      </div>
                      <div className="p-2 rounded-lg bg-warning/10">
                        <p className="font-semibold text-warning">{driverScore.eventBreakdown.harshAcceleration}</p>
                        <p className="text-muted-foreground">Hard Accel</p>
                      </div>
                      <div className="p-2 rounded-lg bg-primary/10">
                        <p className="font-semibold text-primary">{driverScore.eventBreakdown.harshCornering}</p>
                        <p className="text-muted-foreground">Sharp Turn</p>
                      </div>
                      <div className="p-2 rounded-lg bg-accent/10">
                        <p className="font-semibold text-accent">{driverScore.eventBreakdown.overspeeding}</p>
                        <p className="text-muted-foreground">Speeding</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Recent Events */}
                <Card className="bg-muted/30 border-border/50">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium">Recent Events</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-[200px] pr-2">
                      <div className="space-y-2">
                        {driverEvents.length > 0
                          ? driverEvents.map(event => (
                              <div
                                key={event.id}
                                className={`p-2 rounded-lg border ${getSeverityColor(event.severity)}`}
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    {getEventIcon(event.eventType)}
                                    <span className="text-xs font-medium capitalize">
                                      {event.eventType.replace(
                                        /_/g,
                                        " ",
                                      )}
                                    </span>
                                    <Badge
                                      variant="outline"
                                      className="text-[10px] h-4"
                                    >
                                      {event.severity}
                                    </Badge>
                                  </div>
                                  <span className="text-[10px] text-muted-foreground">
                                    {formatRelative(event.createdAt)}
                                  </span>
                                </div>
                                {event.speed && (
                                  <p className="text-[10px] mt-1 text-muted-foreground">
                                    Speed:
                                    {" "}
                                    {event.speed}
                                    {" "}
                                    km/h
                                  </p>
                                )}
                              </div>
                            ))
                          : (
                              <div className="text-center py-6">
                                <Shield className="h-8 w-8 mx-auto mb-2 text-success" />
                                <p className="text-sm text-muted-foreground">No behavior events recorded</p>
                              </div>
                            )}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              </>
            ) : (
              <Card className="bg-muted/30 border-border/50">
                <CardContent className="p-8 text-center">
                  <Activity className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                  <p className="font-medium">No Behavior Data</p>
                  <p className="text-sm text-muted-foreground">
                    Behavior metrics will appear once the driver has telemetry events
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent
            value="history"
            className="space-y-4 mt-4"
          >
            {/* Trip & Performance History */}
            <Card className="bg-muted/30 border-border/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Route className="h-4 w-4 text-primary" />
                  Performance Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="text-center p-3 bg-muted/30 rounded-lg">
                    <p className="text-2xl font-bold">{driver.totalTrips}</p>
                    <p className="text-xs text-muted-foreground">Total Trips</p>
                  </div>
                  <div className="text-center p-3 bg-muted/30 rounded-lg">
                    <div className="flex items-center justify-center gap-1 text-warning">
                      <Star className="h-5 w-5 fill-current" />
                      <span className="text-2xl font-bold">{driver.rating.toFixed(1)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">Avg Rating</p>
                  </div>
                </div>

                <Separator />

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-sm flex items-center gap-2">
                      <Shield className="h-4 w-4 text-success" />
                      Safety Score
                    </span>
                    <span className="text-sm font-medium">
                      {overallBehaviorScore}
                      %
                    </span>
                  </div>
                  <Progress
                    value={overallBehaviorScore}
                    className="h-2"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Combined Event Timeline */}
            <Card className="bg-muted/30 border-border/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Recent Activity</CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[200px] pr-2">
                  <div className="space-y-2">
                    {driverEvents.slice(
                      0,
                      5,
                    ).map(event => (
                      <div
                        key={event.id}
                        className="flex items-center gap-3 p-2 rounded-lg border border-border/50"
                      >
                        <div className={`p-1.5 rounded-full ${getSeverityColor(event.severity)}`}>
                          {getEventIcon(event.eventType)}
                        </div>
                        <div className="flex-1">
                          <p className="text-xs font-medium capitalize">
                            {event.eventType.replace(
                              /_/g,
                              " ",
                            )}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {formatRelative(event.createdAt)}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className="text-[10px] h-4"
                        >
                          {event.severity}
                        </Badge>
                      </div>
                    ))}
                    {driverEvents.length === 0 && (
                      <div className="text-center py-6">
                        <Clock className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">No recent activity</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
