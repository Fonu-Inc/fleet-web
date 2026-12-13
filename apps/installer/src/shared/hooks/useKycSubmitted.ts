import { useQuery } from "@tanstack/react-query";
import { partnerKycQueryOptions } from "@truckmoov/api/auth/device-partner";
import { installerGetStartedQueryOptions } from "@truckmoov/api/auth/installer-kyc";
import { isKycDone } from "@/shared/utils/kyc";

/*
 * Both read the server, so every device agrees. `undefined` while loading; `true` when the
 * check fails, so the portal still opens (the API refuses what verification gates).
 */

/** Whether the partner has sent its verification (KYC) to FleetPro. */
export function useKycSubmitted() {
  const {
    data, isError,
  } = useQuery(partnerKycQueryOptions());
  return isError || (data ? !!data.submittedAt : undefined);
}

/** Whether the installer has sent its verification. */
export function useInstallerKycSubmitted() {
  const {
    data, isError,
  } = useQuery(installerGetStartedQueryOptions());
  return isError || (data ? isKycDone(data.kyc.status) : undefined);
}
