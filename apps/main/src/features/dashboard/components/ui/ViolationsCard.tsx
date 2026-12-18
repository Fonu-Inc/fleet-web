import type {
  ViolationSeverity, ViolationSummary,
} from "@truckmoov/api/fleet";
import { formatDayMonthTime12 } from "@truckmoov/app-core/utils/time-utils";
import {
  CarFront, ShieldAlert, Truck,
} from "lucide-react";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { severeCount } from "@/features/fleet/components/ui/violations/violationsUi";
import { DriverAvatar } from "@/shared/components/ui/DriverAvatar";
import {
  DashboardListCard, DashboardListRow, NO_ENDPOINT, RowIcon, RowPill,
} from "./DashboardListCard";

const RECENT_LIMIT = 5;

// The design app's severity pill colours (`P4e`).
const severityClasses: Record<ViolationSeverity, string> = {
  low: "bg-muted text-muted-foreground border-border",
  medium: "bg-warning/10 text-warning border-warning/30",
  high: "bg-destructive/10 text-destructive border-destructive/20",
  critical: "bg-destructive/10 text-destructive border-destructive/30",
};

const TYPE_LABELS: Record<string, string> = {
  speeding: "Overspeeding",
  overspeed: "Overspeeding",
  overspeeding: "Overspeeding",
  harsh_brake: "Harsh Braking",
  harsh_braking: "Harsh Braking",
  hard_brake: "Harsh Braking",
  harsh_accel: "Harsh Acceleration",
  harsh_acceleration: "Harsh Acceleration",
  hard_accel: "Harsh Acceleration",
  sharp_turn: "Sharp Turn",
  harsh_cornering: "Sharp Turn",
};

function typeLabel(type: string) {
  return TYPE_LABELS[type.toLowerCase()]
    ?? type.replace(
      /[_-]+/g,
      " ",
    ).replace(
      /\b\w/g,
      c => c.toUpperCase(),
    );
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Driver or vehicle violations from the rules-based `/fleet/violations` summary, fetched for
 * the overview's report period. The four tiles stay up when the period is empty, as in the design.
 */
export function ViolationsCard({
  mode,
  summary,
  periodLabel,
  isLoading,
  isError,
  onRetry,
}: {
  mode: "driver" | "vehicle";
  summary: ViolationSummary | undefined;
  /** Null for Overall / All Time. */
  periodLabel: string | null;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const isDriver = mode === "driver";
  const individual = useIsOwnerOperatorAccount();
  const recent = summary?.items.slice(
    0,
    RECENT_LIMIT,
  ) ?? [];

  const bySeverity = summary?.bySeverity;
  const tiles: Array<{
    label: string; value: number | undefined; hint?: string;
  }> = [
    {
      label: "Total Violations", value: summary?.total,
    },
    bySeverity
      ? {
          label: "High & Critical",
          value: severeCount(bySeverity),
          hint: `${bySeverity.critical} critical · ${bySeverity.high} high · ${bySeverity.medium + bySeverity.low} lower`,
        }
      : {
          label: "Critical Violations", value: summary?.criticalCount,
        },
    {
      label: isDriver ? "Drivers with violations" : "Vehicles with violations", value: summary?.subjectsWithViolations,
    },
    {
      label: "Repeat Offenders", value: summary?.repeatOffenders,
    },
  ];

  return (
    <DashboardListCard
      icon={isDriver ? ShieldAlert : CarFront}
      tint="bg-destructive/10 text-destructive"
      title={isDriver ? "Driver Violations" : "Vehicle Violations"}
      count={isLoading || isError ? undefined : summary?.total}
      description={periodLabel
        ? `Summary of ${isDriver ? "driver" : "vehicle"} violations · ${periodLabel}`
        : `Summary of all recorded ${isDriver ? "driver" : "vehicle"} violations`}
      actionLabel="View All Violations"
      actionHref={isDriver ? "/drivers/violations" : "/fleet/violations"}
      status={{
        isLoading,
        isError,
        onRetry,
      }}
    >
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-2">
        {tiles.map(t => (
          <div
            key={t.label}
            className="rounded-lg bg-muted/40 p-3"
          >
            <p className="text-xs text-muted-foreground truncate">{t.label}</p>
            <p className="text-xl font-bold truncate">{t.value ?? NO_ENDPOINT}</p>
            {t.hint && <p className="text-[11px] text-muted-foreground truncate">{t.hint}</p>}
          </div>
        ))}
      </div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-1">Recent Violations</p>
      {recent.length === 0 && <p className="text-sm text-muted-foreground py-4 text-center">No violations in this period.</p>}
      {recent.map((v) => {
        const driver = v.driverName || "-";
        const plate = v.vehiclePlate || "-";
        const reading = v.recordedValue
          ? (v.threshold ? `${v.recordedValue} (limit ${v.threshold})` : v.recordedValue)
          : NO_ENDPOINT;
        const place = v.placeName
          ?? (v.latitude != null && v.longitude != null ? `${v.latitude.toFixed(3)}, ${v.longitude.toFixed(3)}` : NO_ENDPOINT);
        const details = [
          ...(individual && !isDriver ? [] : [isDriver ? plate : driver]),
          place,
          formatDayMonthTime12(v.occurredAt),
          reading,
        ].join(" · ");
        return (
          <DashboardListRow
            key={v.id}
            visual={isDriver
              ? <DriverAvatar name={driver} />
              : <RowIcon icon={Truck} />}
            title={`${isDriver ? driver : plate} · ${v.ruleName || typeLabel(v.type)}`}
            subtitle={details}
            right={(
              <div className="flex flex-col items-end gap-0.5">
                <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Violation Severity</span>
                <RowPill className={severityClasses[v.severity] ?? severityClasses.low}>
                  {capitalize(v.severity)}
                </RowPill>
              </div>
            )}
          />
        );
      })}
    </DashboardListCard>
  );
}
