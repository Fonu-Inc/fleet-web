import { useQuery } from "@tanstack/react-query";
import { getTenantStatusQueryOptions } from "@truckmoov/api/auth";
import { useAuthStore } from "@/features/auth/stores/authStore";

const SYSTEM_TENANT_ID = "system";

/** Whether the signed-in customer's account is paused for an unpaid subscription. */
export function usePausedAccount() {
  const user = useAuthStore(state => state.user);
  const customer = !!user && user.tenantId !== SYSTEM_TENANT_ID;
  const status = useQuery({
    ...getTenantStatusQueryOptions(),
    enabled: customer,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  const data = status.data?.data;
  return {
    paused: customer && data?.paused === true,
    unpaidSince: data?.unpaidSince ?? null,
    awaitingFirstPayment: customer && data?.awaitingFirstPayment === true,
  };
}
