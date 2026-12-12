import type { PlatformInviteKey } from "@truckmoov/api/auth";
import { useQuery } from "@tanstack/react-query";
import { getPublicFeaturesQueryOptions } from "@truckmoov/api/auth";

/** Whether a platform invite switch is on. Fails closed until it is known. */
export function usePlatformInvites(key: PlatformInviteKey): boolean {
  return useQuery(getPublicFeaturesQueryOptions()).data?.data?.[key] === true;
}
