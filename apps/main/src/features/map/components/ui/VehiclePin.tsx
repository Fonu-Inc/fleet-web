import type { TrackingVehicle } from "@truckmoov/api/fleet";
import type { LucideIcon } from "lucide-react";
import type { VehicleDetail } from "@/features/map/lib/vehicleDetails";
import {
  Battery, Gauge, MapPin, Route, Signal,
} from "lucide-react";
import {
  pinSummary, shownValue,
} from "@/features/map/lib/vehicleDetails";
import { cn } from "@/lib/utils";

/** One labelled line of the vehicle summary: icon, then the value. */
export function PinRow({
  label, icon: Icon, value, className,
}: {
  label: string; icon: LucideIcon; value: string; className?: string;
}) {
  return (
    <span
      className={cn(
        "flex min-w-0 items-start gap-2",
        className,
      )}
      aria-label={`${label}: ${value}`}
      title={label}
    >
      <Icon
        className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span className="min-w-0 break-words">{value}</span>
    </span>
  );
}

/** One tile of the expanded card's metrics row. */
export function PinMetric({
  label, icon: Icon, value,
}: {
  label: string; icon: LucideIcon; value: string;
}) {
  return (
    <div
      className="min-w-0 px-1 py-3 text-center"
      aria-label={`${label}: ${value}`}
    >
      <Icon
        className="mx-auto mb-1 h-4 w-4 text-muted-foreground"
        aria-hidden="true"
      />
      <div
        className="text-xs font-semibold leading-tight"
        title={value}
      >
        {shownValue(value)}
      </div>
      <div className="mt-1 text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

/** Signal, battery, average speed and distance: the collapsed card's and the popup's summary line. */
export function PinSummaryLine({ summary }: { summary: ReturnType<typeof pinSummary> }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-2">
      <PinRow
        label="Signal strength"
        icon={Signal}
        value={summary.signal}
      />
      <PinRow
        label="Battery"
        icon={Battery}
        value={summary.battery}
      />
      <PinRow
        label="Average speed (today)"
        icon={Gauge}
        value={summary.averageSpeed}
      />
      <PinRow
        label="Distance covered"
        icon={Route}
        value={summary.distance}
      />
    </div>
  );
}

/** The marker popup: rendered to static HTML for Leaflet, on the themed `owner-tracking-popup` surface. */
export function VehiclePinPopup({
  vehicle, detail, name, registration,
}: {
  vehicle: TrackingVehicle; detail?: VehicleDetail; name: string; registration: string;
}) {
  const summary = pinSummary(
    vehicle,
    detail,
  );
  return (
    <div
      className="w-[230px] p-3 text-foreground sm:w-[280px]"
      style={{ fontFamily: "Inter, sans-serif" }}
    >
      <div
        className="space-y-3 text-xs"
        data-testid="pin-summary"
      >
        <div className="pr-4">
          <div className="font-display text-sm font-semibold">{name}</div>
          <div className="text-muted-foreground">{registration}</div>
        </div>
        <div className="border-b border-border pb-2">
          <PinRow
            label="Location"
            icon={MapPin}
            value={summary.location}
          />
        </div>
        <PinSummaryLine summary={summary} />
      </div>
    </div>
  );
}
