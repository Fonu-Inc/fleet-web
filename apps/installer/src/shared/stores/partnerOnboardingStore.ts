import { useAuthStore as useApiAuthStore } from "@truckmoov/api/lib/auth-store";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type VerificationDocument = {
  name: string;
  size: number;
  uploadedAt: string;
};

export type VerificationDraft = {
  company: string;
  contactFirstName: string;
  contactMiddleName: string;
  contactLastName: string;
  /** The API's ID type, e.g. `nin`; empty until picked. */
  contactIdType: string;
  contactIdNumber: string;
  email: string;
  phone: string;
  address: string;
  state: string;
  city: string;
  registrationNumber: string;
  taxId: string;
  documents: Partial<Record<string, VerificationDocument>>;
};

type OnboardingState = {
  /** The signed-in partner user this journey belongs to. */
  ownerId: string | null;
  /** The welcome modal has been dismissed once. */
  welcomeSeen: boolean;
  /** The verification form as last edited, saved as the partner types. */
  draft: VerificationDraft | null;
  /** Get Started is retired: set when another page is opened after verification. */
  retired: boolean;
  /** Starts a fresh journey when a different partner signs in on this browser. */
  claim: (userId: string) => void;
  dismissWelcome: () => void;
  saveDraft: (draft: VerificationDraft) => void;
  retire: () => void;
};

const FRESH = {
  welcomeSeen: false,
  draft: null,
  retired: false,
};

/**
 * The Get Started journey's browser-side state for the signed-in partner: the welcome modal, the
 * typed-but-unsent verification draft and whether the journey is retired. Verification and the
 * setup steps live on the server.
 */
export const useOnboardingStore = create<OnboardingState>()(persist(
  set => ({
    ownerId: null,
    ...FRESH,
    claim: userId => set(s => (s.ownerId === userId
      ? s
      : {
          ...FRESH,
          ownerId: userId,
        })),
    dismissWelcome: () => set({ welcomeSeen: true }),
    saveDraft: draft => set({ draft }),
    retire: () => set({ retired: true }),
  }),
  { name: "device-partner-onboarding" },
));

function claimSignedInUser() {
  const userId = useApiAuthStore.getState().user?.id;
  if (userId)
    useOnboardingStore.getState().claim(userId);
}
claimSignedInUser();
useApiAuthStore.subscribe(claimSignedInUser);
