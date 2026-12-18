import { queryOptions, useQuery } from "@tanstack/react-query";
import { axiosInstance } from "../lib/axios-instance";
import { queryClient } from "../lib/query-client";

/** Platform support contact set in admin Settings → Support Preferences. */
export type SupportContacts = {
  email: string;
  phone: string | null;
  responseTimeHours: number;
};

/** The backend default, used only when the contacts cannot be loaded. */
export const FALLBACK_SUPPORT_EMAIL = "support@truckmoov.com";

export const SUPPORT_CONTACTS_QUERY_KEY = ["auth", "support-contacts"] as const;

export async function getSupportContacts() {
  const { data } = await axiosInstance.get<{ status: boolean; message: string; data: SupportContacts }>("/auth/onboarding/support-contacts");
  return data.data;
}

export function getSupportContactsQueryOptions() {
  return queryOptions({
    queryKey: SUPPORT_CONTACTS_QUERY_KEY,
    queryFn: getSupportContacts,
    staleTime: 60 * 60_000,
    gcTime: 2 * 60 * 60_000,
  });
}

export function withSupportFallback(contacts: Partial<SupportContacts> | null | undefined): SupportContacts {
  return {
    email: contacts?.email?.trim() || FALLBACK_SUPPORT_EMAIL,
    phone: contacts?.phone?.trim() || null,
    responseTimeHours: contacts?.responseTimeHours ?? 24,
  };
}

/** Resolves once loaded; null while loading, the fallback if the request failed. */
export function useSupportContacts(): SupportContacts | null {
  const query = useQuery(getSupportContactsQueryOptions());
  if (query.data)
    return withSupportFallback(query.data);
  return query.isError ? withSupportFallback(null) : null;
}

/** For non-React callers such as PDF downloads; never throws. */
export async function loadSupportContacts(): Promise<SupportContacts> {
  try {
    return withSupportFallback(await queryClient.fetchQuery(getSupportContactsQueryOptions()));
  }
  catch {
    return withSupportFallback(null);
  }
}
