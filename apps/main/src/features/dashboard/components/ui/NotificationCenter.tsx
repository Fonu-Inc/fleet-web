import type { TrackingAlert } from "@truckmoov/api/fleet";
import { useQueryClient } from "@tanstack/react-query";
import { getInstallationStatusQueryOptions } from "@truckmoov/api/auth";
import {
  FLEET_QUERY_KEY, useDeviceInsightDigests, useTrackingAlerts, useVehicles,
} from "@truckmoov/api/fleet";
import { formatRelative } from "@truckmoov/app-core/utils/time-utils";
import {
  Activity, Bell,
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
  alertHeadline, alertTime,
} from "@/features/map/lib/alertText";
import {
  digestHeadline, isRecent, ISSUE_LABEL,
} from "../../lib/deviceInsights";

const BELL_QUERY = {
  params: {
    limit: 20, status: "open,escalated",
  },
};

const SEVERITY_DOT: Record<string, string> = {
  critical: "bg-destructive",
  high: "bg-orange-500",
  medium: "bg-yellow-500",
  low: "bg-muted-foreground",
};

type DeviceLive = {
  vehicle_id?: string; vehicle_name?: string; plate?: string;
};

/** The top-bar bell: the account's open alerts, refreshed the moment a new one fires. */
export function NotificationCenter() {
  const queryClient = useQueryClient();
  const alertsQuery = useTrackingAlerts(BELL_QUERY);
  const vehiclesQuery = useVehicles();
  const alerts: TrackingAlert[] = alertsQuery.data?.data?.items ?? [];
  const total = alertsQuery.data?.data?.total ?? 0;
  const digestQuery = useDeviceInsightDigests(1);
  const latestDigest = digestQuery.data?.data?.[0];
  const digest = latestDigest && isRecent(latestDigest) ? latestDigest : null;
  const flagged = (digest?.issues.length ?? 0) > 0;

  const navigate = useNavigate();
  const [
    open,
    setOpen,
  ] = useState(false);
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

  useRealtimeEvent(
    "alert.triggered",
    () => queryClient.invalidateQueries({ queryKey: FLEET_QUERY_KEY.trackingAlerts(BELL_QUERY) }),
  );

  const vehicleName = (id?: string | null) => {
    const v = (vehiclesQuery.data?.data ?? []).find(x => x.id === id);
    return v ? [
      v.make,
      v.model,
      v.plateNumber,
    ].filter(Boolean).join(" ") : null;
  };

  return (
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
            aria-label={total > 0 ? `Notifications, ${total} open` : "Notifications"}
          >
            <Bell className="h-4 w-4" />
            {(total > 0 || flagged) && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-destructive" />}
          </Button>
        </PopoverTrigger>
      </TooltipWrapper>
      <PopoverContent
        className="w-80 p-0"
        align="end"
      >
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Bell className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-semibold">Notifications</span>
          {total > 0 && <span className="ml-auto text-xs text-muted-foreground">{`${total} open`}</span>}
        </div>
        {digest && (
          <div className="border-b border-border px-4 py-3">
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
            <Link
              to={`/device-insights?day=${digest.day}`}
              onClick={() => setOpen(false)}
              className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
            >
              View full summary
            </Link>
          </div>
        )}
        {alerts.length === 0
          ? (
              <div className="px-6 py-10 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-border bg-secondary/50">
                  <Bell className="h-4 w-4 text-muted-foreground" />
                </div>
                <p className="mt-3 text-sm font-medium text-foreground">
                  {alertsQuery.isError ? "Unable to load notifications" : "You're all caught up"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Alerts about your vehicles, violations and devices will show up here.
                </p>
              </div>
            )
          : (
              <ul className="max-h-96 divide-y divide-border overflow-y-auto">
                {alerts.map(alert => (
                  <li
                    key={alert.id}
                    className="flex gap-3 px-4 py-3"
                  >
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${SEVERITY_DOT[alert.severity] ?? SEVERITY_DOT.low}`} />
                    <div className="min-w-0">
                      <p className="text-sm text-foreground">
                        {alertHeadline(
                          alert,
                          vehicleName(alert.vehicleId),
                        )}
                      </p>
                      <p className="mt-0.5 text-xs capitalize text-muted-foreground">
                        {`${alert.severity} · ${formatRelative(alertTime(alert) ?? "")}`}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
      </PopoverContent>
    </Popover>
  );
}
