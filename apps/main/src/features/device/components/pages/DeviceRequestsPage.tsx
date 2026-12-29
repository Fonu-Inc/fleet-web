import { useTenantLicence } from "@truckmoov/api/billing";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { DeviceOrders } from "@/features/device/components/ui/DeviceOrders";
import { DeviceRequestsTracker } from "@/features/device/components/ui/DeviceRequestsTracker";
import { OrderDevicesDialog } from "@/features/device/components/ui/OrderDevicesDialog";
import { ReadyToBookBanner } from "@/features/device/components/ui/ReadyToBookBanner";
import { InstallationGate } from "@/features/get-started/components/ui/InstallationGate";
import { useInstallationPending } from "@/features/get-started/hooks/useInstallationPending";
import { useRequireSubscription } from "@/hooks/useRequireSubscription";
import { PageHeader } from "@/shared/components/layout/PageHeader";

/** What a new device costs, from the tenant's licence: covered now and renewed per device, or priced before payment. */
function coverNote(licence: { renewalPricePerDeviceNgn: number | null } | null | undefined) {
  if (!licence)
    return "Your first devices are priced with the subscription and installation, and you see the total before you pay.";
  return "Each device is a one-time purchase plus installation, and you see the total before you pay.";
}

/** `/devices/requests` — order devices and follow each order; requests made before pay-first stay listed below. */
export default function DeviceRequestsPage() {
  const { requireSubscription } = useRequireSubscription();
  const installationPending = useInstallationPending();
  const licence = useTenantLicence().data?.data;
  const [
    ordering,
    setOrdering,
  ] = useState(false);
  const order = requireSubscription(() => setOrdering(true));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Device Orders"
        description={`Choose a model and quantity, pay, and we allocate your trackers. ${coverNote(licence)}`}
        align="start"
        actions={(
          <InstallationGate pending={installationPending}>
            <Button
              disabled={installationPending}
              onClick={order}
            >
              <Plus className="mr-2 h-4 w-4" />
              Order Devices
            </Button>
          </InstallationGate>
        )}
      />

      <ReadyToBookBanner />

      <DeviceOrders onNewOrder={order} />

      <DeviceRequestsTracker />

      <OrderDevicesDialog
        open={ordering}
        onOpenChange={setOrdering}
      />
    </div>
  );
}
