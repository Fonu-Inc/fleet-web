import type { Driver } from "@/types";
import {
  useDriverConsent, useDriverDetail, useRequestDriverConsent,
} from "@truckmoov/api/fleet";
import { getInitials } from "@truckmoov/app-core/utils/general-utils";
import {
  formatDate, formatRelative,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Activity, AlertTriangle, Award, Car, Clock,
  CreditCard, Gauge,
  Mail, MessageSquare, Phone, RotateCcw, Route,
  Shield, Timer, Truck, User, Zap,
} from "lucide-react";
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
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { getScoreBand } from "@/features/drivers/utils/driverPerformance";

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

const GAUGE_PATH = "M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831";

function scoreColor(score: number | null) {
  return getScoreBand(score).textClass;
}

function ScoreGauge({
  score, label, size = "md",
}: {
  score: number | null; label: string; size?: "sm" | "md";
}) {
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
            d={GAUGE_PATH}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="text-muted/20"
          />
          <path
            d={GAUGE_PATH}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray={`${score ?? 0}, 100`}
            className={scoreColor(score)}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`${textSize} font-bold ${scoreColor(score)}`}>{score ?? "-"}</span>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function getEventIcon(eventType: string) {
  switch (eventType) {
    case "harsh_braking": return <Car className="h-3 w-3" />;
    case "harsh_acceleration": return <Zap className="h-3 w-3" />;
    case "harsh_cornering": return <RotateCcw className="h-3 w-3" />;
    case "overspeeding": return <Gauge className="h-3 w-3" />;
    default: return <AlertTriangle className="h-3 w-3" />;
  }
}

function getSeverityColor(severity: string) {
  switch (severity) {
    case "critical": return "bg-destructive/10 text-destructive border-destructive/30";
    case "high": return "bg-warning/10 text-warning border-warning/30";
    case "medium": return "bg-primary/10 text-primary border-primary/30";
    default: return "bg-muted text-muted-foreground border-border";
  }
}

function humanize(value: string) {
  return value.replace(
    /[_-]/g,
    " ",
  );
}

export function DriverDetailsSheet({
  open, onOpenChange, driver,
}: DriverDetailsSheetProps) {
  // TRU-FE-3 § 6 — real consent state; canSend drives what the WhatsApp row shows.
  const consentQuery = useDriverConsent(driver?.id ?? "");
  const consent = consentQuery.data?.data ?? null;
  const requestConsent = useRequestDriverConsent();
  const detailQuery = useDriverDetail(open ? driver?.id ?? "" : "");
  const detail = detailQuery.data?.data ?? null;

  if (!driver)
    return null;

  const loading = detailQuery.isLoading;
  const behaviorScore = detail?.header.behaviorScore ?? null;
  const breakdown = detail?.scoreBreakdown ?? null;
  const recentEvents = detail?.recentEvents ?? [];
  const trips = detail?.trips ?? [];
  const totalTrips = detail?.driver.totalTrips ?? null;
  const completedTrips = detail?.driver.completedTrips ?? driver.totalTrips;
  const consentState = consent?.whatsapp?.state ?? "unknown";
  const onTimePercent = detail?.punctuality.onTimePercent ?? null;
  const license = detail?.license ?? null;
  const daysUntilExpiry = license?.daysUntilExpiry ?? null;
  const licenseWarning = license?.state === "expiring" || license?.state === "expired";
  const dimension = (key: string) => breakdown?.dimensions.find(d => d.key === key);
  const value = (n: number | null | undefined) => (loading ? "…" : n ?? "-");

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
                  {driver.status
                    ? (
                        <Badge className={statusColors[driver.status]}>
                          {humanize(driver.status)}
                        </Badge>
                      )
                    : <span className="text-sm text-muted-foreground">-</span>}
                  {onTimePercent !== null && (
                    <span className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Timer className="h-4 w-4" />
                      {`${onTimePercent}% on time`}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <Card className="bg-muted/30 border-border/50">
              <CardContent className="p-3 text-center">
                <Activity className="h-5 w-5 mx-auto mb-1 text-primary" />
                <p className="text-xl font-bold">{value(behaviorScore)}</p>
                <p className="text-xs text-muted-foreground">Behavior</p>
              </CardContent>
            </Card>
            <Card className="bg-muted/30 border-border/50">
              <CardContent className="p-3 text-center">
                <Shield className="h-5 w-5 mx-auto mb-1 text-success" />
                <p className="text-xl font-bold">{value(detail?.header.openAlerts)}</p>
                <p className="text-xs text-muted-foreground">Open Alerts</p>
              </CardContent>
            </Card>
            <Card className="bg-muted/30 border-border/50">
              <CardContent className="p-3 text-center">
                <Truck className="h-5 w-5 mx-auto mb-1 text-primary" />
                <p className="text-xl font-bold">{value(completedTrips)}</p>
                <p className="text-xs text-muted-foreground">Completed Trips</p>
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
                    {`Preferred: ${driver.communicationPreference}`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-muted-foreground" />
                  <span>{`${completedTrips} completed trips`}</span>
                </div>
                {/* TRU-FE-3 § 6 — WhatsApp opt-in status. Drives from `canSend`; pending is *not* consent. */}
                <div className="col-span-2 flex items-center justify-between rounded-md border border-border/50 bg-background/40 p-2">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs">WhatsApp opt-in</span>
                    {(() => {
                      const state = consentState;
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
                    disabled={requestConsent.isPending}
                    onClick={async () => {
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
                    {requestConsent.isPending ? "Sending…" : consentState === "unknown" ? "Send opt-in" : "Resend opt-in"}
                  </Button>
                </div>
              </CardContent>
            </Card>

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
                  <p className="font-medium">{driver.licenseNumber || "-"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Expiry Date</p>
                  <p className={`font-medium ${licenseWarning ? "text-warning" : ""}`}>
                    {formatDate(license?.expiryDate ?? null)}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-muted-foreground mb-1">Days Until Expiry</p>
                  {daysUntilExpiry === null
                    ? <p className="font-medium">{loading ? "…" : "No expiry date recorded"}</p>
                    : (
                        <div className="flex items-center gap-3">
                          <Progress
                            value={Math.max(
                              0,
                              Math.min(
                                100,
                                (daysUntilExpiry / 365) * 100,
                              ),
                            )}
                            className="flex-1 h-2"
                          />
                          <span className={`text-sm font-medium ${licenseWarning ? "text-warning" : ""}`}>
                            {daysUntilExpiry < 0 ? `Expired ${-daysUntilExpiry} days ago` : `${daysUntilExpiry} days`}
                          </span>
                        </div>
                      )}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-primary/5 to-transparent border-primary/20">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Award className="h-4 w-4 text-primary" />
                  Safety Overview
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <ScoreGauge
                    score={behaviorScore}
                    label="Overall"
                    size="sm"
                  />
                  <div>
                    <p className="font-medium">Behavior Score</p>
                    <p className="text-xs text-muted-foreground">
                      {behaviorScore === null
                        ? `Unscored: no driving events in the last ${breakdown?.windowDays ?? 30} days`
                        : `${breakdown?.eventsRecorded ?? 0} events in the last ${breakdown?.windowDays ?? 30} days, ${detail?.safety.criticalEvents ?? 0} critical`}
                    </p>
                    {detail?.safety.fatigueRisk && (
                      <p className="text-xs text-muted-foreground capitalize">
                        {`Fatigue risk: ${detail.safety.fatigueRisk}`}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent
            value="behavior"
            className="space-y-4 mt-4"
          >
            {loading
              ? <Skeleton className="h-40 w-full" />
              : breakdown && breakdown.eventsRecorded > 0
                ? (
                    <>
                      <Card className="bg-muted/30 border-border/50">
                        <CardHeader className="pb-3">
                          <CardTitle className="text-sm font-medium flex items-center gap-2">
                            <Activity className="h-4 w-4 text-primary" />
                            Driving Behavior Scores
                          </CardTitle>
                          <CardDescription>
                            {`Based on ${breakdown.eventsRecorded} recorded events in the last ${breakdown.windowDays} days`}
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                            {breakdown.dimensions.map(d => (
                              <ScoreGauge
                                key={d.key}
                                score={d.score}
                                label={d.label}
                              />
                            ))}
                          </div>

                          <Separator className="my-4" />

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                            <div className="p-2 rounded-lg bg-destructive/10">
                              <p className="font-semibold text-destructive">{dimension("braking")?.events ?? 0}</p>
                              <p className="text-muted-foreground">Hard Brake</p>
                            </div>
                            <div className="p-2 rounded-lg bg-warning/10">
                              <p className="font-semibold text-warning">{dimension("acceleration")?.events ?? 0}</p>
                              <p className="text-muted-foreground">Hard Accel</p>
                            </div>
                            <div className="p-2 rounded-lg bg-primary/10">
                              <p className="font-semibold text-primary">{dimension("cornering")?.events ?? 0}</p>
                              <p className="text-muted-foreground">Sharp Turn</p>
                            </div>
                            <div className="p-2 rounded-lg bg-accent/10">
                              <p className="font-semibold text-accent">{dimension("speed")?.events ?? 0}</p>
                              <p className="text-muted-foreground">Speeding</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      <Card className="bg-muted/30 border-border/50">
                        <CardHeader className="pb-3">
                          <CardTitle className="text-sm font-medium">Recent Events</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <ScrollArea className="h-[200px] pr-2">
                            <div className="space-y-2">
                              {recentEvents.map(event => (
                                <div
                                  key={event.id}
                                  className={`p-2 rounded-lg border ${getSeverityColor(event.severity)}`}
                                >
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                      {getEventIcon(event.type)}
                                      <span className="text-xs font-medium capitalize">{humanize(event.type)}</span>
                                      <Badge
                                        variant="outline"
                                        className="text-[10px] h-4"
                                      >
                                        {event.severity}
                                      </Badge>
                                    </div>
                                    <span className="text-[10px] text-muted-foreground">
                                      {formatRelative(event.occurredAt)}
                                    </span>
                                  </div>
                                  {event.speedKph !== null && (
                                    <p className="text-[10px] mt-1 text-muted-foreground">
                                      {`Speed: ${event.speedKph} km/h`}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </ScrollArea>
                        </CardContent>
                      </Card>
                    </>
                  )
                : (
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
                    <p className="text-2xl font-bold">{value(totalTrips)}</p>
                    <p className="text-xs text-muted-foreground">Total Trips</p>
                  </div>
                  <div className="text-center p-3 bg-muted/30 rounded-lg">
                    <p className="text-2xl font-bold">{onTimePercent === null ? value(null) : `${onTimePercent}%`}</p>
                    <p className="text-xs text-muted-foreground">
                      {detail && detail.punctuality.tripsTimed > 0
                        ? `On time (${detail.punctuality.onTime} of ${detail.punctuality.tripsTimed})`
                        : "On time"}
                    </p>
                  </div>
                </div>

                {behaviorScore !== null && (
                  <>
                    <Separator />
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-sm flex items-center gap-2">
                          <Shield className="h-4 w-4 text-success" />
                          Safety Score
                        </span>
                        <span className="text-sm font-medium">{`${behaviorScore}%`}</span>
                      </div>
                      <Progress
                        value={behaviorScore}
                        className="h-2"
                      />
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="bg-muted/30 border-border/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Recent Trips</CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[200px] pr-2">
                  <div className="space-y-2">
                    {trips.map(trip => (
                      <div
                        key={trip.jobId}
                        className="flex items-center gap-3 p-2 rounded-lg border border-border/50"
                      >
                        <div className="p-1.5 rounded-full bg-primary/10 text-primary">
                          <Truck className="h-3 w-3" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">
                            {`${trip.reference}${trip.dropoffAddress ? ` · ${trip.dropoffAddress}` : ""}`}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {formatRelative(trip.completedAt ?? trip.createdAt)}
                          </p>
                        </div>
                        {trip.onTime !== null && (
                          <Badge
                            variant="outline"
                            className={`text-[10px] h-4 ${trip.onTime ? "text-success border-success/30" : "text-warning border-warning/30"}`}
                          >
                            {trip.onTime ? "on time" : "late"}
                          </Badge>
                        )}
                        <Badge
                          variant="outline"
                          className="text-[10px] h-4 capitalize"
                        >
                          {humanize(trip.status)}
                        </Badge>
                      </div>
                    ))}
                    {!loading && trips.length === 0 && (
                      <div className="text-center py-6">
                        <Clock className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">No trips yet</p>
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
