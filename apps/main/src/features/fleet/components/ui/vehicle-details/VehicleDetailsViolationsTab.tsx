import { reportPeriodBounds } from "@truckmoov/app-core/utils/time-utils";
import { useState } from "react";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { ViolationEventsTab } from "@/features/fleet/components/ui/violations/ViolationEventsTab";

/**
 * Violations tab: every violation recorded on this vehicle, vehicle and driver rules alike,
 * paged by `/fleet/violations?vehicle_id=`. The tab mounts only when opened, so nothing loads before that.
 */
export function VehicleDetailsViolationsTab({
  vehicleId,
  plate,
}: {
  vehicleId: string;
  plate: string;
}) {
  const individual = useIsOwnerOperatorAccount();
  const [allTime] = useState(() => reportPeriodBounds("allTime"));
  return (
    <ViolationEventsTab
      scope="vehicle"
      query={{
        ...allTime,
        vehicleId,
      }}
      description={`Every violation ${plate || "this vehicle"} has been involved in${individual ? "" : ", with the driver at the time"}.`}
    />
  );
}
