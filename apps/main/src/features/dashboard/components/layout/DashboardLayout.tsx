import { useQuery } from "@tanstack/react-query";
import { getInstallationStatusQueryOptions } from "@truckmoov/api/auth";
import { ErrorBoundary } from "@truckmoov/reusables/components/ErrorBoundary";
import { FeaturesLoadError } from "@truckmoov/reusables/components/feature/FeaturesLoadError";
import NotFound from "@truckmoov/reusables/components/pages/NotFound";
import {
  useFeatures, useFeaturesLiveUpdates,
} from "@truckmoov/reusables/hooks/useFeatures";
import {
  Outlet, useLocation, useNavigation,
} from "react-router";
import { OnboardingRouteGate } from "@/components/onboarding/OnboardingRouteGate";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { DashboardHeader } from "@/features/dashboard/components/ui/DashboardHeader";
import { DashboardSidebar } from "@/features/dashboard/components/ui/DashboardSidebar";
import { TableRowIcons } from "@/features/dashboard/components/ui/TableRowIcons";
import { useSidebarStore } from "@/features/dashboard/stores/sidebarStore";
import {
  matchNavEntry, resolveLabel,
} from "@/features/dashboard/utils/sidebarNav";
import { GET_STARTED_ROLES } from "@/features/get-started/utils/installationProgress";
import { cn } from "@/lib/utils";
import { PageLoader } from "@/shared/components/ui/PageLoader";
import { featureKeysFor } from "@/shared/lib/featureRoutes";

/**
 * The dashboard shell, mounted as a pathless layout route (see
 * `shared/lib/route.tsx`) so the sidebar and top bar survive navigation instead
 * of remounting per page.
 *
 * Pages render only their own content. The page's title and whether it is
 * full-bleed come from its entry in `sidebarNav.ts` — one route, one name.
 *
 * This component re-renders on every navigation — it needs the pathname for the
 * title. `DashboardSidebar` is `memo`'d and takes no props, so that re-render
 * stops at the sidebar boundary instead of walking the whole nav tree.
 */
export function DashboardLayout() {
  const collapsed = useSidebarStore(s => s.collapsed);
  const role = useAuthStore(s => s.user?.role);
  const { pathname } = useLocation();
  const navigating = useNavigation().state !== "idle";
  const entry = matchNavEntry(pathname);
  useFeaturesLiveUpdates();
  // Started alongside the features list rather than after it, so the setup gate below doesn't add a second wait.
  useQuery({
    ...getInstallationStatusQueryOptions(),
    enabled: Boolean(role && GET_STARTED_ROLES.includes(role)),
    staleTime: 60 * 1000,
  });
  const {
    features, isEnabled, isError: featuresFailed, isFetching: featuresFetching, refetch: refetchFeatures,
  } = useFeatures();
  const featureOff = !featureKeysFor(pathname).every(isEnabled);
  const content = !features
    ? featuresFailed
      ? (
          <FeaturesLoadError
            onRetry={refetchFeatures}
            retrying={featuresFetching}
          />
        )
      : <PageLoader />
    : featureOff
      ? <NotFound />
      : <OnboardingRouteGate><Outlet /></OnboardingRouteGate>;

  return (
    <div className="min-h-screen bg-background">
      {/* Page chunks load on demand, so a click can block for a moment.
          Without this the wait reads as the app freezing. */}
      <div
        role="presentation"
        className={cn(
          "fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-primary transition-opacity duration-200 motion-reduce:animate-none",
          navigating ? "animate-nav-progress opacity-100" : "opacity-0",
        )}
      />
      {/* The shell stays off paper, so a printed page (the P&L statement) is the page alone. */}
      <div className="contents print:hidden"><ErrorBoundary><DashboardSidebar /></ErrorBoundary></div>
      <TableRowIcons />
      <div
        className={cn(
          "flex min-h-screen min-w-0 flex-col bg-card",
          // Mobile drops the fixed sidebar (rendered as a Sheet instead), so the
          // content column takes the full width. `md:` is the same 768px cutoff
          // useIsMobile flips on.
          collapsed ? "md:ml-20" : "md:ml-64",
          "print:ml-0",
        )}
      >
        <div className="contents print:hidden">
          <ErrorBoundary>
            <DashboardHeader title={entry && (!entry.manualTitle || (role != null && entry.titleForRoles?.includes(role))) ? resolveLabel(
              entry,
              role,
            ) : ""}
            />
          </ErrorBoundary>
        </div>
        <main className={cn(
          "min-w-0 flex-1 p-4 pb-24 md:p-6 md:pb-24", // bottom room so the floating support bubble never covers the last row
          entry?.fullWidth && "p-0 md:p-0",
          "print:p-0",
        )}
        >
          {/* Keyed so a crash on one page doesn't follow you to the next. */}
          <ErrorBoundary key={pathname}>
            {content}
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
