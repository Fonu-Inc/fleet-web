import type React from "react";
import { RequireRole } from "@truckmoov/reusables/components/auth/RequireRole";
import NotAuthorized from "@truckmoov/reusables/components/pages/NotAuthorized";
import NotFound from "@truckmoov/reusables/components/pages/NotFound";
import RouteError from "@truckmoov/reusables/components/pages/RouteError";
import { createBrowserRouter } from "react-router";
import App from "@/App";
import { AuthLayout } from "@/features/auth/components/layout/AuthLayout";
import AuthPage from "@/features/auth/components/pages/AuthPage";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { DashboardLayout } from "@/features/dashboard/components/layout/DashboardLayout";
import { DEVICE_PARTNER_ROLES } from "@/features/dashboard/utils/sidebarNav";
import { RouteFallback } from "@/shared/components/ui/RouteFallback";

const useRole = () => useAuthStore(s => s.user?.role);

/** Every route shares DEVICE_PARTNER_ROLES, so guarding the shell covers the whole tree. */
function withGuard(allow: string[], Loaded: React.ComponentType<unknown>) {
  return function Guarded(props: Record<string, unknown>) {
    const role = useRole();
    if (!role || !allow.includes(role)) {
      return (
        <RequireRole
          allow={allow}
          useRole={useRole}
        />
      );
    }
    return <Loaded {...props} />;
  };
}

const GuardedDashboardLayout = withGuard(
  DEVICE_PARTNER_ROLES,
  DashboardLayout,
);

/**
 * App is a pathless layout route: it owns the provider tower, the AuthGuard and the Outlet.
 * Which routes need a session is decided by AuthGuard from PUBLIC_ROUTES. Pages load through
 * `lazy`, one chunk each.
 *
 * Tabs follow the design app: Radix Tabs driven by query params (`?view=`, `?tab=`,
 * `?screen=`), kept as-is for parity (see docs/page-parity.md, Override note).
 */
export const router = createBrowserRouter([
  {
    Component: App,
    HydrateFallback: RouteFallback,
    ErrorBoundary: RouteError,
    children: [
      {
        Component: AuthLayout,
        children: [
          {
            path: "/auth", Component: AuthPage,
          },
        ],
      },
      {
        path: "/not-authorized", Component: NotAuthorized,
      },
      {
        Component: GuardedDashboardLayout,
        children: [
          {
            path: "/",
            lazy: async () => ({ Component: (await import("@/features/overview/components/pages/DashboardPage")).default }),
          },
          {
            path: "/get-started",
            lazy: async () => ({ Component: (await import("@/features/get-started/components/pages/GetStartedPage")).default }),
          },
          {
            path: "/inventory",
            lazy: async () => ({ Component: (await import("@/features/devices/components/pages/DevicesPage")).default }),
          },
          {
            path: "/installations",
            lazy: async () => ({ Component: (await import("@/features/installation/components/pages/InstallationPage")).default }),
          },
          {
            path: "/support",
            lazy: async () => ({ Component: (await import("@/features/support/components/pages/SupportPage")).default }),
          },
          {
            path: "/settings",
            lazy: async () => ({ Component: (await import("@/features/settings/components/pages/SettingsPage")).default }),
          },
        ],
      },
      {
        path: "*", Component: NotFound,
      },
    ],
  },
]);
