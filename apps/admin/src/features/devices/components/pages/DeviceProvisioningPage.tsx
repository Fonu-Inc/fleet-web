import { DeviceSetupRequestsQueue } from "@/features/devices/components/ui/DeviceSetupRequestsQueue";

/**
 * Order Management's Device Provisioning (PDF page 8): the device request queue,
 * view only. Its heading and description come from the persona's nav entry.
 */
export default function DeviceProvisioningPage() {
  return <DeviceSetupRequestsQueue readOnly />;
}
