import { partnerKycQueryOptions } from "@truckmoov/api/auth/device-partner";
import { installerGetStartedQueryOptions } from "@truckmoov/api/auth/installer-kyc";
import { queryClient } from "@truckmoov/api/lib/query-client";
import { isKycDone } from "@/shared/utils/kyc";
import { useAuthStore } from "@/stores/authStore";

/**
 * Where a fresh sign-in lands: Get Started until the installer or partner has submitted
 * verification, read from the server so it holds on every device and browser.
 * An explicit return path (a deep link that needed a session) wins.
 */
export async function landingPath(returnPath: string | null): Promise<string> {
  if (returnPath)
    return returnPath;
  try {
    const status = useAuthStore.getState().user?.role === "DEVICE_PARTNER"
      ? (await queryClient.fetchQuery(partnerKycQueryOptions())).status
      : (await queryClient.fetchQuery(installerGetStartedQueryOptions())).kyc.status;
    return isKycDone(status) ? "/" : "/get-started";
  }
  catch {
    // The dashboard still works if the check fails; Get Started stays in the sidebar.
    return "/";
  }
}
