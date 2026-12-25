import { queryOptions, useMutation } from "@tanstack/react-query";
import { axiosInstance } from "../lib/axios-instance";
import { queryClient } from "../lib/query-client";
import type { ServerResponse } from "../lib/types";
import type { KycView } from "./device-partner";
import type { InstallerCapability, OnboardingLivenessSession, OnboardingLivenessStatus } from "./types";

/*
 * The installer's own Get Started and KYC (`/auth/installer/...`). Name, email and phone live on the
 * installer record (edit them with `useUpdateInstallerProfile`); KYC overlays them into `fields` and
 * drops them from a save. Submit runs the verifier, which today verifies every complete submission.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export const INSTALLER_KYC_WORKING_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const INSTALLER_KYC_TIME_SLOTS = ["08:00-10:00", "10:00-12:00", "12:00-14:00", "14:00-16:00", "16:00-18:00"] as const;
export const INSTALLER_KYC_ID_TYPES = ["nin", "drivers_licence", "voters_card", "international_passport"] as const;
export type InstallerKycIdType = (typeof INSTALLER_KYC_ID_TYPES)[number];
/** The one installer document; required. PDF, JPG or PNG up to 5 MB. */
export type InstallerKycDocumentType = "id_copy";

/** `PATCH /auth/installer/kyc`. City is free text; `lga` and each service area must be an LGA of `state`. */
export type InstallerKycInput = Partial<{
  state: string;
  city: string;
  lga: string;
  serviceAreas: string[];
  capabilities: InstallerCapability[];
  workingDays: (typeof INSTALLER_KYC_WORKING_DAYS)[number][];
  timeSlots: (typeof INSTALLER_KYC_TIME_SLOTS)[number][];
  idType: InstallerKycIdType;
  /** Checked with the name against the ID; empty clears it. Up to 60 characters, no digits. */
  middleName: string;
  /** 6 to 20 letters or digits; the server strips spaces and upper-cases it. */
  idNumber: string;
}>;

export type InstallerGetStarted = {
  partner: { id: string; companyName: string } | null;
  kyc: KycView;
  /** KYC verified: assignment offers jobs only then. */
  ready: boolean;
};

// ── Requests ─────────────────────────────────────────────────────────────────

const I = "/auth/installer";

async function get<T>(url: string) {
  return (await axiosInstance.get<ServerResponse<T>>(url)).data.data;
}

export const installerKycRequests = {
  getStarted: () => get<InstallerGetStarted>(`${I}/get-started`),
  kyc: () => get<KycView>(`${I}/kyc`),
  save: async (fields: InstallerKycInput) => (await axiosInstance.patch<ServerResponse<KycView>>(`${I}/kyc`, fields)).data.data,
  uploadDocument: async ({ type, file }: { type: InstallerKycDocumentType; file: File }) => {
    const form = new FormData();
    form.append("file", file);
    return (await axiosInstance.post<ServerResponse<KycView>>(`${I}/kyc/documents/${type}`, form, { headers: { "Content-Type": "multipart/form-data" } })).data.data;
  },
  documentLink: (type: InstallerKycDocumentType) => get<{ url: string }>(`${I}/kyc/documents/${type}`),
  /** The ID type and number must be saved first; changing either later asks for the check again. */
  openLiveness: async () => (await axiosInstance.post<ServerResponse<OnboardingLivenessSession>>(`${I}/kyc/liveness/session`)).data.data,
  liveness: () => get<OnboardingLivenessStatus>(`${I}/kyc/liveness`),
  submit: async () => (await axiosInstance.post<ServerResponse<KycView>>(`${I}/kyc/submit`)).data.data,
};

// ── Query keys and options ───────────────────────────────────────────────────

export const INSTALLER_KYC_QUERY_KEY = {
  all: ["installerKyc"],
  getStarted: ["installerKyc", "getStarted"],
  kyc: ["installerKyc", "kyc"],
  liveness: ["installerKyc", "liveness"],
} as const;

export const installerGetStartedQueryOptions = () => queryOptions({ queryKey: INSTALLER_KYC_QUERY_KEY.getStarted, queryFn: installerKycRequests.getStarted });
export const installerKycQueryOptions = () => queryOptions({ queryKey: INSTALLER_KYC_QUERY_KEY.kyc, queryFn: installerKycRequests.kyc });
export const installerLivenessQueryOptions = () => queryOptions({ queryKey: INSTALLER_KYC_QUERY_KEY.liveness, queryFn: installerKycRequests.liveness });

// ── Mutations ────────────────────────────────────────────────────────────────

/** A verified KYC copies state, city and capabilities onto the installer, so the profile refreshes too. */
const refresh = () => Promise.all([
  queryClient.invalidateQueries({ queryKey: INSTALLER_KYC_QUERY_KEY.all }),
  queryClient.invalidateQueries({ queryKey: ["installerProfile"] }),
]);
const kycMutation = <A, R>(fn: (a: A) => Promise<R>) => () => useMutation({ mutationFn: fn, onSuccess: refresh });

export const useSaveInstallerKyc = kycMutation(installerKycRequests.save);
export const useUploadInstallerKycDocument = kycMutation(installerKycRequests.uploadDocument);
export const useOpenInstallerLiveness = () => useMutation({ mutationFn: installerKycRequests.openLiveness });
export const useSubmitInstallerKyc = kycMutation(installerKycRequests.submit);
