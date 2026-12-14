import type { Vehicle } from "@truckmoov/api/fleet";
import { useVehicle } from "@truckmoov/api/fleet";
import { Truck } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { VehicleDetailsDevicesTab } from "@/features/fleet/components/ui/vehicle-details/VehicleDetailsDevicesTab";
import { VehicleDetailsInfoTab } from "@/features/fleet/components/ui/vehicle-details/VehicleDetailsInfoTab";
import { VehicleDetailsMaintenanceTab } from "@/features/fleet/components/ui/vehicle-details/VehicleDetailsMaintenanceTab";
import { VehicleDetailsViolationsTab } from "@/features/fleet/components/ui/vehicle-details/VehicleDetailsViolationsTab";

// Class strings copied verbatim from the design app's vehicle details dialog.
const TABS_LIST_CLASS = "items-center justify-center rounded-xl bg-secondary/60 p-1 text-muted-foreground grid h-auto w-full grid-cols-2 sm:grid-cols-4";
const TAB_TRIGGER_CLASS = "rounded-lg px-3.5 py-1.5";
const TAB_CONTENT_CLASS = "mt-4 space-y-4";

/**
 * The design app's vehicle details dialog (My Vehicles → row menu → View
 * Details). Only the tabs marked Ready are built: Vehicle Info, Devices,
 * Maintenance and Violations.
 */
// ponytail: the design also has Fuel, Trips, Geofences and Vehicle Insights
// tabs; they are not ready yet, so the tab list is 4 columns, not the design's 8.
export function VehicleDetailsDialog({
  open,
  onOpenChange,
  vehicle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle: Vehicle | null;
}) {
  // Same query key as the fleet list's useVehicle call, so this is a cache hit
  // rather than a second request.
  const detailsQuery = useVehicle(open ? vehicle?.id ?? "" : "");

  if (!vehicle)
    return null;

  const details = detailsQuery.data?.data ?? vehicle;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="sm:rounded-2xl w-[95vw] max-w-5xl min-w-0 max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
              <Truck className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1">
              <span className="block">{details.registrationNumber || details.plateNumber}</span>
              <span className="text-sm font-normal text-muted-foreground">
                {[
                  details.make,
                  details.model,
                ].filter(Boolean).join(" ")}
                {details.year ? ` (${details.year})` : ""}
              </span>
            </div>
          </DialogTitle>
          <DialogDescription className="sr-only">Vehicle details and history</DialogDescription>
        </DialogHeader>

        <div className="mt-4 min-w-0">
          <Tabs
            defaultValue="overview"
            className="w-full"
          >
            <TabsList className={TABS_LIST_CLASS}>
              <TabsTrigger
                value="overview"
                className={TAB_TRIGGER_CLASS}
              >
                Vehicle Info
              </TabsTrigger>
              <TabsTrigger
                value="devices"
                className={TAB_TRIGGER_CLASS}
              >
                Devices
              </TabsTrigger>
              <TabsTrigger
                value="maintenance"
                className={TAB_TRIGGER_CLASS}
              >
                Maintenance
              </TabsTrigger>
              <TabsTrigger
                value="violations"
                className={TAB_TRIGGER_CLASS}
              >
                Violations
              </TabsTrigger>
            </TabsList>

            <TabsContent
              value="overview"
              className={TAB_CONTENT_CLASS}
            >
              <VehicleDetailsInfoTab vehicle={details} />
            </TabsContent>
            <TabsContent
              value="devices"
              className={TAB_CONTENT_CLASS}
            >
              <VehicleDetailsDevicesTab
                devices={details.devices ?? []}
                isLoading={detailsQuery.isPending}
                isError={detailsQuery.isError}
                onRetry={() => void detailsQuery.refetch()}
              />
            </TabsContent>
            <TabsContent
              value="maintenance"
              className={TAB_CONTENT_CLASS}
            >
              <VehicleDetailsMaintenanceTab
                plate={details.registrationNumber || details.plateNumber}
                records={details.maintenanceRecords ?? []}
                isLoading={detailsQuery.isPending}
                isError={detailsQuery.isError}
                onRetry={() => void detailsQuery.refetch()}
              />
            </TabsContent>
            <TabsContent
              value="violations"
              className={TAB_CONTENT_CLASS}
            >
              <VehicleDetailsViolationsTab
                vehicleId={vehicle.id}
                plate={details.registrationNumber || details.plateNumber}
              />
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
