import type { BrandColors } from "@/shared/utils/branding";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEMO_PARTNER } from "@/shared/utils/demoPartner";

export type PartnerProfile = {
  organizationName: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
};

type ProfileState = {
  profile: PartnerProfile;
  /** Uploaded company logo (data URL). `null` shows the default logo in the sidebar. */
  companyLogo: string | null;
  /** Uploaded profile picture (data URL) for the header. */
  profileImage: string | null;
  colors: BrandColors;
  updateProfile: (profile: PartnerProfile) => void;
  setCompanyLogo: (logo: string | null) => void;
  setProfileImage: (image: string | null) => void;
  setColors: (colors: BrandColors) => void;
};

/**
 * ponytail: mock data from fleetflow parity port — wire to packages/api.
 * The signed-in partner's company details and branding, editable in Settings.
 */
export const usePartnerProfileStore = create<ProfileState>()(persist(
  set => ({
    profile: {
      organizationName: DEMO_PARTNER.organizationName,
      contactName: DEMO_PARTNER.contactName,
      email: DEMO_PARTNER.email,
      phone: DEMO_PARTNER.phone,
      address: DEMO_PARTNER.address,
    },
    companyLogo: null,
    profileImage: null,
    colors: {},
    updateProfile: profile => set({ profile }),
    setCompanyLogo: companyLogo => set({ companyLogo }),
    setProfileImage: profileImage => set({ profileImage }),
    setColors: colors => set({ colors }),
  }),
  {
    name: "device-partner-profile",
    version: 1,
  },
));
