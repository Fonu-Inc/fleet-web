import type {
  FleetViolation, ViolationSubject,
} from "@truckmoov/api/fleet";
import type { ViolationVehicle } from "@/features/fleet/components/ui/violations/VehicleViolationsTab";
import {
  Download, Eye, MapPin, Repeat, Search, ShieldAlert, SlidersHorizontal, TriangleAlert, Users,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { driverViolationTypeLabel } from "@/features/drivers/components/ui/violations/driverViolationsUi";
import { ViolationEventDialog } from "@/features/fleet/components/ui/violations/ViolationEventsTab";
import {
  capitalize, CARD_CLASS, downloadViolationsCsv, EXPORT_BUTTON_CLASS, formatViolationDateCompact, GHOST_ROW_BUTTON_CLASS, INPUT_CLASS, PILL_BASE_CLASS, quotaText, TABLE_CLASS, TBODY_CLASS, TD_CLASS, TH_CLASS, TH_RIGHT_CLASS, THEAD_CLASS, TR_CLASS,
} from "@/features/fleet/components/ui/violations/violationsUi";

/** Literal class names so Tailwind keeps them. */
const KPI_TONE = {
  primary: {
    bg: "bg-primary/10", text: "text-primary",
  },
  destructive: {
    bg: "bg-destructive/10", text: "text-destructive",
  },
  warning: {
    bg: "bg-warning/10", text: "text-warning",
  },
  success: {
    bg: "bg-success/10", text: "text-success",
  },
} as const;

/** This dialog's severity badge: solid destructive for critical/high, secondary otherwise (the design's own mapping). */
const SEVERITY_BADGE: Record<string, string> = {
  critical: "border-transparent bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
  high: "border-transparent bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
};
const SEVERITY_BADGE_DEFAULT = "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80";

type DriverRow = Omit<ViolationSubject, "mostFrequent"> & {
  name: string; mostFrequent: string;
};

function location(e: FleetViolation) {
  return e.latitude != null && e.longitude != null
    ? `${e.latitude.toFixed(4)}, ${e.longitude.toFixed(4)}`
    : "-";
}

/** Driver Violations → View Details: one driver's KPIs and every violation, with the vehicle driven at the time. */
export function DriverViolationDetailsDialog({
  row,
  items,
  driverName,
  vehiclePlate,
  vehicle,
  onClose,
}: {
  row: DriverRow | null;
  items: FleetViolation[];
  driverName: (id: string | null) => string;
  vehiclePlate: (id: string | null) => string;
  vehicle: (id: string) => ViolationVehicle;
  onClose: () => void;
}) {
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    selected,
    setSelected,
  ] = useState<FleetViolation | null>(null);

  const events = useMemo(
    () => (row ? items.filter(i => i.driverId === row.subjectId) : []),
    [
      items,
      row,
    ],
  );
  const vehicleCount = new Set(events.map(e => e.vehicleId).filter(Boolean)).size;

  const q = search.trim().toLowerCase();
  const filtered = q
    ? events.filter(e => [
        e.ruleName,
        e.vehicleId ? vehicle(e.vehicleId).name : "",
        vehiclePlate(e.vehicleId),
        location(e),
        driverViolationTypeLabel(e.type),
      ].join(" ").toLowerCase().includes(q))
    : events;

  const handleExport = () => downloadViolationsCsv(
    "driver-violations",
    [
      "Vehicle",
      "Violation Type",
      "Rule",
      "Recorded",
      "Threshold",
      "Severity",
      "Location",
      "Date & Time",
    ],
    filtered.map(e => [
      e.vehicleId ? `${vehicle(e.vehicleId).name} ${vehicle(e.vehicleId).plate}` : "-",
      driverViolationTypeLabel(e.type),
      e.ruleName,
      e.recordedValue,
      e.threshold,
      capitalize(e.severity),
      location(e),
      formatViolationDateCompact(e.occurredAt),
    ]),
  );

  return (
    <>
      <Dialog
        open={!!row}
        onOpenChange={(open) => {
          if (!open) {
            setSearch("");
            onClose();
          }
        }}
      >
        <DialogContent className="sm:max-w-[960px] max-h-[85vh] overflow-y-auto">
          {row && (
            <>
              <DialogHeader>
                <DialogTitle>{row.name}</DialogTitle>
                <DialogDescription>All violations recorded for this driver, with the vehicle used for each incident.</DialogDescription>
              </DialogHeader>
              <div className="space-y-5 text-sm min-w-0">
                <div className="rounded-2xl border border-border p-4 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Users className="h-5 w-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{row.name}</p>
                    <p className="text-xs text-muted-foreground">{`${vehicleCount} ${vehicleCount === 1 ? "vehicle" : "vehicles"} involved in incidents`}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {([
                    {
                      label: "Total Violations", value: row.total, Icon: TriangleAlert, tone: "primary",
                    },
                    {
                      label: "Critical", value: row.critical, Icon: ShieldAlert, tone: "destructive",
                    },
                    {
                      label: "Most Frequent", value: row.mostFrequent, Icon: Repeat, tone: "warning",
                    },
                    {
                      label: "Quota Used", value: quotaText(row.quota), Icon: SlidersHorizontal, tone: "success",
                    },
                  ] as const).map(({
                    label, value, Icon, tone,
                  }) => (
                    <div
                      key={label}
                      className="rounded-2xl border border-border p-3 flex items-center gap-3 min-w-0"
                    >
                      <div className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center ${KPI_TONE[tone].bg}`}>
                        <Icon className={`h-5 w-5 ${KPI_TONE[tone].text}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground truncate">{label}</p>
                        <p className="text-lg font-semibold truncate">{value}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="min-w-0">
                  <div className={`${CARD_CLASS} w-full min-w-0`}>
                    <div className="p-6 pb-4 flex flex-row items-start justify-between gap-4 space-y-0">
                      <div>
                        <h3 className="font-semibold tracking-tight text-foreground font-display text-base">Violation Events</h3>
                        <p className="text-sm text-muted-foreground">{`Every violation ${row.name} has committed, with the vehicle driven at the time.`}</p>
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
                    <div className="p-6 pt-0 space-y-3">
                      <div className="flex flex-wrap gap-2 w-full min-w-0">
                        <div className="relative flex-1">
                          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <input
                            className={INPUT_CLASS}
                            placeholder="Search violations..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="overflow-x-auto rounded-xl border">
                        <div className="relative w-full overflow-auto">
                          <table className={`${TABLE_CLASS} min-w-[1000px]`}>
                            <thead className={THEAD_CLASS}>
                              <tr className={TR_CLASS}>
                                <th className={TH_CLASS}>Vehicle</th>
                                <th className={TH_CLASS}>Violation Type</th>
                                <th className={TH_CLASS}>Rule</th>
                                <th className={TH_CLASS}>Recorded / Threshold</th>
                                <th className={TH_CLASS}>Severity</th>
                                <th className={TH_CLASS}>Location</th>
                                <th className={TH_CLASS}>Date & Time</th>
                                <th className={TH_RIGHT_CLASS}>Action</th>
                              </tr>
                            </thead>
                            <tbody className={TBODY_CLASS}>
                              {filtered.length === 0 && (
                                <tr className={TR_CLASS}>
                                  <td
                                    colSpan={8}
                                    className={`${TD_CLASS} py-8 text-center text-muted-foreground`}
                                  >
                                    No violations recorded for this driver.
                                  </td>
                                </tr>
                              )}
                              {filtered.map(e => (
                                <tr
                                  key={e.id}
                                  className={TR_CLASS}
                                >
                                  <td className={`${TD_CLASS} whitespace-nowrap`}>
                                    {e.vehicleId
                                      ? (
                                          <>
                                            <p className="font-medium">{vehicle(e.vehicleId).name}</p>
                                            <p className="text-xs text-muted-foreground">{vehicle(e.vehicleId).plate}</p>
                                          </>
                                        )
                                      : <p className="font-medium">-</p>}
                                  </td>
                                  <td className={`${TD_CLASS} whitespace-nowrap font-medium`}>{driverViolationTypeLabel(e.type)}</td>
                                  <td className={`${TD_CLASS} whitespace-nowrap`}>{e.ruleName}</td>
                                  <td className={`${TD_CLASS} whitespace-nowrap`}>
                                    {e.recordedValue}
                                    {" "}
                                    <span className="text-muted-foreground">{`/ ${e.threshold}`}</span>
                                  </td>
                                  <td className={TD_CLASS}>
                                    <div className={`${PILL_BASE_CLASS} ${SEVERITY_BADGE[e.severity] ?? SEVERITY_BADGE_DEFAULT}`}>{capitalize(e.severity)}</div>
                                  </td>
                                  <td className={`${TD_CLASS} whitespace-nowrap`}>
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="h-3.5 w-3.5 text-destructive" />
                                      {location(e)}
                                    </span>
                                  </td>
                                  <td className={`${TD_CLASS} whitespace-nowrap`}>{formatViolationDateCompact(e.occurredAt)}</td>
                                  <td className={`${TD_CLASS} text-right`}>
                                    <button
                                      type="button"
                                      className={GHOST_ROW_BUTTON_CLASS}
                                      onClick={() => setSelected(e)}
                                    >
                                      <Eye className="h-4 w-4 mr-1" />
                                      {" "}
                                      View Details
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      <ViolationEventDialog
        event={selected}
        onClose={() => setSelected(null)}
        driverName={driverName}
        vehiclePlate={vehiclePlate}
        vehicle={vehicle}
        typeLabel={driverViolationTypeLabel}
        description="Incident details and where the violation happened."
      />
    </>
  );
}
