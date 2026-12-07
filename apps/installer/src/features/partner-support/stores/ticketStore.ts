import type {
  SupportTicket, TicketAttachment, TicketCategory, TicketPriority,
} from "@/features/partner-support/utils/support";
import { nowIso } from "@truckmoov/app-core/utils/time-utils";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { seedTickets } from "@/features/partner-support/utils/support";

export type NewTicket = {
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  installationId?: string;
  partnerCategory?: string;
  issueType?: string;
  attachments: TicketAttachment[];
};

type TicketState = {
  tickets: SupportTicket[];
  createTicket: (ticket: NewTicket) => void;
};

/**
 * ponytail: mock data from fleetflow parity port — wire to packages/api.
 * The partner's support tickets, kept in the browser until the support endpoints ship.
 */
export const useTicketStore = create<TicketState>()(persist(
  set => ({
    tickets: seedTickets(),
    createTicket: ticket => set((s) => {
      const at = nowIso();
      return {
        tickets: [
          {
            ...ticket,
            id: `tk-${Math.random().toString(36).slice(
              2,
              10,
            )}`,
            status: "open",
            createdAt: at,
            updatedAt: at,
          },
          ...s.tickets,
        ],
      };
    }),
  }),
  {
    name: "device-partner-support-tickets",
    version: 1,
  },
));
