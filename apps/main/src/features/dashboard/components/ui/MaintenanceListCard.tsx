import type {
  MaintenanceProfile, MaintenanceRecord,
} from "@truckmoov/api/fleet";
import type { VehicleLabel } from "./DashboardListCard";
import { differenceInCalendarDays } from "date-fns";
import {
  OctagonAlert, Wrench,
} from "lucide-react";
import {
  DashboardListCard, DashboardListRow, RowIcon, RowPill,
} from "./DashboardListCard";

const ROW_LIMIT = 5;

function dueLabel(nextDueDate: string | null, overdue: boolean) {
  // With no date, a profile is due or overdue on its odometer reading.
  if (!nextDueDate)
    return overdue ? "Overdue by odometer" : "Due by odometer";
  const days = differenceInCalendarDays(
    new Date(nextDueDate),
    new Date(),
  );
  if (overdue) {
    const late = Math.max(
      0,
      -days,
    );
    return late === 0 ? "Due today" : `${late} day${late === 1 ? "" : "s"} overdue`;
  }
  if (days <= 0)
    return "Due today";
  return `In ${days} day${days === 1 ? "" : "s"}`;
}

/**
 * Maintenance Due (scheduled records and profiles due within 14 days or 500 km) or
 * Maintenance Overdue (overdue records and profiles).
 */
export function MaintenanceListCard({
  variant,
  profiles,
  records = [],
  vehicleLabel,
  isLoading,
  isError,
  onRetry,
}: {
  variant: "due" | "overdue";
  profiles: MaintenanceProfile[];
  /** Maintenance records listed ahead of the profiles. */
  records?: MaintenanceRecord[];
  vehicleLabel: (id: string | null) => VehicleLabel;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const overdue = variant === "overdue";
  const total = records.length + profiles.length;
  const shownRecords = records.slice(
    0,
    ROW_LIMIT,
  );
  return (
    <DashboardListCard
      icon={overdue ? OctagonAlert : Wrench}
      tint={overdue ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning"}
      title={overdue ? "Maintenance Overdue" : "Maintenance Due"}
      count={isLoading || isError ? undefined : total}
      description={overdue ? "Services past their due date" : "Services due in the next 14 days"}
      actionLabel="View Maintenance Records"
      actionHref="/fleet/maintenance"
      status={{
        isLoading,
        isError,
        onRetry,
        isEmpty: total === 0,
        emptyText: overdue ? "Nothing overdue." : "No services due soon.",
      }}
    >
      {shownRecords.map((r) => {
        const vehicle = vehicleLabel(r.vehicleId);
        const plate = r.vehicleRegistrationNumber || vehicle.plate;
        return (
          <DashboardListRow
            key={`record-${r.id}`}
            visual={<RowIcon icon={Wrench} />}
            title={vehicle.plate === "-" ? plate : vehicle.name}
            subtitle={[
              plate,
              r.description || r.maintenanceType,
              r.technician,
            ].filter(Boolean).join(" · ")}
            right={(
              <RowPill className={overdue ? "border-destructive/30 text-destructive" : "border-warning/30 text-warning"}>
                {dueLabel(
                  r.scheduledDate,
                  overdue,
                )}
              </RowPill>
            )}
          />
        );
      })}
      {profiles.slice(
        0,
        ROW_LIMIT - shownRecords.length,
      ).map((p) => {
        const vehicle = vehicleLabel(p.vehicleId);
        const odometer = p.currentMileage != null ? `${p.currentMileage.toLocaleString("en-US")} km` : "-";
        return (
          <DashboardListRow
            key={p.id}
            visual={<RowIcon icon={Wrench} />}
            title={vehicle.name}
            subtitle={`${vehicle.plate} · ${p.serviceLabel} · Odometer ${odometer}`}
            right={(
              <RowPill className={overdue ? "border-destructive/30 text-destructive" : "border-warning/30 text-warning"}>
                {dueLabel(
                  p.nextDueDate,
                  overdue,
                )}
              </RowPill>
            )}
          />
        );
      })}
    </DashboardListCard>
  );
}
