import { useQuery } from "@tanstack/react-query";
import { partnerKycQueryOptions } from "@truckmoov/api/auth/device-partner";
import { installerGetStartedQueryOptions } from "@truckmoov/api/auth/installer-kyc";
import { isKycDone } from "@/shared/utils/kyc";

/** Whether the partner has sent its verification (KYC) to FleetPro, from the server. */
export function useKycSubmitted() {
  return !!useQuery(partnerKycQueryOptions()).data?.submittedAt;
}

/** Whether the installer has sent its verification, from the server, so every device agrees. */
export function useInstallerKycSubmitted() {
  return isKycDone(useQuery(installerGetStartedQueryOptions()).data?.kyc.status);
}
