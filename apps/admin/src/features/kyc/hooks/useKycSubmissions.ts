import type { AdminKycQuery } from "@truckmoov/api/auth/device-partner";
import { useQuery } from "@tanstack/react-query";
import { adminKycQueryOptions } from "@truckmoov/api/auth/device-partner";
import { toSubmission } from "@/features/kyc/utils/kycSubmissions";

/** One server page of submitted device partner and installer KYC. */
export function useKycSubmissions(query: AdminKycQuery, enabled = true) {
  const result = useQuery({
    ...adminKycQueryOptions(query),
    enabled,
  });
  return {
    rows: enabled ? (result.data?.items ?? []).map(toSubmission) : [],
    total: enabled ? (result.data?.total ?? 0) : 0,
    isLoading: enabled && result.isLoading,
    isError: enabled && result.isError,
    refetch: () => void result.refetch(),
  };
}

/** Counts per status across every submitted KYC; the list's summary ignores its status filter. */
export function useKycSummary() {
  const result = useQuery(adminKycQueryOptions({ limit: 1 }));
  return {
    summary: result.data?.summary,
    isLoading: result.isLoading,
  };
}
