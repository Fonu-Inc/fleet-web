import type { SystemSupportTicket } from "@truckmoov/api/auth";
import type { BackOfficePersona } from "@/shared/utils/backOffice";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type SupportPartner = {
  id: string;
  fullName: string;
  email: string;
};

/** Back-office staff invited from Settings → Team (demo only). */
export type BackOfficeStaff = SupportPartner & {
  role: BackOfficePersona;
  createdAt: string;
};

type SupportPartnerState = {
  partners: SupportPartner[];
  staff: BackOfficeStaff[];
  /** Tenant id → support partner id. */
  assignments: Record<string, string>;
  /** Tenants the demo was seeded with, in seed order (the design's t1, t2 and the suspended tenant). */
  seededTenants: string[];
  /** Tickets raised from the persona portals. Newest first. */
  tickets: SystemSupportTicket[];
  /** First visit: assign the first enterprise tenants, as the design's demo starts with assignments. */
  seed: (enterpriseTenantIds: string[]) => void;
  /** Assigns, changes or (with null) removes a tenant's support partner. */
  assign: (tenantId: string, partnerId: string | null) => void;
  invite: (fullName: string, email: string, role: BackOfficePersona) => void;
  remove: (id: string) => void;
  addTicket: (ticket: SystemSupportTicket) => void;
};

/**
 * Support partners, their tenant assignments and persona-raised tickets: the
 * design app's `fleetpro-customer-support-ui-demo-v1` store, with its seed
 * partners.
 *
 * ponytail: browser-local demo data. No support-partner endpoint exists yet.
 */
export const useSupportPartnerStore = create<SupportPartnerState>()(persist(
  set => ({
    partners: [
      {
        id: "csp-demo-1",
        fullName: "Kemi Lawal",
        email: "kemi.lawal@fleetpro.ng",
      },
      {
        id: "csp-demo-2",
        fullName: "Chinedu Eze",
        email: "chinedu.eze@fleetpro.ng",
      },
      {
        id: "csp-demo-3",
        fullName: "Ngozi Uche",
        email: "ngozi.uche@fleetpro.ng",
      },
    ],
    staff: [],
    assignments: {},
    seededTenants: [],
    tickets: [],
    seed: enterpriseTenantIds => set((state) => {
      if (state.seededTenants.length || enterpriseTenantIds.length === 0)
        return state;
      const seededTenants = enterpriseTenantIds.slice(
        0,
        3,
      );
      // Callers pass active tenants first, so the demo shows live accounts.
      const assignments = { ...state.assignments };
      seededTenants.forEach((id, index) => {
        assignments[id] = index < 2 ? "csp-demo-1" : "csp-demo-2";
      });
      return {
        assignments,
        seededTenants,
      };
    }),
    assign: (tenantId, partnerId) => set((state) => {
      if (partnerId && !state.partners.some(p => p.id === partnerId))
        throw new Error("This support partner is no longer available. Choose another partner.");
      const assignments = { ...state.assignments };
      if (partnerId)
        assignments[tenantId] = partnerId;
      else
        delete assignments[tenantId];
      return { assignments };
    }),
    invite: (fullName, email, role) => set((state) => {
      const member: BackOfficeStaff = {
        id: `csp-demo-${crypto.randomUUID()}`,
        fullName,
        email,
        role,
        createdAt: new Date().toISOString(),
      };
      return {
        staff: [
          ...state.staff,
          member,
        ],
        partners: role === "customer_support_partner"
          ? [
              ...state.partners,
              member,
            ]
          : state.partners,
      };
    }),
    remove: id => set(state => ({
      partners: state.partners.filter(p => p.id !== id),
      staff: state.staff.filter(s => s.id !== id),
      assignments: Object.fromEntries(Object.entries(state.assignments).filter(([
        , partnerId,
      ]) => partnerId !== id)),
    })),
    addTicket: ticket => set(state => ({
      tickets: [
        ticket,
        ...state.tickets,
      ],
    })),
  }),
  { name: "truckmoov-admin-customer-support-demo" },
));

type SampleTicket = Pick<SystemSupportTicket, "category" | "subject" | "description" | "status" | "priority" | "contextType"> & {
  /** Which seeded tenant it belongs to: 0 and 1 are the CSP's, 2 is Chinedu Eze's. */
  slot: number;
  reporterName: string;
  raisedHoursAgo: number;
};

// ponytail: the design's sample tickets (`Yes`), attached to the seeded tenants
// so the Customer Support Partner portal has activity. Not sent to the API.
const SAMPLE_TICKETS: SampleTicket[] = [
  {
    slot: 0, reporterName: "Adaeze Okafor", category: "device_tracking", subject: "Three trackers offline since yesterday", description: "Vehicles on the Ikeja–Apapa route stopped reporting location after the overnight shift.", status: "escalated", priority: "critical", contextType: "device", raisedHoursAgo: 5,
  },
  {
    slot: 0, reporterName: "Tunde Bakare", category: "billing", subject: "Invoice shows more devices than installed", description: "The latest invoice lists 160 devices but only 156 are installed.", status: "open", priority: "high", contextType: "billing", raisedHoursAgo: 20,
  },
  {
    slot: 0, reporterName: "Adaeze Okafor", category: "account_access", subject: "New dispatcher cannot sign in", description: "Invitation email was received but the sign-in link reports it has expired.", status: "waiting_on_tenant", priority: "medium", contextType: "none", raisedHoursAgo: 52,
  },
  {
    slot: 0, reporterName: "Tunde Bakare", category: "sim_connectivity", subject: "SIM not connecting in Ogun corridor", description: "Two units lose connection between Sagamu and Abeokuta.", status: "resolved", priority: "medium", contextType: "sim", raisedHoursAgo: 190,
  },
  {
    slot: 1, reporterName: "Kojo Mensah", category: "device_tracking", subject: "Geofence exit alerts arriving late", description: "Exit alerts for the depot geofence arrive up to 15 minutes after the vehicle leaves.", status: "in_progress", priority: "high", contextType: "device", raisedHoursAgo: 9,
  },
  {
    slot: 1, reporterName: "Ama Owusu", category: "other", subject: "Request to reschedule installation", description: "Four replacement units need a new installation date next week.", status: "open", priority: "low", contextType: "vehicle", raisedHoursAgo: 30,
  },
  {
    slot: 1, reporterName: "Kojo Mensah", category: "billing", subject: "Payment receipt not received", description: "Payment was made by transfer but no receipt has been emailed.", status: "closed", priority: "low", contextType: "billing", raisedHoursAgo: 330,
  },
  {
    slot: 2, reporterName: "Tunde Adebayo", category: "account_access", subject: "Account suspended after payment", description: "Outstanding balance was settled on Monday but the account is still suspended.", status: "escalated", priority: "high", contextType: "billing", raisedHoursAgo: 14,
  },
];

const hoursAgo = (now: number, hours: number) => new Date(now - hours * 36e5).toISOString();

/** The sample tickets on the seeded tenants (the design's `Sqe`). */
export function sampleSupportTickets(
  seededTenants: string[],
  tenantNames: Record<string, string>,
  assignments: Record<string, string>,
  partners: SupportPartner[],
  now = Date.now(),
): SystemSupportTicket[] {
  return SAMPLE_TICKETS.flatMap((sample, index) => {
    const tenantId = seededTenants[sample.slot];
    if (!tenantId)
      return [];
    const created = hoursAgo(
      now,
      sample.raisedHoursAgo,
    );
    const done = sample.status === "resolved" || sample.status === "closed";
    const assignedTo = assignments[tenantId] ?? null;
    return [
      {
        id: `csp-ticket-sample-${index + 1}`,
        tenantId,
        subject: sample.subject,
        description: sample.description,
        category: sample.category,
        status: sample.status,
        priority: sample.priority,
        contextType: sample.contextType,
        reporterName: sample.reporterName,
        escalatedAt: sample.status === "escalated" ? created : null,
        resolvedAt: done ? hoursAgo(
          now,
          Math.max(
            sample.raisedHoursAgo - 24,
            1,
          ),
        ) : null,
        closedAt: sample.status === "closed" ? hoursAgo(
          now,
          Math.max(
            sample.raisedHoursAgo - 24,
            1,
          ),
        ) : null,
        createdAt: created,
        updatedAt: created,
        assignedTo,
        createdBy: "sample-customer",
        contextSnapshot: {
          tenantName: tenantNames[tenantId] ?? "Unknown tenant",
          tenantType: "Enterprise",
          reporterName: sample.reporterName,
          assignedPartnerName: partners.find(p => p.id === assignedTo)?.fullName,
          sample: true,
        },
      },
    ];
  });
}
