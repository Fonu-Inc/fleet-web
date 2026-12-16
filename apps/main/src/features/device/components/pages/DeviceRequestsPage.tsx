import type { RequestDevicePayload } from "@/features/device/components/ui/RequestDeviceDialog";
import { useTenantLicence } from "@truckmoov/api/billing";
import { useCreateDeviceSetupRequest } from "@truckmoov/api/fleet";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { DeviceRequestsTracker } from "@/features/device/components/ui/DeviceRequestsTracker";
import { ReadyToBookBanner } from "@/features/device/components/ui/ReadyToBookBanner";
import { RequestDeviceDialog } from "@/features/device/components/ui/RequestDeviceDialog";
import { InstallationGate } from "@/features/get-started/components/ui/InstallationGate";
import { useInstallationPending } from "@/features/get-started/hooks/useInstallationPending";
import { onboardingInProgressMessage } from "@/features/get-started/utils/installationProgress";
import { useRequireSubscription } from "@/hooks/useRequireSubscription";
import { PageHeader } from "@/shared/components/layout/PageHeader";

/** What a new device costs, from the tenant's licence: covered now and renewed per device, or priced before payment. */
function coverNote(licence: { renewalPricePerDeviceNgn: number | null } | null | undefined) {
  if (!licence)
    return "Your first device is priced with the subscription and installation, and you see the total before you pay.";
  return licence.renewalPricePerDeviceNgn != null
    ? `Your subscription covers each new device until renewal, then it renews at ₦${licence.renewalPricePerDeviceNgn.toLocaleString("en-NG")} per device.`
    : "Your subscription covers each new device until renewal.";
}

/** `/devices/requests` — the design app's Device Requests tab. */
export default function DeviceRequestsPage() {
  const { requireSubscription } = useRequireSubscription();
  const installationPending = useInstallationPending();
  const createDeviceSetupRequest = useCreateDeviceSetupRequest();
  const licence = useTenantLicence().data?.data;
  const [
    isRequestDialogOpen,
    setIsRequestDialogOpen,
  ] = useState(false);

  const handleCreateDeviceSetupRequest = async (data: RequestDevicePayload) => {
    try {
      const result = await createDeviceSetupRequest.mutateAsync({
        data: {
          ...data, simRequired: false,
        },
      });
      toast.success("Device request submitted");
      return result;
    }
    catch (err) {
      toast.error(onboardingInProgressMessage(err) ?? (err instanceof Error ? err.message : "Failed to submit device request"));
      return null;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Device Requests"
        description={`Request new devices and follow each request from review through to installation. ${coverNote(licence)}`}
        align="start"
        actions={(
          <InstallationGate pending={installationPending}>
            <Button
              disabled={installationPending}
              onClick={requireSubscription(() => setIsRequestDialogOpen(true))}
            >
              <Plus className="mr-2 h-4 w-4" />
              Request Device
            </Button>
          </InstallationGate>
        )}
      />

      <ReadyToBookBanner />

      <DeviceRequestsTracker withKpis />

      <RequestDeviceDialog
        open={isRequestDialogOpen}
        onOpenChange={setIsRequestDialogOpen}
        onSubmit={handleCreateDeviceSetupRequest}
      />
    </div>
  );
}
