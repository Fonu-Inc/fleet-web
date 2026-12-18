import type {
  FleetOverviewOperationalVehicle, MaintenanceRecord,
} from "@truckmoov/api/fleet";
import type { VehicleLabel } from "./DashboardListCard";
import { differenceInCalendarDays } from "date-fns";
import {
  Construction, Truck, Wrench,
} from "lucide-react";
import {
  DashboardListCard, DashboardListRow, RowIcon, RowPill,
} from "./DashboardListCard";

const ROW_LIMIT = 5;

/** First place name in an address: "VI, Lagos" → "VI". */
function place(address: string | null): string | null {
  return address?.split(",")[0]?.trim() || null;
}

function routeLabel(vehicle: FleetOverviewOperationalVehicle): string {
  const from = place(vehicle.pickupAddress);
  const to = place(vehicle.dropoffAddress);
  if (from && to)
    return `${from} → ${to}`;
  return vehicle.jobReference ? `Job ${vehicle.jobReference}` : "No active job";
}

const JOB_STATUS_PILL: Record<string, string> = {
  "assigned": "Assigned",
  "accepted": "Assigned",
  "en-route": "En route",
  "en_route": "En route",
  "arrived": "Arrived",
  "arrived_pickup": "Arrived",
  "arrived_dropoff": "Arrived",
  "loaded": "Loaded",
  "in_progress": "In progress",
};

/** The job's own state, or "Driving" for a vehicle tracking shows moving with no job. */
function operationPill(vehicle: FleetOverviewOperationalVehicle) {
  if (vehicle.source === "tracking")
    return "Driving";
  return (vehicle.jobStatus && JOB_STATUS_PILL[vehicle.jobStatus]) || "On a job";
}

/** Active vehicles with the driver and route they are currently running. */
export function VehiclesInOperationCard({
  vehicles,
  vehicleLabel,
  isLoading,
  isError,
  onRetry,
  individual = false,
}: {
  vehicles: FleetOverviewOperationalVehicle[];
  vehicleLabel: (id: string | null) => VehicleLabel;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  /** Owner-operator copy: they run their own vehicles, not jobs. */
  individual?: boolean;
}) {
  return (
    <DashboardListCard
      icon={Truck}
      tint="bg-success/10 text-success"
      title="Vehicles in Operation"
      count={isLoading || isError ? undefined : vehicles.length}
      description={individual ? "Vehicles with a tracker reporting right now" : "On a job or driving right now"}
      actionLabel="View All Vehicles"
      actionHref="/fleet"
      status={{
        isLoading,
        isError,
        onRetry,
        isEmpty: vehicles.length === 0,
        emptyText: "No vehicles in operation.",
      }}
    >
      {vehicles.slice(
        0,
        ROW_LIMIT,
      ).map((vehicle) => {
        const label = vehicleLabel(vehicle.vehicleId);
        return (
          <DashboardListRow
            key={vehicle.vehicleId}
            visual={<RowIcon icon={Truck} />}
            title={label.plate === "-" ? vehicle.plateNumber : label.name}
            subtitle={[
              vehicle.plateNumber,
              ...(individual
                ? []
                : [
                    vehicle.driverName ?? "Unassigned",
                    vehicle.source === "tracking" ? "Driving, no job" : routeLabel(vehicle),
                  ]),
            ].join(" · ")}
            right={individual && vehicle.motion === "idle"
              ? <RowPill className="border-muted-foreground/30 text-muted-foreground">Parked</RowPill>
              : <RowPill className="border-success/30 text-success">{individual ? "Driving" : operationPill(vehicle)}</RowPill>}
          />
        );
      })}
    </DashboardListCard>
  );
}

type WorkshopStatus = "in_maintenance" | "in_progress" | "scheduled" | "overdue";

const workshopPill: Record<WorkshopStatus, {
  label: string; className: string;
}> = {
  in_maintenance: {
    label: "In Maintenance", className: "border-warning/30 text-warning",
  },
  in_progress: {
    label: "In Progress", className: "border-warning/30 text-warning",
  },
  scheduled: {
    label: "Scheduled", className: "border-primary/30 text-primary",
  },
  overdue: {
    label: "Overdue", className: "border-destructive/30 text-destructive",
  },
};

function workshopStatus(r: MaintenanceRecord | null): WorkshopStatus {
  if (!r)
    return "in_maintenance";
  if (r.status === "in_progress")
    return "in_progress";
  if (r.scheduledDate && differenceInCalendarDays(
    new Date(r.scheduledDate),
    new Date(),
  ) < 0) {
    return "overdue";
  }
  return "scheduled";
}

const plural = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

/** "in 3 days" / "due today" / "2 days overdue" for a booked service; "4 days in workshop" once it has started. */
function daysLabel(r: MaintenanceRecord) {
  if (!r.scheduledDate)
    return null;
  const ahead = differenceInCalendarDays(
    new Date(r.scheduledDate),
    new Date(),
  );
  if (r.status === "in_progress")
    return ahead < 0 ? `${plural(-ahead)} in workshop` : "in workshop since today";
  if (ahead === 0)
    return "due today";
  return ahead > 0 ? `in ${plural(ahead)}` : `${plural(-ahead)} overdue`;
}

export type WorkshopVehicle = {
  vehicleId: string;
  /** Its open maintenance record, when it has one. */
  record: MaintenanceRecord | null;
};

/** Vehicles whose status is In Maintenance, the same count the Vehicles page shows. */
export function VehiclesInMaintenanceCard({
  vehicles,
  vehicleLabel,
  isLoading,
  isError,
  onRetry,
}: {
  vehicles: WorkshopVehicle[];
  vehicleLabel: (id: string | null) => VehicleLabel;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  return (
    <DashboardListCard
      icon={Construction}
      tint="bg-warning/10 text-warning"
      title="Vehicles in Maintenance"
      count={isLoading || isError ? undefined : vehicles.length}
      description="Vehicles currently at a workshop"
      actionLabel="View Maintenance"
      actionHref="/fleet/maintenance"
      status={{
        isLoading, isError, onRetry, isEmpty: vehicles.length === 0, emptyText: "No vehicles in maintenance.",
      }}
    >
      {vehicles.slice(
        0,
        ROW_LIMIT,
      ).map(({
        vehicleId, record: r,
      }) => {
        const pill = workshopPill[workshopStatus(r)];
        const vehicle = vehicleLabel(vehicleId);
        const plate = r?.vehicleRegistrationNumber || vehicle.plate;
        return (
          <DashboardListRow
            key={vehicleId}
            visual={<RowIcon icon={Wrench} />}
            title={vehicle.plate === "-" ? plate : vehicle.name}
            subtitle={[
              plate,
              r?.description || r?.maintenanceType,
              r?.workshop || r?.technician,
              r && daysLabel(r),
            ].filter(Boolean).join(" · ")}
            right={<RowPill className={pill.className}>{pill.label}</RowPill>}
          />
        );
      })}
    </DashboardListCard>
  );
}
