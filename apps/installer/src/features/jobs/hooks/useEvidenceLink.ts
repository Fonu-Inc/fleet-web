import { useQuery } from "@tanstack/react-query";
import { getInstallerEvidenceLink } from "@truckmoov/api/auth";

// The link is short-lived; re-read it before it can expire.
const LINK_STALE_MS = 4 * 60 * 1000;

/** A signed URL for one evidence photo, for its thumbnail (GET /auth/installer/jobs/:id/evidence/:evidenceId). */
export function useEvidenceLink(jobId: string, evidenceId: string) {
  return useQuery({
    queryKey: [
      "installerEvidenceLink",
      jobId,
      evidenceId,
    ],
    queryFn: async () => (await getInstallerEvidenceLink({
      jobId,
      evidenceId,
    })).data.url,
    staleTime: LINK_STALE_MS,
    gcTime: LINK_STALE_MS,
  });
}
