import type { KycSubmission } from "@/features/kyc/utils/kycSubmissions";
import {
  useQueries, useQuery,
} from "@tanstack/react-query";
import { getSystemInstallersQueryOptions } from "@truckmoov/api/auth";
import {
  adminDevicePartnerQueryOptions,
  adminDevicePartnersQueryOptions,
  adminInstallerKycQueryOptions,
} from "@truckmoov/api/auth/device-partner";
import {
  REVIEW_STATUSES, submissionKey,
} from "@/features/kyc/utils/kycSubmissions";

/** The widest page the list endpoints serve. */
const FETCH_LIMIT = 100;

/**
 * Every device partner and installer KYC that is waiting for a person or has been decided.
 *
 * ponytail: there is no KYC submissions endpoint. Device partners list their KYC status, so
 * only submitted ones load their KYC (for the date and details); the installers list has no
 * KYC status, so every installer's KYC loads, one request each. Past 100 partners or 100
 * installers the rest are missed. Swap all of this for one list endpoint when the API has it.
 */
export function useKycSubmissions() {
  const partners = useQuery(adminDevicePartnersQueryOptions({ limit: FETCH_LIMIT }));
  const installers = useQuery(getSystemInstallersQueryOptions({ limit: FETCH_LIMIT }));

  const submittedPartners = (partners.data?.items ?? []).filter(p => REVIEW_STATUSES.includes(p.kycStatus));
  const installerItems = installers.data?.data.items ?? [];

  const partnerDetails = useQueries({ queries: submittedPartners.map(p => adminDevicePartnerQueryOptions(p.id)) });
  const installerKyc = useQueries({ queries: installerItems.map(i => adminInstallerKycQueryOptions(i.id)) });

  const rows: KycSubmission[] = [
    ...submittedPartners.map((p, n): KycSubmission => ({
      key: submissionKey(
        "Device Partner",
        p.id,
      ),
      id: p.id,
      type: "Device Partner",
      name: p.contactName,
      company: p.companyName,
      email: p.email,
      phone: p.phoneNumber,
      status: p.kycStatus,
      kyc: partnerDetails[n]?.data?.kyc,
    })),
    ...installerItems.flatMap((i, n): KycSubmission[] => {
      const kyc = installerKyc[n]?.data;
      if (!kyc || !REVIEW_STATUSES.includes(kyc.status))
        return [];
      return [
        {
          key: submissionKey(
            "Installer",
            i.id,
          ),
          id: i.id,
          type: "Installer",
          name: `${i.firstName} ${i.lastName}`,
          // ponytail: the installer API sends no company (device partner) name yet
          company: null,
          email: i.email,
          phone: i.phoneNumber,
          status: kyc.status,
          kyc,
        },
      ];
    }),
  ].sort((a, b) => (b.kyc?.submittedAt ?? "").localeCompare(a.kyc?.submittedAt ?? ""));

  return {
    rows,
    // Installers are only placed once their KYC answers, so wait for all of them.
    isLoading: partners.isLoading || installers.isLoading || installerKyc.some(q => q.isLoading),
    isError: partners.isError || installers.isError,
    refetch: () => {
      void partners.refetch();
      void installers.refetch();
    },
  };
}
