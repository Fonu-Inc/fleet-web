import type { FleetViolation } from "@truckmoov/api/fleet";
import type { ViolationVehicle } from "@/features/fleet/components/ui/violations/VehicleViolationsTab";
import type { SeverityFilter } from "@/features/fleet/components/ui/violations/ViolationsSeverityFilter";
import {
  Download, Eye, MapPin, Search,
} from "lucide-react";
import { useState } from "react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { ViolationsSeverityFilter } from "@/features/fleet/components/ui/violations/ViolationsSeverityFilter";
import { ViolationsTableState } from "@/features/fleet/components/ui/violations/ViolationsTableState";
import {
  capitalize, CARD_CLASS, downloadViolationsCsv, EXPORT_BUTTON_CLASS, formatViolationDate, formatViolationDateCompact, GHOST_ROW_BUTTON_CLASS, INPUT_CLASS, PILL_SHADOW_CLASS, SEARCH_ICON_CLASS, SEVERITY_CLASS, TABLE_CLASS, TBODY_CLASS, TD_CLASS, TH_CLASS, TH_RIGHT_CLASS, THEAD_CLASS, TR_CLASS, violationTypeLabel,
} from "@/features/fleet/components/ui/violations/violationsUi";

function location(e: FleetViolation) {
  return e.latitude != null && e.longitude != null
    ? `${e.latitude.toFixed(4)}, ${e.longitude.toFixed(4)}`
    : "-";
}

/**
 * Violation Events sub-tab — one row per violation. Pass `vehicle` to
 * add the leading Vehicle column (name + plate). `typeLabel`
 * overrides the violation-type wording. `scoped` is the vehicle details
 * dialog's card: one vehicle's events, no Vehicle column.
 */
export function ViolationEventsTab({
  items,
  driverName,
  vehiclePlate,
  vehicle,
  scoped = false,
  typeLabel = violationTypeLabel,
  search,
  onSearchChange,
  isLoading,
  isError,
  onRetry,
}: {
  items: FleetViolation[];
  driverName: (id: string | null) => string;
  vehiclePlate: (id: string | null) => string;
  vehicle?: (id: string) => ViolationVehicle;
  scoped?: boolean;
  typeLabel?: (type: string) => string;
  search: string;
  onSearchChange: (v: string) => void;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const [
    selected,
    setSelected,
  ] = useState<FleetViolation | null>(null);
  const [
    severity,
    setSeverity,
  ] = useState<SeverityFilter>("all");

  const vehicleCell = (e: FleetViolation) => (
    <td className={TD_CLASS}>
      {e.vehicleId && vehicle
        ? (
            <div className="min-w-0">
              <p className="font-medium truncate">{vehicle(e.vehicleId).name}</p>
              <p className="text-xs text-muted-foreground truncate">{vehicle(e.vehicleId).plate}</p>
            </div>
          )
        : "-"}
    </td>
  );
  const showVehicle = !!vehicle && !scoped;

  const q = search.trim().toLowerCase();
  const filtered = items.filter(e => (severity === "all" || e.severity === severity)
    && (!q || [
      driverName(e.driverId),
      vehiclePlate(e.vehicleId),
      e.id,
    ].some(f => f.toLowerCase().includes(q))));

  const searchRow = (
    <div className={scoped ? "flex gap-2" : "flex flex-wrap items-center gap-2"}>
      <div className={scoped ? "relative flex-1" : "relative flex-1 min-w-[200px]"}>
        <Search className={SEARCH_ICON_CLASS} />
        <input
          className={INPUT_CLASS}
          placeholder={scoped ? "Search violations..." : "Search by driver, vehicle or event ID..."}
          value={search}
          onChange={e => onSearchChange(e.target.value)}
        />
      </div>
      <ViolationsSeverityFilter
        value={severity}
        onChange={setSeverity}
        large={scoped}
      />
    </div>
  );

  const handleExport = () => downloadViolationsCsv(
    "violation_events",
    [
      "Event ID",
      "Driver",
      "Vehicle",
      "Violation Type",
      "Trigger",
      "Recorded",
      "Threshold",
      "Severity",
      "Location",
      "Date & Time",
    ],
    filtered.map(e => [
      e.id,
      driverName(e.driverId),
      vehiclePlate(e.vehicleId),
      typeLabel(e.type),
      e.ruleName,
      e.recordedValue,
      e.threshold,
      capitalize(e.severity),
      location(e),
      formatViolationDate(e.occurredAt),
    ]),
  );

  return (
    <div className={CARD_CLASS}>
      <div className={scoped ? "p-6 pb-4 flex flex-row items-start justify-between gap-4 space-y-0" : "flex flex-col p-6 pb-4 space-y-4"}>
        <div className={scoped ? "contents" : "flex items-start justify-between gap-3"}>
          <div>
            <h3 className={scoped ? "font-semibold tracking-tight text-foreground font-display text-base" : "text-base font-semibold leading-none tracking-tight text-foreground font-display"}>Violation Events</h3>
            <p className="text-sm text-muted-foreground">
              {scoped
                ? "Every violation this vehicle has been involved in, with the driver at the time."
                : "Individual incidents that met an active violation rule."}
            </p>
          </div>
          <button
            type="button"
            className={EXPORT_BUTTON_CLASS}
            onClick={handleExport}
          >
            <Download className="h-4 w-4 mr-2" />
            Export Data
          </button>
        </div>
        {!scoped && searchRow}
      </div>
      <div className={scoped ? "p-6 pt-0 space-y-3" : "p-6 pt-0"}>
        {scoped && searchRow}
        <div className={scoped ? "overflow-x-auto rounded-xl border" : "contents"}>
          <div className="relative w-full overflow-auto">
            <table className={scoped ? `${TABLE_CLASS} min-w-[1000px]` : TABLE_CLASS}>
              <thead className={THEAD_CLASS}>
                <tr className={TR_CLASS}>
                  {showVehicle && <th className={TH_CLASS}>Vehicle</th>}
                  <th className={TH_CLASS}>Driver</th>
                  <th className={TH_CLASS}>Violation Type</th>
                  <th className={TH_CLASS}>{scoped ? "Triggered Rule" : "Trigger"}</th>
                  <th className={TH_CLASS}>Recorded</th>
                  <th className={TH_CLASS}>Threshold</th>
                  <th className={TH_CLASS}>Severity</th>
                  <th className={TH_CLASS}>Location</th>
                  <th className={TH_CLASS}>Date & Time</th>
                  <th className={TH_RIGHT_CLASS}>Action</th>
                </tr>
              </thead>
              <tbody className={TBODY_CLASS}>
                <ViolationsTableState
                  colSpan={showVehicle ? 10 : 9}
                  isLoading={isLoading}
                  isError={isError}
                  onRetry={onRetry}
                  isEmpty={filtered.length === 0}
                  emptyText={q || severity !== "all" ? "No events match your filters." : "No violation events recorded."}
                />
                {!isLoading && !isError && filtered.map(e => (
                  <tr
                    key={e.id}
                    className={TR_CLASS}
                  >
                    {showVehicle && vehicleCell(e)}
                    <td className={`${TD_CLASS} font-medium whitespace-nowrap`}>{driverName(e.driverId)}</td>
                    <td className={TD_CLASS}>{typeLabel(e.type)}</td>
                    <td className={`${TD_CLASS} text-sm`}>{e.ruleName}</td>
                    <td className={TD_CLASS}>{e.recordedValue}</td>
                    <td className={TD_CLASS}>{e.threshold}</td>
                    <td className={TD_CLASS}>
                      <div className={`${PILL_SHADOW_CLASS} ${SEVERITY_CLASS[e.severity]}`}>{capitalize(e.severity)}</div>
                    </td>
                    <td className={`${TD_CLASS} whitespace-nowrap`}>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-destructive" />
                        {location(e)}
                      </span>
                    </td>
                    <td className={`${TD_CLASS} whitespace-nowrap`}>{scoped ? formatViolationDateCompact(e.occurredAt) : formatViolationDate(e.occurredAt)}</td>
                    <td className={`${TD_CLASS} text-right`}>
                      <button
                        type="button"
                        className={GHOST_ROW_BUTTON_CLASS}
                        onClick={() => setSelected(e)}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View Event
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <ViolationEventDialog
        event={selected}
        onClose={() => setSelected(null)}
        driverName={driverName}
        vehiclePlate={vehiclePlate}
        vehicle={vehicle}
        typeLabel={typeLabel}
      />
    </div>
  );
}

/** The "Violation Event Details" dialog a View Event / View Details row button opens. */
export function ViolationEventDialog({
  event,
  onClose,
  driverName,
  vehiclePlate,
  vehicle,
  typeLabel = violationTypeLabel,
  description = "Incident details and the location at the time of the violation.",
}: {
  event: FleetViolation | null;
  onClose: () => void;
  driverName: (id: string | null) => string;
  vehiclePlate: (id: string | null) => string;
  vehicle?: (id: string) => ViolationVehicle;
  typeLabel?: (type: string) => string;
  description?: string;
}) {
  return (
    <Dialog
      open={!!event}
      onOpenChange={open => !open && onClose()}
    >
      <DialogContent className="sm:max-w-[760px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Violation Event Details</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {event && (
          <div className="space-y-4 text-sm min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold">{typeLabel(event.type)}</h3>
              <div className={`${PILL_SHADOW_CLASS} ${SEVERITY_CLASS[event.severity]}`}>{capitalize(event.severity)}</div>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
              {[
                [
                  "Vehicle",
                  event.vehicleId && vehicle
                    ? [
                        vehicle(event.vehicleId).name,
                        vehicle(event.vehicleId).plate,
                      ].filter(v => v !== "-").join(" · ")
                    : vehiclePlate(event.vehicleId),
                ],
                [
                  "Driver at time of incident",
                  driverName(event.driverId),
                ],
                [
                  "Date & Time",
                  formatViolationDate(event.occurredAt),
                ],
                [
                  "Triggered Rule",
                  event.ruleName,
                ],
                [
                  "Recorded Value",
                  event.recordedValue,
                ],
                [
                  "Rule Threshold",
                  event.threshold,
                ],
                [
                  "Location",
                  location(event),
                ],
              ].map(([
                label,
                value,
              ]) => (
                <div
                  key={label}
                  className="min-w-0"
                >
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="font-medium break-words mt-1">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
