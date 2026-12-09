import type { DispatchJob } from "@truckmoov/api/dispatch";
import type {
  FleetDriver, RecommendDriversQuery, RecommendedDriver, RecommendedVehicle, Vehicle, VehicleType,
} from "@truckmoov/api/fleet";
import { useQuery } from "@tanstack/react-query";
import {
  getRecommendDriversQueryOptions,
  getRecommendVehiclesQueryOptions,
  useDrivers,
  useVehicles,
} from "@truckmoov/api/fleet";
import {
  Fuel, Gauge, Loader2, Package, Search, Truck, User,
} from "lucide-react";
import {
  useEffect, useMemo, useState,
} from "react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { ScrollArea } from "@/components/shadcn/scroll-area";
import { getPerformanceBand } from "@/features/drivers/utils/driverPerformance";
import { cn } from "@/lib/utils";

export type AssignResourceKind = "driver" | "vehicle";

type AssignResourceDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: AssignResourceKind;
  job: DispatchJob | null;
  /** Called with the selected driver id or vehicle id. */
  onAssign: (id: string) => void;
  /** When true, the CTA reads "Recommend" instead of "Assign". */
  recommendOnly?: boolean;
};

const UNSCORED_BAND = "bg-muted text-muted-foreground border-border";
const UNAVAILABLE_BADGE = "bg-destructive/10 text-destructive border-destructive/30";

function driverPerformance(d: FleetDriver) {
  return d.behaviorScore ?? d.performanceScore ?? null;
}

function vehicleCapacityTonnes(v: Vehicle) {
  return v.capacityWeightKg ? v.capacityWeightKg / 1000 : v.capacity;
}

const VEHICLE_TYPES: VehicleType[] = [
  "truck",
  "van",
  "trailer",
];
// Fleet ranks every driver or vehicle; this is its ceiling, so the whole fleet comes back.
const RANK_ALL = 500;

// What fleet needs to judge fit and availability for this job.
function rankParams(job: DispatchJob | null): NonNullable<RecommendDriversQuery["params"]> {
  const type = job?.required_vehicle_type as VehicleType | undefined;
  return {
    limit: RANK_ALL,
    requiredWeightKg: job?.load_weight_kg || undefined,
    vehicleType: type && VEHICLE_TYPES.includes(type) ? type : undefined,
    pickupLat: job?.pickup?.latitude || undefined,
    pickupLng: job?.pickup?.longitude || undefined,
  };
}

type DriverRow = {
  rank: RecommendedDriver; driver?: FleetDriver;
};
type VehicleRow = {
  rank: RecommendedVehicle; vehicle?: Vehicle;
};

export function AssignResourceDialog({
  open,
  onOpenChange,
  kind,
  job,
  onAssign,
  recommendOnly = false,
}: AssignResourceDialogProps) {
  const [
    query,
    setQuery,
  ] = useState("");
  const [
    selectedId,
    setSelectedId,
  ] = useState<string | null>(null);

  useEffect(
    () => {
      if (open) {
        setQuery("");
        setSelectedId(null);
      }
    },
    [
      open,
      kind,
    ],
  );

  const driversQuery = useDrivers();
  const vehiclesQuery = useVehicles();
  // Fleet decides availability: licence expiry, active jobs, workshop visits and status.
  const params = rankParams(job);
  const driverRanksQuery = useQuery({
    ...getRecommendDriversQueryOptions({ params }),
    enabled: open && kind === "driver",
  });
  const vehicleRanksQuery = useQuery({
    ...getRecommendVehiclesQueryOptions({ params }),
    enabled: open && kind === "vehicle",
  });

  const driverRows = useMemo<DriverRow[]>(
    () => {
      const byId = new Map((driversQuery.data?.data ?? []).map(d => [
        d.id,
        d,
      ]));
      return (driverRanksQuery.data?.data ?? []).map(rank => ({
        rank, driver: byId.get(rank.driverId),
      }));
    },
    [
      driversQuery.data?.data,
      driverRanksQuery.data?.data,
    ],
  );
  const vehicleRows = useMemo<VehicleRow[]>(
    () => {
      const byId = new Map((vehiclesQuery.data?.data ?? []).map(v => [
        v.id,
        v,
      ]));
      return (vehicleRanksQuery.data?.data ?? []).map(rank => ({
        rank, vehicle: byId.get(rank.vehicleId),
      }));
    },
    [
      vehiclesQuery.data?.data,
      vehicleRanksQuery.data?.data,
    ],
  );

  const ranksQuery = kind === "driver" ? driverRanksQuery : vehicleRanksQuery;
  const isListLoading = ranksQuery.isLoading;

  const q = query.toLowerCase();
  const listDrivers = driverRows.filter(
    ({
      rank, driver,
    }) => rank.driverName.toLowerCase().includes(q) || driver?.phone?.toLowerCase().includes(q),
  );
  const listVehicles = vehicleRows.filter(
    ({ rank }) => rank.plateNumber.toLowerCase().includes(q) || `${rank.make ?? ""} ${rank.model ?? ""}`.toLowerCase().includes(q),
  );
  const availableCount = kind === "driver"
    ? listDrivers.filter(r => r.rank.available).length
    : listVehicles.filter(r => r.rank.available).length;

  const ctaLabel = recommendOnly
    ? kind === "driver" ? "Recommend Driver" : "Recommend Vehicle"
    : kind === "driver" ? "Assign Driver" : "Assign Vehicle";

  const rowClassName = (active: boolean, available: boolean) => cn(
    "w-full text-left rounded-xl border p-3 transition-all",
    !available
      ? "border-border/40 opacity-60 cursor-not-allowed"
      : active ? "border-primary bg-primary/5 shadow-sm" : "border-border/60 hover:border-primary/50 hover:bg-accent/30",
  );

  const renderDriverRow = ({
    rank, driver: d,
  }: DriverRow) => {
    const perf = d ? driverPerformance(d) : null;
    return (
      <button
        key={rank.driverId}
        type="button"
        disabled={!rank.available}
        onClick={() => setSelectedId(rank.driverId)}
        className={rowClassName(
          selectedId === rank.driverId,
          rank.available,
        )}
      >
        <div className="flex items-start gap-3">
          <div className="relative h-9 w-9 shrink-0 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="h-4 w-4 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-medium truncate">{rank.driverName}</p>
              <Badge
                variant="outline"
                className="text-[10px] capitalize"
              >
                {rank.status}
              </Badge>
              {!rank.available && (
                <Badge
                  variant="outline"
                  className={`text-[10px] ${UNAVAILABLE_BADGE}`}
                >
                  {`Unavailable: ${rank.unavailableReason ?? "not free"}`}
                </Badge>
              )}
            </div>
            <div className="mt-1 flex items-center gap-3 text-[11px] text-muted-foreground flex-wrap">
              <span className={cn(
                "flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-medium",
                perf === null ? UNSCORED_BAND : getPerformanceBand(perf).className,
              )}
              >
                <Gauge className="h-3 w-3" />
                {perf === null ? "Unscored" : `${Math.round(perf)}% performance`}
              </span>
              <span>
                {d?.trips ?? 0}
                {" "}
                trips
              </span>
              {rank.vehicle && <span>{rank.vehicle.plateNumber}</span>}
              {d?.phone && <span>{d.phone}</span>}
            </div>
          </div>
        </div>
      </button>
    );
  };

  const renderVehicleRow = ({
    rank, vehicle: v,
  }: VehicleRow) => (
    <button
      key={rank.vehicleId}
      type="button"
      disabled={!rank.available}
      onClick={() => setSelectedId(rank.vehicleId)}
      className={rowClassName(
        selectedId === rank.vehicleId,
        rank.available,
      )}
    >
      <div className="flex items-start gap-3">
        <div className="relative h-9 w-9 shrink-0 rounded-full bg-primary/10 flex items-center justify-center">
          <Truck className="h-4 w-4 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-medium truncate">{rank.plateNumber}</p>
            {rank.type && (
              <Badge
                variant="outline"
                className="text-[10px] capitalize"
              >
                {rank.type}
              </Badge>
            )}
            <Badge
              variant="outline"
              className={cn(
                "text-[10px]",
                rank.available ? "bg-success/15 text-success border-success/30" : UNAVAILABLE_BADGE,
              )}
            >
              {rank.available ? "Available" : `Unavailable: ${rank.unavailableReason ?? rank.status}`}
            </Badge>
          </div>
          <div className="mt-1 flex items-center gap-3 text-[11px] text-muted-foreground flex-wrap">
            <span>
              {[
                rank.make,
                rank.model,
              ].filter(Boolean).join(" ")}
              {v?.year ? ` · ${v.year}` : ""}
            </span>
            {v && vehicleCapacityTonnes(v) !== null && (
              <span className="flex items-center gap-1">
                <Package className="h-3 w-3" />
                Capacity
                {" "}
                {vehicleCapacityTonnes(v)}
                t
              </span>
            )}
            {typeof v?.fuelLevelPercent === "number" && (
              <span className="flex items-center gap-1">
                <Fuel className="h-3 w-3" />
                Fuel
                {" "}
                {v.fuelLevelPercent}
                %
              </span>
            )}
          </div>
        </div>
      </div>
    </button>
  );

  const emptyList = kind === "driver" ? listDrivers.length === 0 : listVehicles.length === 0;

  const renderListView = () => {
    if (ranksQuery.isError) {
      return (
        <div className="py-10 text-center text-sm">
          <p className="text-destructive">{ranksQuery.error?.message ?? "Unable to load availability"}</p>
          <Button
            variant="link"
            onClick={() => void ranksQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      );
    }
    if (isListLoading) {
      return (
        <div className="py-10 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      );
    }
    if (emptyList) {
      return (
        <p className="py-10 text-center text-sm text-muted-foreground">
          No
          {" "}
          {kind === "driver" ? "drivers" : "vehicles"}
          {" "}
          found.
        </p>
      );
    }
    return kind === "driver"
      ? listDrivers.map(d => renderDriverRow(d))
      : listVehicles.map(v => renderVehicleRow(v));
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-w-2xl p-0 overflow-hidden">
        <DialogHeader className="p-5 pb-3">
          <DialogTitle className="flex items-center gap-2">
            {kind === "driver" ? <User className="h-4 w-4 text-primary" /> : <Truck className="h-4 w-4 text-primary" />}
            {kind === "driver" ? "Recommend a Driver" : "Recommend a Vehicle"}
          </DialogTitle>
          <DialogDescription>
            {`${kind === "driver" ? "Drivers" : "Vehicles"}${job?.reference ? ` for ${job.reference}` : ""}, best fit first. Unavailable ones are listed last with the reason. Drivers and vehicles are assigned independently.`}
          </DialogDescription>
        </DialogHeader>

        <div className="relative px-5">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={kind === "driver" ? "Search drivers..." : "Search vehicles..."}
              className="pl-9"
            />
          </div>

          <ScrollArea className="h-[46vh] pr-3">
            <div className="space-y-2 pb-4">
              {renderListView()}
            </div>
          </ScrollArea>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border/60 p-4">
          <span className="text-xs text-muted-foreground">
            {availableCount}
            {" "}
            available
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!selectedId}
              onClick={() => {
                if (selectedId)
                  onAssign(selectedId);
              }}
            >
              {ctaLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
