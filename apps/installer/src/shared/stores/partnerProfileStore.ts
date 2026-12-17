import type { BrandColors } from "@/shared/utils/branding";
import { useQuery } from "@tanstack/react-query";
import {
  partnerProfileQueryOptions,
  useUpdatePartnerProfile,
  useUploadPartnerLogo,
} from "@truckmoov/api/auth/device-partner";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type PartnerProfile = {
  organizationName: string;
  contactName: string;
  /** Support email customers see; the sign-in email until one is set. */
  email: string;
  /** Support phone customers see; the sign-in phone until one is set. */
  phone: string;
  address: string;
  contactFirstName: string;
  contactMiddleName: string;
  contactLastName: string;
  state: string;
  city: string;
  lga: string;
};

type ProfileState = {
  profile: PartnerProfile;
  /** The company logo's short-lived link. `null` shows the default logo in the sidebar. */
  companyLogo: string | null;
  /** Profile picture (data URL) for the header. */
  profileImage: string | null;
  colors: BrandColors;
  /** Saves the support email, support phone, address and location. Name and contact change through verification. */
  updateProfile: (profile: PartnerProfile) => Promise<void>;
  setCompanyLogo: (logo: string | null, file?: File) => Promise<void>;
  setProfileImage: (image: string | null) => void;
  setColors: (colors: BrandColors) => Promise<void>;
};

/** Colour keys the API stores, and the form key each comes from. */
const SERVER_COLORS = {
  primaryColor: "primary_color",
  accentColor: "accent_color",
  secondaryColor: "sidebar_bg_color",
} as const;

// shortcut: no API for the profile picture or the other five colour keys; they stay in this browser until one exists.
const useLocalBranding = create<{
  profileImage: string | null;
  colors: BrandColors;
  set: (patch: {
    profileImage?: string | null; colors?: BrandColors;
  }) => void;
}>()(persist(
  set => ({
    profileImage: null,
    colors: {},
    set: patch => set(patch),
  }),
  { name: "device-partner-local-branding" },
));

/** The signed-in partner's company profile and branding from `/auth/installer/partner/profile`. */
export function usePartnerProfileStore<T>(selector: (state: ProfileState) => T): T {
  const { data } = useQuery(partnerProfileQueryOptions());
  const update = useUpdatePartnerProfile();
  const uploadLogo = useUploadPartnerLogo();
  const local = useLocalBranding();

  const serverColors = Object.fromEntries(Object.entries(SERVER_COLORS).flatMap(([
    api,
    key,
  ]) => {
    const value = data?.branding?.[api as keyof typeof SERVER_COLORS];
    return value ? [
      [
        key,
        value,
      ],
    ] : [];
  })) as BrandColors;

  const state: ProfileState = {
    profile: {
      organizationName: data?.companyName ?? "",
      contactName: data?.contactName ?? "",
      email: data?.supportEmail ?? data?.email ?? "",
      phone: data?.supportPhone ?? data?.phoneNumber ?? "",
      address: data?.address ?? "",
      contactFirstName: data?.contactFirstName ?? "",
      contactMiddleName: data?.contactMiddleName ?? "",
      contactLastName: data?.contactLastName ?? "",
      state: data?.state ?? "",
      city: data?.city ?? "",
      lga: data?.lga ?? "",
    },
    companyLogo: data?.logoUrl ?? null,
    profileImage: local.profileImage,
    colors: {
      ...local.colors, ...serverColors,
    },
    updateProfile: async (p) => {
      await update.mutateAsync({
        supportEmail: p.email || null, supportPhone: p.phone || null, address: p.address || null,
        state: p.state || null, city: p.city || null, lga: p.lga || null,
      });
    },
    setCompanyLogo: async (_logo, file) => {
      if (!file)
        throw new Error("Removing the company logo isn't available yet.");
      await uploadLogo.mutateAsync(file);
    },
    setProfileImage: profileImage => local.set({ profileImage }),
    setColors: async (colors) => {
      const branding = Object.fromEntries(Object.entries(SERVER_COLORS).flatMap(([
        api,
        key,
      ]) => (colors[key] ? [
        [
          api,
          colors[key],
        ],
      ] : [])));
      // An empty set means "reset to defaults", which the API takes as null.
      await update.mutateAsync({ branding: Object.keys(branding).length ? branding : null });
      local.set({ colors });
    },
  };
  return selector(state);
}
