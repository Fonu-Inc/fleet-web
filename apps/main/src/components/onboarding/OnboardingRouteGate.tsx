import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { getInstallationStatusQueryOptions } from "@truckmoov/api/auth";
import {
  Navigate, useLocation,
} from "react-router";
import { useAuthStore } from "@/features/auth/stores/authStore";
import {
  GET_STARTED_PATH, GET_STARTED_ROLES, isInstallationPending, isOpenDuringSetup,
} from "@/features/get-started/utils/installationProgress";
import { PageLoader } from "@/shared/components/ui/PageLoader";

/**
 * While setup is in progress only Get Started and support open: any other URL, typed or
 * linked, lands on Get Started. Everything opens once the installation status turns fleet_ready.
 */
export function OnboardingRouteGate({ children }: { children: ReactNode }) {
  const role = useAuthStore(s => s.user?.role);
  const onboardingRole = Boolean(role && GET_STARTED_ROLES.includes(role));
  const { pathname } = useLocation();
  const status = useQuery({
    ...getInstallationStatusQueryOptions(),
    enabled: onboardingRole,
    staleTime: 60 * 1000,
  });

  if (!onboardingRole || isOpenDuringSetup(pathname))
    return children;
  if (status.isLoading)
    return <PageLoader />;
  if (isInstallationPending(status.data?.data)) {
    return (
      <Navigate
        to={GET_STARTED_PATH}
        replace
      />
    );
  }
  return children;
}
