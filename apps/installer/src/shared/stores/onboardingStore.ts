import { nowIso } from "@truckmoov/app-core/utils/time-utils";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type VerificationDocument = {
  name: string;
  size: number;
  uploadedAt: string;
};

export type VerificationDraft = {
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  phone: string;
  state: string;
  city: string;
  lga: string;
  serviceAreas: string[];
  capabilities: string[];
  workingDays: string[];
  timeSlots: string[];
  idType: string;
  idNumber: string;
  idDocument: VerificationDocument | null;
};

/** The optional Get Started steps, ticked when the installer first opens each one. */
export type SetupStep = "work" | "offers" | "notifications";

type OnboardingState = {
  /** The signed-in user this journey belongs to. */
  ownerId: string | null;
  /** The welcome modal has been dismissed once. */
  welcomeSeen: boolean;
  /** When verification was submitted from Get Started, or null. */
  verificationSubmittedAt: string | null;
  /** The verification form as last edited, saved as the installer types. */
  draft: VerificationDraft | null;
  steps: Partial<Record<SetupStep, boolean>>;
  /** Get Started is retired: set when another page is opened after verification. */
  retired: boolean;
  /** Starts a fresh journey when a different installer signs in on this browser. */
  claim: (userId: string) => void;
  dismissWelcome: () => void;
  saveDraft: (draft: VerificationDraft) => void;
  submitVerification: (draft: VerificationDraft) => void;
  markStep: (step: SetupStep) => void;
  retire: () => void;
};

/**
 * ponytail: the installer's Get Started journey is browser-local, as in the design app's demo.
 * The API has no installer KYC endpoint yet; replace this with the installer's verification
 * status and identification upload when it ships.
 */
const FRESH = {
  welcomeSeen: false,
  verificationSubmittedAt: null,
  draft: null,
  steps: {},
  retired: false,
};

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
    submitVerification: draft => set({
      draft,
      verificationSubmittedAt: nowIso(),
    }),
    markStep: step => set(s => (s.steps[step] ? s : {
      steps: {
        ...s.steps,
        [step]: true,
      },
    })),
    retire: () => set({ retired: true }),
  }),
  { name: "installer-onboarding" },
));
