import { useQuery } from "@tanstack/react-query";
import { partnerKycQueryOptions } from "@truckmoov/api/auth/device-partner";

/** Whether the partner has sent its verification (KYC) to FleetPro, from the server. */
export function useKycSubmitted() {
  return !!useQuery(partnerKycQueryOptions()).data?.submittedAt;
}
