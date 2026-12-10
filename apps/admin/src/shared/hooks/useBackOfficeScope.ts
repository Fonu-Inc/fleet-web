import type {
  SystemSupportTicket, SystemTenant,
} from "@truckmoov/api/auth";
import type { BackOfficeAccess } from "@/shared/utils/backOffice";
import { useQuery } from "@tanstack/react-query";
import {
  getSupportPartnersQueryOptions,
  getSystemSupportTicketsQueryOptions,
  getSystemTenantsQueryOptions,
} from "@truckmoov/api/auth";
import { useMemo } from "react";
import { useBackOfficePersona } from "@/shared/hooks/useBackOfficePersona";
import { backOfficeAccess } from "@/shared/utils/backOffice";
import { useAuthStore } from "@/stores/authStore";

const NO_TENANTS: SystemTenant[] = [];
const NO_TICKETS: SystemSupportTicket[] = [];

type TenantTypes = Pick<SystemTenant, "organizationTypes" | "organizationType">;

function orgTypes(tenant: TenantTypes) {
  return (tenant.organizationTypes?.length
    ? tenant.organizationTypes
    : tenant.organizationType ? [tenant.organizationType] : []).map(t => t.toUpperCase());
}

/**
 * Enterprise as the reference reads it: an enterprise, fleet provider or
 * aggregator organisation that is not an owner-operator. A tenant with no known
 * type (system or orphaned accounts) is neither, so personas never see it.
 */
export function isEnterpriseTenant(tenant: TenantTypes): boolean {
  const types = orgTypes(tenant);
  return !types.includes("OWNER_OPERATOR") && types.some(t => [
    "ENTERPRISE",
    "FLEET_PROVIDER",
    "AGGREGATOR",
  ].includes(t));
}

/** The customer a ticket is about: installer and staff tickets carry it as relatedTenantId. */
export function customerTenantId(ticket: Pick<SystemSupportTicket, "tenantId" | "reporterType" | "relatedTenantId">): string {
  return ticket.reporterType && ticket.reporterType !== "tenant_user" ? ticket.relatedTenantId ?? ticket.tenantId : ticket.tenantId;
}

/**
 * The support partner whose customers the Customer Support Partner view shows:
 * the signed-in partner, or for a Platform Admin previewing the persona, the
 * first active partner in the directory.
 */
export function useSupportPartnerIdentity(access: BackOfficeAccess) {
  const user = useAuthStore(s => s.user);
  const signedIn = user?.role === "CUSTOMER_SUPPORT_PARTNER";
  const directory = useQuery({
    ...getSupportPartnersQueryOptions(),
    enabled: access.isCsp && !signedIn,
  });
  if (signedIn) {
    return {
      id: user.id, name: null as string | null, email: user.email,
    };
  }
  const preview = directory.data?.data.items.find(p => p.accountStatus === "enabled");
  return {
    id: preview?.id ?? null, name: preview?.name ?? null, email: preview?.email ?? null,
  };
}

/**
 * The tenants the active persona looks after (the design's `nRe`): every tenant
 * for the full Platform Admin, Enterprise tenants for Order Management, and only
 * the tenants assigned to the partner for the Customer Support Partner. The API
 * already scopes a back-office account's list; the filter also covers a preview.
 */
export function useBackOfficeTenants() {
  const persona = useBackOfficePersona();
  const access = backOfficeAccess(persona);
  const partner = useSupportPartnerIdentity(access);
  const query = useQuery(getSystemTenantsQueryOptions());
  const tenants = query.data?.data?.tenants ?? NO_TENANTS;

  const scoped = useMemo(
    () => {
      if (!access.restricted)
        return tenants;
      return tenants.filter(t => isEnterpriseTenant(t)
        && (!access.isCsp || (!!partner.id && t.supportPartner?.id === partner.id)));
    },
    [
      tenants,
      access.restricted,
      access.isCsp,
      partner.id,
    ],
  );

  return {
    access,
    partner,
    tenants: scoped,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/** The persona's tickets: live tickets about their tenants, newest first, labelled with the customer. */
export function useBackOfficeTickets() {
  const scope = useBackOfficeTenants();
  const ticketsQuery = useQuery(getSystemSupportTicketsQueryOptions());
  const live = ticketsQuery.data?.data.tickets ?? NO_TICKETS;

  const tickets = useMemo(
    () => {
      const byId = new Map(scope.tenants.map(t => [
        t.id,
        t,
      ]));
      return live
        .flatMap((ticket) => {
          const tenant = byId.get(customerTenantId(ticket));
          if (!tenant)
            return [];
          return [
            {
              ...ticket,
              tenantId: tenant.id,
              contextSnapshot: {
                ...ticket.contextSnapshot,
                tenantName: tenant.name,
                tenantType: "Enterprise",
                assignedPartnerName: tenant.supportPartner?.name,
              },
            },
          ];
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    [
      scope.tenants,
      live,
    ],
  );

  return {
    ...scope,
    tickets,
    ticketsLoading: ticketsQuery.isLoading,
  };
}
