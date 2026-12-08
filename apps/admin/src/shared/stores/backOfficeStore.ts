import type { BackOfficePersona } from "@/shared/utils/backOffice";
import { create } from "zustand";
import {
  createJSONStorage, persist,
} from "zustand/middleware";

type BackOfficeState = {
  /** Picked on the sign-in page; applied once the Platform Admin session starts. */
  pending: BackOfficePersona | null;
  /** The active persona, or null for the full Platform Admin portal. */
  persona: BackOfficePersona | null;
  choose: (persona: BackOfficePersona | null) => void;
  /** Turns the pending choice into the active persona. Called after a successful sign-in. */
  activate: () => void;
  clear: () => void;
};

/**
 * The demo persona for this tab. sessionStorage, as in the design app
 * (`fleetpro_demo_back_office`): a new tab opens the full Platform Admin portal.
 */
export const useBackOfficeStore = create<BackOfficeState>()(persist(
  set => ({
    pending: null,
    persona: null,
    choose: pending => set({ pending }),
    activate: () => set(state => ({
      persona: state.pending,
      pending: null,
    })),
    clear: () => set({
      pending: null,
      persona: null,
    }),
  }),
  {
    name: "truckmoov-admin-back-office",
    storage: createJSONStorage(() => sessionStorage),
  },
));
