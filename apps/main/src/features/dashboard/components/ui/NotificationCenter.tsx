import type { InboxAlert } from "@truckmoov/api/fleet/alert-inbox";
import { useQueryClient } from "@tanstack/react-query";
import { getInstallationStatusQueryOptions } from "@truckmoov/api/auth";
import {
  useDeviceInsightDigests, useVehicles,
} from "@truckmoov/api/fleet";
import {
  ALERT_INBOX_KEY, useAlertInbox, useClearAlerts, useMarkAlertsRead,
} from "@truckmoov/api/fleet/alert-inbox";
import { formatRelative } from "@truckmoov/app-core/utils/time-utils";
import {
  Activity, Bell, Check, CheckCheck, Trash2, X,
} from "lucide-react";
import { useState } from "react";
import {
  Link, useNavigate,
} from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/shadcn/popover";
import { TooltipWrapper } from "@/components/shadcn/tooltip-wrapper";
import { useRealtimeEvent } from "@/features/map/hooks/useRealtime";
import {
  alertContext, alertHeadline, alertTime,
} from "@/features/map/lib/alertText";
import {
  digestHeadline, isRecent, ISSUE_LABEL,
} from "../../lib/deviceInsights";
import { AlertDetailsDialog } from "./AlertDetailsDialog";
import { DrivingReportBellItem } from "./DrivingReportBellItem";

const BELL_LIMIT = 20;

const SEVERITY_DOT: Record<string, string> = {
  critical: "bg-destructive",
  high: "bg-orange-500",
  medium: "bg-yellow-500",
  low: "bg-muted-foreground",
};

type DeviceLive = {
  vehicle_id?: string; vehicle_name?: string; plate?: string;
};

/** The top-bar bell: the caller's alerts, each opening its details; seen and cleared marks are per person. */
export function NotificationCenter() {
  const queryClient = useQueryClient();
  const inboxQuery = useAlertInbox(BELL_LIMIT);
  const vehiclesQuery = useVehicles();
  const alerts: InboxAlert[] = inboxQuery.data?.data?.items ?? [];
  const total = inboxQuery.data?.data?.total ?? 0;
  const unread = inboxQuery.data?.data?.unread ?? 0;
  const digestQuery = useDeviceInsightDigests(1);
  const latestDigest = digestQuery.data?.data?.[0];
  const digest = latestDigest && isRecent(latestDigest) ? latestDigest : null;
  const flagged = (digest?.issues.length ?? 0) > 0;
  const markRead = useMarkAlertsRead();
  const clear = useClearAlerts();

  const navigate = useNavigate();
  const [
    open,
    setOpen,
  ] = useState(false);
  const [
    selectedId,
    setSelectedId,
  ] = useState<string | null>(null);

  useRealtimeEvent<DeviceLive>(
    "device.live",
    (live) => {
      void queryClient.invalidateQueries({ queryKey: getInstallationStatusQueryOptions().queryKey });
      toast.success(
        `Your tracker on ${live.plate ?? live.vehicle_name ?? "your vehicle"} is live`,
        {
          description: "It is connected and sending its location.",
          duration: 15_000,
          action: live.vehicle_id
            ? {
                label: "View on map", onClick: () => navigate(`/map?vehicle=${encodeURIComponent(live.vehicle_id!)}`),
              }
            : undefined,
        },
      );
    },
  );

  useRealtimeEvent<DeviceLive>(
    "device.communicating",
    (device) => {
      void queryClient.invalidateQueries({ queryKey: getInstallationStatusQueryOptions().queryKey });
      toast.info(
        `Your tracker on ${device.plate ?? "your vehicle"} is communicating`,
        {
          description: "The installer is finishing the setup. We will tell you when it is live.",
          duration: 15_000,
        },
      );
    },
  );

  useRealtimeEvent(
    "alert.triggered",
    () => queryClient.invalidateQueries({ queryKey: ALERT_INBOX_KEY.root }),
  );

  const vehicleName = (id?: string | null) => {
    const v = (vehiclesQuery.data?.data ?? []).find(x => x.id === id);
    return v ? [
      v.make,
      v.model,
      v.plateNumber,
    ].filter(Boolean).join(" ") : null;
  };

  const openAlert = (alert: InboxAlert) => {
    setOpen(false);
    setSelectedId(alert.id);
    if (!alert.read)
      markRead.mutate({ alertIds: [alert.id] });
  };
  const failed = (what: string) => () => toast.error(`Couldn't ${what}. Try again.`);
  const markAllRead = () => markRead.mutate(
    {},
    { onError: failed("mark your notifications as seen") },
  );
  const clearAll = () => clear.mutate(
    {},
    {
      onSuccess: () => toast.success("Notifications cleared"),
      onError: failed("clear your notifications"),
    },
  );
  const busy = markRead.isPending || clear.isPending;

  return (
    <>
      <Popover
        open={open}
        onOpenChange={setOpen}
      >
        <TooltipWrapper content="Notifications">
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative h-8 w-8 text-muted-foreground hover:text-foreground"
              aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
            >
              <Bell className="h-4 w-4" />
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
              {unread === 0 && flagged && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-destructive" />}
            </Button>
          </PopoverTrigger>
        </TooltipWrapper>
        <PopoverContent
          className="w-[calc(100vw-1rem)] max-w-sm p-0"
          align="end"
          collisionPadding={8}
        >
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <Bell className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-semibold">Notifications</span>
            {unread > 0 && <span className="text-xs text-muted-foreground">{`${unread} new`}</span>}
            {total > 0 && (
              <div className="ml-auto flex items-center gap-1">
                <TooltipWrapper content="Mark all as seen">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    aria-label="Mark all as seen"
                    disabled={busy || unread === 0}
                    onClick={markAllRead}
                  >
                    <CheckCheck className="h-4 w-4" />
                  </Button>
                </TooltipWrapper>
                <TooltipWrapper content="Clear all">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    aria-label="Clear all notifications"
                    disabled={busy}
                    onClick={clearAll}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TooltipWrapper>
              </div>
            )}
          </div>
          <div className="max-h-[min(28rem,calc(100dvh-8rem))] overflow-y-auto">
            {digest && (
              <Link
                to={`/device-insights?day=${digest.day}`}
                onClick={() => setOpen(false)}
                className="block border-b border-border px-4 py-3 hover:bg-muted/50"
              >
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium text-foreground">Device insights</span>
                  <span className="ml-auto text-xs text-muted-foreground">{formatRelative(digest.createdAt)}</span>
                </div>
                <p className={`mt-1 text-sm ${flagged ? "text-destructive" : "text-foreground"}`}>{digestHeadline(digest)}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {`${digest.totals.online} of ${digest.totals.trackers} trackers online · ${digest.totals.distanceKm} km · ${digest.totals.trips} trips`}
                </p>
                {flagged && (
                  <ul className="mt-2 space-y-1">
                    {digest.issues.slice(
                      0,
                      3,
                    ).map(issue => (
                      <li
                        key={`${issue.deviceId}-${issue.kind}`}
                        className="text-xs text-foreground"
                      >
                        <span className="font-medium">{issue.vehicleLabel}</span>
                        {` · ${ISSUE_LABEL[issue.kind]}`}
                      </li>
                    ))}
                    {digest.issues.length > 3 && (
                      <li className="text-xs text-muted-foreground">{`+${digest.issues.length - 3} more`}</li>
                    )}
                  </ul>
                )}
                <span className="mt-2 inline-block text-xs font-medium text-primary">View full summary</span>
              </Link>
            )}
            <DrivingReportBellItem onNavigate={() => setOpen(false)} />
            {alerts.length === 0
              ? (
                  <div className="px-6 py-10 text-center">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-border bg-secondary/50">
                      <Bell className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <p className="mt-3 text-sm font-medium text-foreground">
                      {inboxQuery.isError ? "Unable to load notifications" : "You're all caught up"}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Alerts about your vehicles, violations and devices will show up here.
                    </p>
                  </div>
                )
              : (
                  <ul className="divide-y divide-border">
                    {alerts.map((alert) => {
                      const context = alertContext(alert);
                      return (
                        <li
                          key={alert.id}
                          className={`group relative flex items-start gap-1 pr-2 ${alert.read ? "" : "bg-primary/5"}`}
                        >
                          <button
                            type="button"
                            className="flex min-w-0 flex-1 gap-3 py-3 pl-4 text-left hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                            onClick={() => openAlert(alert)}
                          >
                            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${SEVERITY_DOT[alert.severity] ?? SEVERITY_DOT.low}`} />
                            <span className="min-w-0">
                              <span className={`block text-sm text-foreground ${alert.read ? "" : "font-semibold"}`}>
                                {alertHeadline(
                                  alert,
                                  vehicleName(alert.vehicleId),
                                )}
                              </span>
                              {context && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{context}</span>}
                              <span className="mt-0.5 block text-xs capitalize text-muted-foreground">
                                {`${alert.severity} · ${formatRelative(alertTime(alert) ?? "")}${alert.status === "acknowledged" ? " · acknowledged" : ""}`}
                              </span>
                            </span>
                          </button>
                          <div className="flex shrink-0 flex-col gap-0.5 pt-2 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                            {!alert.read && (
                              <TooltipWrapper content="Mark as seen">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                  aria-label="Mark as seen"
                                  disabled={busy}
                                  onClick={() => markRead.mutate(
                                    { alertIds: [alert.id] },
                                    { onError: failed("mark it as seen") },
                                  )}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </Button>
                              </TooltipWrapper>
                            )}
                            <TooltipWrapper content="Clear">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                aria-label="Clear notification"
                                disabled={busy}
                                onClick={() => clear.mutate(
                                  { alertIds: [alert.id] },
                                  { onError: failed("clear it") },
                                )}
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipWrapper>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
            {total > alerts.length && (
              <p className="border-t border-border px-4 py-2 text-center text-xs text-muted-foreground">
                {`Showing the newest ${alerts.length} of ${total}. Clear some to see older ones.`}
              </p>
            )}
          </div>
        </PopoverContent>
      </Popover>
      <AlertDetailsDialog
        alertId={selectedId}
        onClose={() => setSelectedId(null)}
      />
    </>
  );
}
