import { useQuery } from "@tanstack/react-query";
import { partnerSecurityQueryOptions } from "@truckmoov/api/auth/device-partner";
import { ErrorBoundary } from "@truckmoov/reusables/components/ErrorBoundary";
import { useEffect } from "react";
import {
  Outlet, useLocation, useNavigation,
} from "react-router";
import { DashboardHeader } from "@/features/partner-dashboard/components/ui/DashboardHeader";
import { DashboardSidebar } from "@/features/partner-dashboard/components/ui/DashboardSidebar";
import { useSidebarStore } from "@/features/partner-dashboard/stores/sidebarStore";
import { cn } from "@/lib/utils";
import { BrandingStyle } from "@/shared/components/layout/BrandingStyle";
import { SetupGate } from "@/shared/components/layout/SetupGate";
import { useIdleSignOut } from "@/shared/hooks/useIdleSignOut";
import { useKycSubmitted } from "@/shared/hooks/useKycSubmitted";
import { useOnboardingStore } from "@/shared/stores/partnerOnboardingStore";

/**
 * The dashboard shell, mounted as a pathless layout route so the sidebar and top bar survive
 * navigation. Pages render their own content, heading included.
 */
export function DashboardLayout() {
  const collapsed = useSidebarStore(s => s.collapsed);
  const { pathname } = useLocation();
  const navigating = useNavigation().state !== "idle";
  const submitted = useKycSubmitted();
  useRetireGetStarted(pathname);
  useEffect(
    () => {
      const previous = document.title;
      document.title = "FleetPro | Partner Portal";
      return () => {
        document.title = previous;
      };
    },
    [],
  );
  useIdleSignOut(useQuery(partnerSecurityQueryOptions()).data?.sessionTimeoutMinutes);

  return (
    <div className="min-h-screen bg-background">
      <BrandingStyle />
      <div
        role="presentation"
        className={cn(
          "fixed inset-x-0 top-0 z-50 h-0.5 bg-primary transition-opacity duration-150 motion-reduce:transition-none",
          navigating ? "animate-pulse opacity-100" : "opacity-0",
        )}
      />
      <ErrorBoundary><DashboardSidebar /></ErrorBoundary>
      <div
        className={cn(
          "flex min-h-screen min-w-0 flex-col bg-card transition-all duration-300",
          collapsed ? "md:ml-20" : "md:ml-64",
        )}
      >
        <ErrorBoundary>
          <DashboardHeader />
        </ErrorBoundary>
        <main className="min-w-0 flex-1 p-3 sm:p-6">
          <ErrorBoundary>
            <SetupGate submitted={submitted}><Outlet /></SetupGate>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}

/**
 * Once verification is submitted, opening any other page retires Get Started (report, 4 Dec):
 * the optional setup actions are not required.
 */
function useRetireGetStarted(pathname: string) {
  const submitted = useKycSubmitted();
  const retired = useOnboardingStore(s => s.retired);
  const retire = useOnboardingStore(s => s.retire);
  useEffect(
    () => {
      if (submitted && !retired && pathname !== "/get-started")
        retire();
    },
    [
      submitted,
      retired,
      pathname,
      retire,
    ],
  );
}
