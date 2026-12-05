import { nowIso } from "@truckmoov/app-core/utils/time-utils";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type VerificationDocument = {
  name: string;
  size: number;
  uploadedAt: string;
};

export type VerificationDraft = {
  company: string;
  contact: string;
  email: string;
  phone: string;
  address: string;
  state: string;
  city: string;
  registrationNumber: string;
  taxId: string;
  documents: Partial<Record<string, VerificationDocument>>;
};

/** The optional Get Started steps, ticked when the partner first does each one. */
export type SetupStep = "stock" | "model" | "installers";

type OnboardingState = {
  /** The welcome modal has been dismissed once. */
  welcomeSeen: boolean;
  /** When verification was submitted from Get Started, or null. */
  verificationSubmittedAt: string | null;
  /** The verification form as last edited, saved as the partner types. */
  draft: VerificationDraft | null;
  steps: Partial<Record<SetupStep, boolean>>;
  /** Get Started is retired: set when another page is opened after verification. */
  retired: boolean;
  dismissWelcome: () => void;
  saveDraft: (draft: VerificationDraft) => void;
  submitVerification: (draft: VerificationDraft) => void;
  markStep: (step: SetupStep) => void;
  retire: () => void;
};

/**
 * ponytail: the Get Started journey is browser-local, as in the design app's demo. Replace it
 * with the partner's verification status and documents from the API when they exist.
 */
export const useOnboardingStore = create<OnboardingState>()(persist(
  set => ({
    welcomeSeen: false,
    verificationSubmittedAt: null,
    draft: null,
    steps: {},
    retired: false,
    dismissWelcome: () => set({ welcomeSeen: true }),
    saveDraft: draft => set({ draft }),
    submitVerification: draft => set({
      draft,
      verificationSubmittedAt: nowIso(),
    }),
    markStep: step => set(s => ({
      steps: {
        ...s.steps,
        [step]: true,
      },
    })),
    retire: () => set({ retired: true }),
  }),
  { name: "device-partner-onboarding" },
));
