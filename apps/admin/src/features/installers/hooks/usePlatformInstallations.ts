import type { SystemInstallationJobsQuery } from "@truckmoov/api/auth";
import {
  keepPreviousData, useQuery, useQueryClient,
} from "@tanstack/react-query";
import { getSystemInstallationJobsQueryOptions } from "@truckmoov/api/auth";
import { useMemo } from "react";
import { fromSystemInstallationJob } from "@/features/installers/utils/platformInstallations";

/** The server's page cap. */
export const INSTALLATIONS_FETCH_LIMIT = 100;

const REFRESH_MS = 30_000;

/** One server page of installation orders, plus a loader that pages through every match for exports. */
export function usePlatformInstallations({ query }: { query: SystemInstallationJobsQuery }) {
  const queryClient = useQueryClient();
  const jobs = useQuery({
    ...getSystemInstallationJobsQueryOptions(query),
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
  });
  const records = useMemo(
    () => (jobs.data?.data.items ?? []).map(fromSystemInstallationJob),
    [jobs.data],
  );
  const loadAll = async () => {
    const all: ReturnType<typeof fromSystemInstallationJob>[] = [];
    for (let page = 1; ; page++) {
      const { data } = await queryClient.fetchQuery(getSystemInstallationJobsQueryOptions({
        ...query,
        page,
        limit: INSTALLATIONS_FETCH_LIMIT,
      }));
      all.push(...data.items.map(fromSystemInstallationJob));
      if (all.length >= data.total || data.items.length === 0)
        return all;
    }
  };
  return {
    records,
    total: jobs.data?.data.total ?? 0,
    countsByStatus: jobs.data?.data.countsByStatus,
    waitlist: jobs.data?.data.waitlist ?? null,
    loading: jobs.isLoading,
    error: jobs.isError ? "Installation records could not be loaded. Please try again." : null,
    refresh: () => void jobs.refetch(),
    loadAll,
  };
}

/** Platform-wide counts, untouched by the table's search and filters. */
export function usePlatformInstallationTotals(query: SystemInstallationJobsQuery = {}) {
  const totals = useQuery({
    ...getSystemInstallationJobsQueryOptions({
      ...query, page: 1, limit: 1,
    }),
    refetchInterval: REFRESH_MS,
  });
  return {
    countsByStatus: totals.data?.data.countsByStatus,
    waitlist: totals.data?.data.waitlist ?? null,
    loading: totals.isLoading,
  };
}
