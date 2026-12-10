import type { Vehicle } from "@truckmoov/api/fleet";
import {
  Download, Eye, FileText,
} from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { CARD_CLASS } from "@/features/fleet/components/ui/violations/violationsUi";

const SUBMITTED_BADGE_CLASS = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 shadow-none border-muted-foreground/20 bg-muted-foreground/10 text-muted-foreground hover:bg-muted-foreground/10 dark:border-muted-foreground/20 dark:bg-muted-foreground/10 dark:text-muted-foreground";

/** Vehicle Info tab: the vehicle's records and its licence document. */
export function VehicleDetailsInfoTab({ vehicle }: { vehicle: Vehicle }) {
  const plate = vehicle.registrationNumber || vehicle.plateNumber;
  const rows: [string, string | number | null | undefined][] = [
    [
      "Vehicle Registration Number",
      plate,
    ],
    [
      "Type of Vehicle",
      vehicle.type,
    ],
    [
      "Vehicle Make",
      vehicle.make,
    ],
    [
      "Vehicle Model",
      vehicle.model,
    ],
    [
      "Year",
      vehicle.year,
    ],
    // ponytail: Vehicle has no engineNumber field.
    [
      "Engine No",
      null,
    ],
    [
      "Chassis No",
      vehicle.vin,
    ],
    // ponytail: Vehicle has no color field.
    [
      "Color",
      null,
    ],
    // ponytail: Vehicle has no engineCapacity field.
    [
      "Engine Capacity",
      null,
    ],
    // ponytail: Vehicle has no odometer reading.
    [
      "ODO Meter Readings",
      null,
    ],
    // ponytail: Vehicle has no purchaseType (new / used) field.
    [
      "Type of Purchase",
      null,
    ],
  ];

  return (
    <div className={CARD_CLASS}>
      <div className="flex flex-col space-y-1.5 p-6 pb-3">
        <h3 className="tracking-tight text-foreground font-display text-sm font-medium">Vehicle Information</h3>
        <p className="text-sm text-muted-foreground mt-1.5">Vehicle records, fleet membership, and operational details.</p>
      </div>
      <div className="p-6 pt-0 space-y-3">
        {rows.map(([
          label,
          value,
        ]) => (
          <div
            key={label}
            className="flex justify-between gap-4 text-sm"
          >
            <span className="text-muted-foreground">{label}</span>
            <span className="text-right break-all font-mono">{value === null || value === undefined || value === "" ? "-" : value}</span>
          </div>
        ))}
        {/* ponytail: mock licence document mirroring the design. There is no
            vehicle document endpoint yet (upload, status, file URL); wire the
            file name, size, status and both buttons to it when it exists. */}
        <div className="pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{`${plate}-vehicle-license.svg`}</p>
                <p className="text-xs text-muted-foreground">Vehicle License Document · SVG · 2 KB</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className={SUBMITTED_BADGE_CLASS}>Submitted</div>
              {/* ponytail: needs a vehicle document file URL to view. */}
              <Button
                variant="outline"
                size="sm"
                disabled
              >
                <Eye className="mr-2 h-4 w-4" />
                View Vehicle License
              </Button>
              {/* ponytail: needs a vehicle document download endpoint. */}
              <Button
                variant="outline"
                size="sm"
                disabled
              >
                <Download className="mr-2 h-4 w-4" />
                Download
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
