import { useQuery } from "@tanstack/react-query";
import { capabilitiesOptions } from "@/features/communications/messagingQueries";

export const PLATFORM_COSTS_READ = "admin.platform_costs.read";
export const PLATFORM_COSTS_MANAGE = "admin.platform_costs.manage";

export function usePlatformCostsAccess() {
  const query = useQuery(capabilitiesOptions());
  const permissions = query.data?.permissions ?? [];
  return {
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
    canRead: permissions.includes(PLATFORM_COSTS_READ),
    canManage: permissions.includes(PLATFORM_COSTS_MANAGE),
  };
}
