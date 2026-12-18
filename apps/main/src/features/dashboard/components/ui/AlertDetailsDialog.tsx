import type { AlertDetail } from "@truckmoov/api/fleet/alert-inbox";
import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  FLEET_QUERY_KEY, useAcknowledgeAlert, useResolveAlert,
} from "@truckmoov/api/fleet";
import {
  ALERT_INBOX_KEY, useAlertDetail,
} from "@truckmoov/api/fleet/alert-inbox";
import {
  formatDateTime, formatRelative,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Loader2, MapPin, Shield,
} from "lucide-react";
import { Link } from "react-router";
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
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import {
  alertHeadline, alertKindLabel, shownAlertStatus,
} from "@/features/map/lib/alertText";

const SEVERITY_BADGE: Record<string, string> = {
  critical: "border-destructive/40 bg-destructive/10 text-destructive",
  high: "border-orange-500/40 bg-orange-500/10 text-orange-600",
  medium: "border-yellow-500/40 bg-yellow-500/10 text-yellow-700",
  low: "border-border bg-muted text-muted-foreground",
};

const STATUS_LABEL: Record<string, string> = {
  open: "Open",
  escalated: "Escalated",
  acknowledged: "Acknowledged",
  resolved: "Resolved",
};

function speedText(value: unknown): string | null {
  const n = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? `${Math.round(n)} km/h` : null;
}

/** Speed against the limit, from whichever of the alert or its violation carries them. */
function speedVsLimit(alert: AlertDetail): string | null {
  const speed = speedText(alert.details.speedKph);
  const limit = speedText(alert.details.limitKph) ?? (alert.zone?.speedLimitKph == null ? null : `${alert.zone.speedLimitKph} km/h`);
  if (speed && limit)
    return `${speed} in a ${limit} limit`;
  if (alert.violation?.ruleType === "overspeeding")
    return `${alert.violation.recordedValue} against a ${alert.violation.threshold} limit`;
  return speed;
}

function Row({
  label, children,
}: {
  label: string; children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[4.5rem_1fr] gap-3 py-1.5 text-sm sm:grid-cols-[5.5rem_1fr]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-foreground">{children}</dd>
    </div>
  );
}

function escalationHint(alert: AlertDetail): string {
  return alert.escalateAfterMinutes
    ? `Not acknowledged within ${alert.escalateAfterMinutes} minutes`
    : "Not acknowledged in time";
}

function DetailBody({
  alert, individual,
}: {
  alert: AlertDetail; individual: boolean;
}) {
  const status = shownAlertStatus(
    alert.status,
    individual,
  );
  const position = alert.latitude != null && alert.longitude != null
    ? `${alert.latitude.toFixed(5)}, ${alert.longitude.toFixed(5)}`
    : null;
  const speed = speedVsLimit(alert);
  const zone = alert.zone;
  const zoneName = zone?.name ?? (typeof alert.details.zoneName === "string" ? alert.details.zoneName : null);
  const place = alert.placeName ?? null;
  const violation = alert.violation;
  const ruleLine = violation
    ? [
        `Set to ${violation.threshold}`,
        speed ? null : `recorded ${violation.recordedValue}`,
        violation.ruleDescription,
      ].filter(Boolean).join(" · ")
    : null;
  const statusTime = status === "acknowledged"
    ? alert.acknowledgedAt
    : status === "resolved"
      ? alert.resolvedAt
      : status === "escalated"
        ? alert.escalatedAt
        : null;

  return (
    <dl className="divide-y divide-border">
      <Row label="When">
        {formatDateTime(alert.occurredAt)}
        <span className="text-muted-foreground">{` · ${formatRelative(alert.occurredAt)}`}</span>
      </Row>
      {alert.vehicle && (
        <Row label="Vehicle">
          {alert.vehicle.label}
          {alert.driver && <span className="block text-xs text-muted-foreground">{`Driver: ${alert.driver.name}`}</span>}
        </Row>
      )}
      {(zoneName || place || position) && (
        <Row label="Where">
          {zoneName && (
            <span className="block">
              {zoneName}
              {zone?.category && <span className="text-muted-foreground">{` · ${zone.category}`}</span>}
            </span>
          )}
          {place && !zoneName && <span className="block">{place}</span>}
          {position && (
            <span className="block text-xs text-muted-foreground">
              {place && zoneName ? `${place} · ${position}` : position}
            </span>
          )}
        </Row>
      )}
      {speed && <Row label="Speed">{speed}</Row>}
      {violation && (
        <Row label="Rule">
          <span className="block">{violation.ruleName}</span>
          {ruleLine && <span className="block text-xs text-muted-foreground">{ruleLine}</span>}
        </Row>
      )}
      {zone && !violation && (
        <Row label="Zone rules">
          {[
            zone.entryAlerts && "Entry alerts",
            zone.exitAlerts && "Exit alerts",
            zone.dwellMinutes != null && `Max stay ${zone.dwellMinutes} min`,
            zone.speedLimitKph != null && `Speed limit ${zone.speedLimitKph} km/h`,
          ].filter(Boolean).join(" · ") || "No alerts on"}
        </Row>
      )}
      <Row label="Status">
        {STATUS_LABEL[status] ?? status}
        {statusTime && <span className="text-muted-foreground">{` · ${formatRelative(statusTime)}`}</span>}
        {status === "escalated" && <span className="block text-xs text-muted-foreground">{escalationHint(alert)}</span>}
      </Row>
    </dl>
  );
}

type Props = {
  alertId: string | null;
  onClose: () => void;
};

/** What happened, when, where and why for one alert, opened from the notification bell. */
export function AlertDetailsDialog({
  alertId, onClose,
}: Props) {
  const queryClient = useQueryClient();
  const individual = useIsOwnerOperatorAccount();
  const detailQuery = useAlertDetail(alertId);
  const alert = detailQuery.data?.data;
  const acknowledge = useAcknowledgeAlert();
  const resolve = useResolveAlert();
  const busy = acknowledge.isPending || resolve.isPending;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ALERT_INBOX_KEY.root });
    void queryClient.invalidateQueries({
      queryKey: [
        "fleet",
        "tracking",
        "alerts",
      ],
    });
    void queryClient.invalidateQueries({
      queryKey: [
        "fleet",
        "alerts",
      ],
    });
    void queryClient.invalidateQueries({ queryKey: FLEET_QUERY_KEY.alertStats });
  };
  const act = (action: "acknowledge" | "resolve") => {
    if (!alert)
      return;
    const mutation = action === "acknowledge" ? acknowledge : resolve;
    mutation.mutate(
      { id: alert.id },
      {
        onSuccess: () => {
          refresh();
          toast.success(action === "acknowledge" ? "Alert acknowledged" : "Alert resolved");
        },
        onError: () => toast.error(action === "acknowledge" ? "Couldn't acknowledge the alert" : "Couldn't resolve the alert"),
      },
    );
  };

  const headline = alert
    ? alertHeadline(
        alert,
        alert.vehicle?.label,
      )
    : "Alert";

  return (
    <Dialog
      open={!!alertId}
      onOpenChange={next => !next && onClose()}
    >
      <DialogContent className="gap-3 sm:max-w-xl">
        <DialogHeader>
          {alert && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className={`capitalize ${SEVERITY_BADGE[alert.severity] ?? SEVERITY_BADGE.low}`}
              >
                {alert.severity}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {alert.violation ? `${alertKindLabel(alert.type)} · ${alert.violation.ruleTypeLabel}` : alertKindLabel(alert.type)}
              </span>
            </div>
          )}
          <DialogTitle className="pr-6 leading-snug">{headline}</DialogTitle>
          <DialogDescription>
            {alert ? (alert.reason ?? "No rule details were recorded for this alert.") : "Loading the alert details."}
          </DialogDescription>
        </DialogHeader>

        {detailQuery.isLoading && <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin text-muted-foreground" />}
        {detailQuery.isError && <p className="py-4 text-center text-sm text-destructive">Unable to load this alert.</p>}
        {alert && (
          <DetailBody
            alert={alert}
            individual={individual}
          />
        )}

        {alert && (
          <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-2 sm:flex-row">
              {alert.vehicleId && (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="w-full sm:w-auto"
                >
                  <Link
                    to={`/map?vehicle=${encodeURIComponent(alert.vehicleId)}`}
                    onClick={onClose}
                  >
                    <MapPin className="mr-1.5 h-3.5 w-3.5" />
                    View on map
                  </Link>
                </Button>
              )}
              {alert.violation && alert.vehicleId && (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="w-full sm:w-auto"
                >
                  <Link
                    to={`/fleet/violations?tab=events&vehicle=${encodeURIComponent(alert.vehicleId)}&type=${encodeURIComponent(alert.violation.ruleType)}`}
                    onClick={onClose}
                  >
                    <Shield className="mr-1.5 h-3.5 w-3.5" />
                    View violations
                  </Link>
                </Button>
              )}
            </div>
            {alert.status !== "resolved" && (
              <div className="flex flex-col gap-2 sm:flex-row">
                {!individual && (alert.status === "open" || alert.status === "escalated") && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full sm:w-auto"
                    disabled={busy}
                    onClick={() => act("acknowledge")}
                  >
                    Acknowledge
                  </Button>
                )}
                <Button
                  size="sm"
                  className="w-full sm:w-auto"
                  disabled={busy}
                  onClick={() => act("resolve")}
                >
                  Resolve
                </Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
