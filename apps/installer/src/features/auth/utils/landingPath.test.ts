import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  afterEach, describe, expect, it, vi,
} from "vitest";
import { landingPath } from "@/features/auth/utils/landingPath";
import { useAuthStore } from "@/stores/authStore";

function signedInAs(role: string, status: string) {
  useAuthStore.setState({ user: { role } } as never);
  vi.spyOn(
    queryClient,
    "fetchQuery",
  ).mockResolvedValue(role === "DEVICE_PARTNER" ? { status } : { kyc: { status } });
}

describe(
  "landingPath",
  () => {
    afterEach(() => vi.restoreAllMocks());

    it(
      "sends an installer or partner who has not submitted verification to Get Started",
      async () => {
        signedInAs(
          "INSTALLER",
          "not_started",
        );
        expect(await landingPath(null)).toBe("/get-started");
        signedInAs(
          "DEVICE_PARTNER",
          "in_progress",
        );
        expect(await landingPath(null)).toBe("/get-started");
      },
    );

    it(
      "sends a verified or submitted one to the dashboard, and keeps a deep link",
      async () => {
        signedInAs(
          "DEVICE_PARTNER",
          "verifying",
        );
        expect(await landingPath(null)).toBe("/");
        signedInAs(
          "INSTALLER",
          "not_started",
        );
        expect(await landingPath("/jobs/FL-1")).toBe("/jobs/FL-1");
      },
    );

    it(
      "falls back to the dashboard when the check fails",
      async () => {
        useAuthStore.setState({ user: { role: "INSTALLER" } } as never);
        vi.spyOn(
          queryClient,
          "fetchQuery",
        ).mockRejectedValue(new Error("offline"));
        expect(await landingPath(null)).toBe("/");
      },
    );
  },
);
