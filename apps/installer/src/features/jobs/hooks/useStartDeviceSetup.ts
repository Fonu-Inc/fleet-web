import { useStartInstallerDeviceVerification } from "@truckmoov/api/auth";
import { toast } from "sonner";

/**
 * Starts verification for every device on the job: the endpoint
 * (POST /auth/installer/jobs/:id/devices/verification) is per job, not per device, so a single
 * device's Set Up or Retry starts them all.
 */
export function useStartDeviceSetup(jobId: string) {
  const start = useStartInstallerDeviceVerification();
  return {
    run: () => start.mutate(
      { jobId },
      { onError: error => toast.error(error.message || "Could not start the device setup.") },
    ),
    isPending: start.isPending,
  };
}
