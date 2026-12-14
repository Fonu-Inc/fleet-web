import type { DispatchJob } from "@truckmoov/api/dispatch";
import type {
  RecommendDriversQuery, RecommendedDriver, RecommendedVehicle,
} from "@truckmoov/api/fleet";
import {
  useInfiniteQuery, useQuery,
} from "@tanstack/react-query";
import {
  getRecommendDriversQueryOptions,
  recommendVehicles,
} from "@truckmoov/api/fleet";
import {
  Gauge, Loader2, Package, Search, Truck, User,
} from "lucide-react";
import {
  useEffect, useMemo, useRef, useState,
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
import { getScoreBand } from "@/features/drivers/utils/driverPerformance";
import { fleetVehicleClass } from "@/features/jobs/utils/jobCargo";
import { cn } from "@/lib/utils";

export type AssignResourceKind = "driver" | "vehicle";

type AssignResourceDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: AssignResourceKind;
  job: DispatchJob | null;
  /** Called with the selected driver id (and the driver's phone) or vehicle id. */
  onAssign: (id: string, phone?: string) => void;
};

const UNAVAILABLE_BADGE = "bg-destructive/10 text-destructive border-destructive/30";

// Fleet ranks every driver or vehicle; this is its ceiling, so the whole fleet comes back.
const RANK_ALL = 500;
// Vehicles arrive a page at a time, best fit first, as the list scrolls.
const VEHICLE_PAGE = 20;

// What fleet needs to judge fit and availability for this job.
function rankParams(job: DispatchJob | null): NonNullable<RecommendDriversQuery["params"]> {
  return {
    limit: RANK_ALL,
    requiredWeightKg: job?.load_weight_kg || undefined,
    requiredVolumeM3: job?.load_volume_m3 || undefined,
    vehicleType: fleetVehicleClass(job?.required_vehicle_type),
    pickupLat: job?.pickup?.latitude || undefined,
    pickupLng: job?.pickup?.longitude || undefined,
  };
}

function capacityText(kg: number) {
  return kg < 1000 ? `${Math.round(kg)} kg` : `${Math.round(kg / 100) / 10} t`;
}

export function AssignResourceDialog({
  open,
  onOpenChange,
  kind,
  job,
  onAssign,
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

  // Fleet decides availability: licence expiry, active jobs, workshop visits and status.
  const params = rankParams(job);
  const driverRanksQuery = useQuery({
    ...getRecommendDriversQueryOptions({ params }),
    enabled: open && kind === "driver",
  });
  const [
    vehicleSearch,
    setVehicleSearch,
  ] = useState("");
  useEffect(
    () => {
      const timer = setTimeout(
        () => setVehicleSearch(query.trim()),
        300,
      );
      return () => clearTimeout(timer);
    },
    [query],
  );
  const vehicleRanksQuery = useInfiniteQuery({
    queryKey: [
      "fleet",
      "recommendVehiclesPaged",
      params,
      vehicleSearch,
    ],
    queryFn: ({ pageParam }) => recommendVehicles({
      params: {
        ...params,
        limit: VEHICLE_PAGE,
        page: pageParam,
        query: vehicleSearch || undefined,
      },
    }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => {
      const meta = (last as { meta?: { totalPages?: number } }).meta;
      return meta?.totalPages && pages.length < meta.totalPages ? pages.length + 1 : undefined;
    },
    enabled: open && kind === "vehicle",
  });
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const {
    hasNextPage, isFetchingNextPage, fetchNextPage,
  } = vehicleRanksQuery;
  useEffect(
    () => {
      const sentinel = loadMoreRef.current;
      if (!sentinel || !hasNextPage)
        return;
      const observer = new IntersectionObserver((entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage)
          void fetchNextPage();
      });
      observer.observe(sentinel);
      return () => observer.disconnect();
    },
    [
      hasNextPage,
      isFetchingNextPage,
      fetchNextPage,
    ],
  );

  const driverRows = useMemo(
    () => driverRanksQuery.data?.data ?? [],
    [driverRanksQuery.data?.data],
  );
  const vehicleRows = vehicleRanksQuery.data?.pages.flatMap(page => page.data ?? []) ?? [];
  const vehicleTotal = (vehicleRanksQuery.data?.pages[0] as { meta?: { total?: number } } | undefined)?.meta?.total;

  const ranksQuery = kind === "driver" ? driverRanksQuery : vehicleRanksQuery;
  const isListLoading = ranksQuery.isLoading;

  const q = query.toLowerCase();
  const listDrivers = driverRows.filter(
    rank => rank.driverName.toLowerCase().includes(q) || rank.phone?.toLowerCase().includes(q),
  );
  const listVehicles = vehicleRows;
  const availableCount = kind === "driver"
    ? listDrivers.filter(r => r.available).length
    : listVehicles.filter(r => r.available).length;

  const ctaLabel = kind === "driver" ? "Assign Driver" : "Assign Vehicle";

  const rowClassName = (active: boolean, available: boolean) => cn(
    "w-full text-left rounded-xl border p-3 transition-all",
    !available
      ? "border-border/40 opacity-60 cursor-not-allowed"
      : active ? "border-primary bg-primary/5 shadow-sm" : "border-border/60 hover:border-primary/50 hover:bg-accent/30",
  );

  const renderDriverRow = (rank: RecommendedDriver) => {
    const score = rank.behaviorScore;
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
                getScoreBand(score).className,
              )}
              >
                <Gauge className="h-3 w-3" />
                {score === null ? "Unscored" : `${Math.round(score)} behaviour score`}
              </span>
              <span>{`${rank.completedTrips} completed trip${rank.completedTrips === 1 ? "" : "s"}`}</span>
              {rank.vehicle && <span>{rank.vehicle.plateNumber}</span>}
              {rank.phone && <span>{rank.phone}</span>}
            </div>
          </div>
        </div>
      </button>
    );
  };

  const renderVehicleRow = (rank: RecommendedVehicle) => (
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
              {rank.year ? ` · ${rank.year}` : ""}
            </span>
            {rank.capacityWeightKg !== null && (
              <span className="flex items-center gap-1">
                <Package className="h-3 w-3" />
                {`Capacity ${capacityText(rank.capacityWeightKg)}`}
              </span>
            )}
            {rank.capacityVolumeM3 !== null && (
              <span className="flex items-center gap-1">
                <Package className="h-3 w-3" />
                {`Capacity ${rank.capacityVolumeM3} m³`}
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
    if (kind === "driver")
      return listDrivers.map(d => renderDriverRow(d));
    return (
      <>
        {listVehicles.map(v => renderVehicleRow(v))}
        <div ref={loadMoreRef} />
        {vehicleRanksQuery.isFetchingNextPage && (
          <div className="flex justify-center py-3">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        )}
      </>
    );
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
            {kind === "driver" ? "Assign a Driver" : "Assign a Vehicle"}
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
            {kind === "vehicle" && vehicleTotal !== undefined
              ? `${availableCount} available of ${listVehicles.length} shown, ${vehicleTotal} matching`
              : `${availableCount} available`}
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
                if (selectedId) {
                  onAssign(
                    selectedId,
                    driverRows.find(r => r.driverId === selectedId)?.phone ?? undefined,
                  );
                }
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
