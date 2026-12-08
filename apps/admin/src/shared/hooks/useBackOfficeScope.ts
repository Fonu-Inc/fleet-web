import type {
  SystemSupportTicket, SystemTenant,
} from "@truckmoov/api/auth";
import { useQuery } from "@tanstack/react-query";
import {
  getSystemSupportTicketsQueryOptions,
  getSystemTenantsQueryOptions,
} from "@truckmoov/api/auth";
import {
  useEffect, useMemo,
} from "react";
import { useBackOfficeStore } from "@/shared/stores/backOfficeStore";
import {
  sampleSupportTickets, useSupportPartnerStore,
} from "@/shared/stores/supportPartnerStore";
import {
  backOfficeAccess, CSP_DEMO_PARTNER_ID,
} from "@/shared/utils/backOffice";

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

/**
 * The tenants the active persona looks after (the design's `nRe`): every tenant
 * for the full Platform Admin, Enterprise tenants only for a persona, and only
 * the tenants assigned to them for the Customer Support Partner.
 */
export function useBackOfficeTenants() {
  const persona = useBackOfficeStore(s => s.persona);
  const access = backOfficeAccess(persona);
  const assignments = useSupportPartnerStore(s => s.assignments);
  const seed = useSupportPartnerStore(s => s.seed);
  const query = useQuery(getSystemTenantsQueryOptions());
  const tenants = query.data?.data?.tenants ?? NO_TENANTS;

  // ponytail: the demo starts with the first enterprise tenants assigned, as the design's does.
  useEffect(
    () => {
      if (query.data) {
        seed(tenants
          .filter(isEnterpriseTenant)
          .sort((a, b) => Number(b.status === "active") - Number(a.status === "active"))
          .map(t => t.id));
      }
    },
    [
      query.data,
      tenants,
      seed,
    ],
  );

  const scoped = useMemo(
    () => {
      if (!access.restricted)
        return tenants;
      return tenants.filter(t => isEnterpriseTenant(t)
        && (!access.isCsp || assignments[t.id] === CSP_DEMO_PARTNER_ID));
    },
    [
      tenants,
      access.restricted,
      access.isCsp,
      assignments,
    ],
  );

  return {
    access,
    tenants: scoped,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * The Customer Support Partner's tickets: real tickets of their tenants, the
 * design's sample tickets on the seeded tenants, and tickets raised from the
 * portal, newest first (the design's `kqe`).
 */
export function useBackOfficeTickets() {
  const scope = useBackOfficeTenants();
  const assignments = useSupportPartnerStore(s => s.assignments);
  const partners = useSupportPartnerStore(s => s.partners);
  const seededTenants = useSupportPartnerStore(s => s.seededTenants);
  const raised = useSupportPartnerStore(s => s.tickets);
  const ticketsQuery = useQuery(getSystemSupportTicketsQueryOptions());
  const live = ticketsQuery.data?.data.tickets ?? NO_TICKETS;

  const tickets = useMemo(
    () => {
      const names = Object.fromEntries(scope.tenants.map(t => [
        t.id,
        t.name,
      ]));
      const mine = new Set(scope.tenants.map(t => t.id));
      const withTenant = (ticket: SystemSupportTicket): SystemSupportTicket => ({
        ...ticket,
        assignedTo: ticket.assignedTo ?? assignments[ticket.tenantId] ?? null,
        contextSnapshot: {
          tenantName: names[ticket.tenantId],
          tenantType: "Enterprise",
          assignedPartnerName: partners.find(p => p.id === assignments[ticket.tenantId])?.fullName,
          ...ticket.contextSnapshot,
        },
      });
      return [
        ...raised,
        ...sampleSupportTickets(
          seededTenants,
          names,
          assignments,
          partners,
        ),
        ...live,
      ]
        .filter(t => mine.has(t.tenantId))
        .map(withTenant)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    [
      scope.tenants,
      raised,
      seededTenants,
      assignments,
      partners,
      live,
    ],
  );

  return {
    ...scope,
    tickets,
    ticketsLoading: ticketsQuery.isLoading,
  };
}
