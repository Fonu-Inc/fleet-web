import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { FeaturesResponse } from "@truckmoov/api/auth";
import { AUTH_QUERY_KEY, getFeaturesQueryOptions } from "@truckmoov/api/auth";
import { useAuthStore } from "@truckmoov/api/lib/auth-store";
import { acquireRealtimeSocket } from "@truckmoov/api/lib/realtime-socket";
import { useCallback, useEffect, useMemo } from "react";

export type FeaturesState = {
  /** Keys on for this user; null until the first answer. */
  features: ReadonlySet<string> | null;
  organizationType: string | null;
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: () => void;
  /** Fails closed: a keyed feature is off until the list says otherwise. */
  isEnabled: (key: string | null | undefined) => boolean;
};

const CACHE_PREFIX = "fleetpro.features.";

function readCachedFeatures(userId: string | undefined): FeaturesResponse | undefined {
  if (!userId)
    return undefined;
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + userId);
    return raw ? JSON.parse(raw) as FeaturesResponse : undefined;
  }
  catch {
    return undefined;
  }
}

/**
 * The last list this user got paints the shell straight away on a reload; the
 * live answer replaces it as soon as it lands.
 */
export function useFeatures(): FeaturesState {
  const signedIn = useAuthStore(s => !!s.accessToken);
  const userId = useAuthStore(s => s.user?.id);
  const query = useQuery({
    ...getFeaturesQueryOptions(),
    enabled: signedIn,
    placeholderData: () => readCachedFeatures(userId),
  });
  useEffect(() => {
    if (!userId || !query.data || query.isPlaceholderData)
      return;
    try {
      localStorage.setItem(CACHE_PREFIX + userId, JSON.stringify(query.data));
    }
    catch {}
  }, [userId, query.data, query.isPlaceholderData]);
  const list = query.data?.data?.features;
  const features = useMemo(() => (list ? new Set(list) : null), [list]);
  const isEnabled = useCallback(
    (key: string | null | undefined) => !key || (!!features && features.has(key)),
    [features],
  );
  return {
    features,
    organizationType: query.data?.data?.organizationType ?? null,
    isLoading: signedIn && query.isLoading,
    isError: query.isError,
    isFetching: query.isFetching,
    refetch: () => void query.refetch(),
    isEnabled,
  };
}

export function useFeature(key: string): boolean {
  return useFeatures().isEnabled(key);
}

/** Mount once in a signed-in shell: refetches features when a flag changes. */
export function useFeaturesLiveUpdates() {
  const queryClient = useQueryClient();
  const signedIn = useAuthStore(s => !!s.accessToken);
  useEffect(() => {
    if (!signedIn)
      return;
    const { socket, release } = acquireRealtimeSocket();
    const onChanged = () => {
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.features });
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.publicFeatures });
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemFeatureFlags });
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemFeatureFlagsHistory });
    };
    socket.on("features.changed", onChanged);
    return () => {
      socket.off("features.changed", onChanged);
      release();
    };
  }, [queryClient, signedIn]);
}
