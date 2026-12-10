import {
  useDrivers, useViolations,
} from "@truckmoov/api/fleet";
import {
  useCallback, useMemo, useState,
} from "react";
import { ViolationEventsTab } from "@/features/fleet/components/ui/violations/ViolationEventsTab";

/**
 * Violations tab: the per-vehicle Violation Events card. Reads the same
 * `/fleet/violations` summary as the Violations page and keeps this vehicle's
 * events. The tab mounts only when opened, so nothing loads before that.
 */
export function VehicleDetailsViolationsTab({
  vehicleId,
  plate,
}: {
  vehicleId: string;
  plate: string;
}) {
  // ponytail: /fleet/violations has no vehicle filter, so the fleet-wide
  // summary (newest 500) is filtered here. Send vehicle_id once it exists.
  const violationsQuery = useViolations({ entity: "vehicles" });
  const driversQuery = useDrivers();
  const [
    search,
    setSearch,
  ] = useState("");

  const items = useMemo(
    () => (violationsQuery.data?.data.items ?? []).filter(e => e.vehicleId === vehicleId),
    [
      violationsQuery.data?.data.items,
      vehicleId,
    ],
  );
  const driversById = useMemo(
    () => new Map((driversQuery.data?.data ?? []).map(d => [
      d.id,
      d.name,
    ])),
    [driversQuery.data?.data],
  );
  const driverName = useCallback(
    (id: string | null) => (id && driversById.get(id)) || "-",
    [driversById],
  );
  const vehiclePlate = useCallback(
    () => plate || "-",
    [plate],
  );

  return (
    <ViolationEventsTab
      scoped
      items={items}
      driverName={driverName}
      vehiclePlate={vehiclePlate}
      search={search}
      onSearchChange={setSearch}
      isLoading={violationsQuery.isLoading}
      isError={violationsQuery.isError}
      onRetry={() => void violationsQuery.refetch()}
    />
  );
}
