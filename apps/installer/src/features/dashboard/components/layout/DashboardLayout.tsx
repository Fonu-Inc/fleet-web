import { useInstallerDisplayPreferences } from "@truckmoov/api/auth";
import { ErrorBoundary } from "@truckmoov/reusables/components/ErrorBoundary";
import { useEffect } from "react";
import {
  Outlet, useLocation, useNavigation,
} from "react-router";
import { SaferSignInOffer } from "@/features/auth/components/ui/SaferSignInOffer";
import { DashboardHeader } from "@/features/dashboard/components/ui/DashboardHeader";
import { DashboardSidebar } from "@/features/dashboard/components/ui/DashboardSidebar";
import { useSidebarStore } from "@/features/dashboard/stores/sidebarStore";
import { cn } from "@/lib/utils";
import { SetupGate } from "@/shared/components/layout/SetupGate";
import { useIdleSignOut } from "@/shared/hooks/useIdleSignOut";
import { useInstallerKycSubmitted } from "@/shared/hooks/useKycSubmitted";
import { useOnboardingStore } from "@/shared/stores/onboardingStore";
import { useAuthStore } from "@/stores/authStore";

/**
 * The dashboard shell, mounted as a pathless layout route (see
 * `shared/lib/route.tsx`) so the sidebar and top bar survive navigation instead
 * of remounting per page.
 *
 * Pages render their own content, heading included (`PageTitle`), as in the design app.
 *
 * This component re-renders on every navigation: it needs the pathname to retire Get
 * Started. `DashboardSidebar` is `memo`'d and takes no props, so that re-render
 * stops at the sidebar boundary instead of walking the whole nav tree.
 */
export function DashboardLayout() {
  const collapsed = useSidebarStore(s => s.collapsed);
  const { pathname } = useLocation();
  const navigating = useNavigation().state !== "idle";
  const submitted = useInstallerKycSubmitted();
  useRetireGetStarted(pathname);
  useIdleSignOut(useInstallerDisplayPreferences().data?.data.sessionTimeoutMinutes);

  return (
    <div className="min-h-screen bg-background">
      {/* Page chunks load on demand, so a click can block for a moment.
          Without this the wait reads as the app freezing. */}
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
          // ponytail: mobile drops the fixed sidebar entirely (rendered as a
          // Sheet instead), so the content column takes the full width. `md:`
          // is the same 768px cutoff useIsMobile flips on.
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
      <ErrorBoundary><SaferSignInOffer /></ErrorBoundary>
    </div>
  );
}

/**
 * Ties the Get Started journey to the signed-in installer, and once verification is
 * submitted, retires it when any other page is opened: the optional
 * setup steps are not required (FleetPro changes report, 4 Dec 2026).
 */
function useRetireGetStarted(pathname: string) {
  const userId = useAuthStore(s => s.user?.id);
  const claim = useOnboardingStore(s => s.claim);
  const owned = useOnboardingStore(s => !!userId && s.ownerId === userId);
  const submitted = useInstallerKycSubmitted();
  const retired = useOnboardingStore(s => s.retired);
  const retire = useOnboardingStore(s => s.retire);
  useEffect(
    () => {
      if (userId)
        claim(userId);
    },
    [
      userId,
      claim,
    ],
  );
  useEffect(
    () => {
      if (owned && submitted && !retired && pathname !== "/get-started")
        retire();
    },
    [
      owned,
      submitted,
      retired,
      pathname,
      retire,
    ],
  );
}
