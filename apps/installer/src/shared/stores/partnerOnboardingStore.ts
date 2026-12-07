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
  /** The verification form as last edited, saved as the partner types. */
  draft: VerificationDraft | null;
  steps: Partial<Record<SetupStep, boolean>>;
  /** Get Started is retired: set when another page is opened after verification. */
  retired: boolean;
  dismissWelcome: () => void;
  saveDraft: (draft: VerificationDraft) => void;
  markStep: (step: SetupStep) => void;
  retire: () => void;
};

/**
 * The Get Started journey's browser-side state: the welcome modal, the typed-but-unsent
 * verification draft, the optional steps ticked and whether the journey is retired.
 * Verification itself (fields, documents, status) lives on the server.
 */
export const useOnboardingStore = create<OnboardingState>()(persist(
  set => ({
    welcomeSeen: false,
    draft: null,
    steps: {},
    retired: false,
    dismissWelcome: () => set({ welcomeSeen: true }),
    saveDraft: draft => set({ draft }),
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
