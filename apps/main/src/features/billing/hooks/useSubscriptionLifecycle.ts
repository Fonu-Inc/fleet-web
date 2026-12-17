import {
  useMutation, useQuery,
} from "@tanstack/react-query";
import {
  acceptTenantPriceChange, getTenantAutoRenew, getTenantPriceChanges, setTenantAutoRenew,
} from "@truckmoov/api/auth";
import { BILLING_QUERY_KEY } from "@truckmoov/api/billing";
import { queryClient } from "@truckmoov/api/lib/query-client";

const AUTO_RENEW_KEY = [
  "billing",
  "autoRenew",
];
const PRICE_CHANGES_KEY = [
  "billing",
  "priceChanges",
];

export function useAutoRenew() {
  return useQuery({
    queryKey: AUTO_RENEW_KEY,
    queryFn: getTenantAutoRenew,
  });
}

export function useSetAutoRenew() {
  return useMutation({
    mutationFn: setTenantAutoRenew,
    onSuccess: res => queryClient.setQueryData(
      AUTO_RENEW_KEY,
      res,
    ),
  });
}

export function usePendingPriceChanges() {
  return useQuery({
    queryKey: PRICE_CHANGES_KEY,
    queryFn: getTenantPriceChanges,
  });
}

export function useAcceptPriceChange() {
  return useMutation({
    mutationFn: acceptTenantPriceChange,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRICE_CHANGES_KEY });
      queryClient.invalidateQueries({ queryKey: BILLING_QUERY_KEY.root });
    },
  });
}

/** Whether wallet auto-renewal is on. */
export function useAutoRenewOn() {
  const autoRenew = useAutoRenew();
  // The server treats a missing setting as on.
  return {
    on: autoRenew.data?.data.autoRenew ?? true, isLoading: autoRenew.isLoading,
  };
}
