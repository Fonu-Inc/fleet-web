import type { UserRole } from "@truckmoov/api/auth";
import type React from "react";
import type { ComponentType } from "react";
import { RequireRole } from "@truckmoov/reusables/components/auth/RequireRole";
import NotAuthorized from "@truckmoov/reusables/components/pages/NotAuthorized";
import NotFound from "@truckmoov/reusables/components/pages/NotFound";
import RouteError from "@truckmoov/reusables/components/pages/RouteError";
import {
  lazy, Suspense,
} from "react";
import {
  createBrowserRouter, Navigate,
} from "react-router";
import App from "@/App";
import { AuthLayout } from "@/features/auth/components/layout/AuthLayout";
import AuthPage from "@/features/auth/components/pages/AuthPage";
import { DashboardLayout } from "@/features/dashboard/components/layout/DashboardLayout";
import { INSTALLER_ROLES } from "@/features/dashboard/utils/sidebarNav";
import { DashboardLayout as PartnerDashboardLayout } from "@/features/partner-dashboard/components/layout/DashboardLayout";
import { DEVICE_PARTNER_ROLES } from "@/features/partner-dashboard/utils/sidebarNav";
import { RouteFallback } from "@/shared/components/ui/RouteFallback";
import { useAuthStore } from "@/stores/authStore";

const useRole = () => useAuthStore(s => s.user?.role);

/**
 * Wrap a Component with a role check. URL-typing a page as another role
 * lands on /not-authorized instead of rendering. Guarding the shell covers
 * every child route through the outlet; role-only pages add their own guard.
 */
function withGuard(allow: UserRole[], Loaded: React.ComponentType<unknown>) {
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

/**
 * One portal, two roles: field installers and device partners sign in here alike, and the
 * shell and each shared path render the page for the signed-in role.
 */
const PORTAL_ROLES = [
  ...INSTALLER_ROLES,
  ...DEVICE_PARTNER_ROLES,
];
const isPartner = (role?: string) => role === "DEVICE_PARTNER";

/** Render the installer or the partner version of a screen, by the signed-in role. */
function pickByRole(Installer: ComponentType, Partner: ComponentType) {
  return function RoleScreen() {
    const Screen = isPartner(useRole()) ? Partner : Installer;
    return <Screen />;
  };
}

const GuardedDashboardLayout = withGuard(
  PORTAL_ROLES,
  pickByRole(
    DashboardLayout,
    PartnerDashboardLayout,
  ),
);

type PageModule = () => Promise<{ default: ComponentType }>;

/** A path both roles have (`/`, `/get-started`, …): each role gets its own page, loaded on first use. */
function byRole(installer: PageModule, partner: PageModule) {
  const Page = pickByRole(
    lazy(installer),
    lazy(partner),
  );
  return function RolePage() {
    return (
      <Suspense fallback={<RouteFallback />}>
        <Page />
      </Suspense>
    );
  };
}

/** A path only one role has: the other role lands on /not-authorized. */
function only(allow: UserRole[], page: PageModule) {
  return async () => ({
    Component: withGuard(
      allow,
      (await page()).default,
    ),
  });
}

/**
 * App is a pathless layout route: it owns the provider tower, the AuthGuard
 * and the Outlet. Children therefore keep absolute paths.
 *
 * Which of these need a session is decided by AuthGuard from PUBLIC_ROUTES
 * (features/auth/utils/publicRoutes.ts), not by nesting here.
 *
 * Pages load through `lazy` — one chunk each. `DashboardLayout` renders the
 * pending state as a top progress bar, so there is no Suspense boundary.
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
          {
            path: "/auth/forgot-password",
            lazy: async () => ({ Component: (await import("@/features/auth/components/pages/ForgotPasswordPage")).default }),
          },
          // Device partners' own sign-in: a separate identity from an installer with the same email.
          {
            path: "/partner/auth", Component: AuthPage,
          },
          {
            path: "/partner/auth/forgot-password",
            lazy: async () => ({ Component: (await import("@/features/auth/components/pages/ForgotPasswordPage")).default }),
          },
        ],
      },
      // Standalone card screens reached from email links — no branding panel.
      {
        path: "/auth/invite",
        lazy: async () => ({ Component: (await import("@/features/auth/components/pages/InvitePage")).default }),
      },
      {
        path: "/auth/reset-password",
        lazy: async () => ({ Component: (await import("@/features/auth/components/pages/ResetPasswordPage")).default }),
      },
      // The platform's reset email uses apps/main's link shape: /auth/verify-email?token=&type=reset-password.
      {
        path: "/auth/verify-email",
        lazy: async () => ({ Component: (await import("@/features/auth/components/pages/ResetPasswordPage")).default }),
      },
      {
        path: "/not-authorized", Component: NotAuthorized,
      },
      {
        Component: GuardedDashboardLayout,
        children: [
          {
            path: "/",
            Component: byRole(
              () => import("@/features/jobs/components/pages/DashboardPage"),
              () => import("@/features/partner-overview/components/pages/DashboardPage"),
            ),
          },
          {
            path: "/get-started",
            Component: byRole(
              () => import("@/features/get-started/components/pages/GetStartedPage"),
              () => import("@/features/partner-get-started/components/pages/GetStartedPage"),
            ),
          },
          {
            path: "/support",
            Component: byRole(
              () => import("@/features/support/components/pages/SupportPage"),
              () => import("@/features/partner-support/components/pages/SupportPage"),
            ),
          },
          {
            path: "/settings",
            Component: byRole(
              () => import("@/features/profile/components/pages/SettingsPage"),
              () => import("@/features/partner-settings/components/pages/SettingsPage"),
            ),
          },
          // Installers only.
          {
            path: "/jobs",
            lazy: only(
              INSTALLER_ROLES,
              () => import("@/features/jobs/components/pages/JobsPage"),
            ),
          },
          {
            path: "/jobs/:jobId",
            lazy: only(
              INSTALLER_ROLES,
              () => import("@/features/jobs/components/pages/JobDetailPage"),
            ),
          },
          {
            path: "/notifications",
            lazy: only(
              INSTALLER_ROLES,
              () => import("@/features/jobs/components/pages/NotificationsPage"),
            ),
          },
          // Device partners only.
          {
            path: "/inventory",
            lazy: only(
              DEVICE_PARTNER_ROLES,
              () => import("@/features/partner-devices/components/pages/DevicesPage"),
            ),
          },
          {
            path: "/devices/requests",
            element: (
              <Navigate
                to="/inventory?view=requests"
                replace
              />
            ),
          },
          {
            path: "/installations",
            lazy: only(
              DEVICE_PARTNER_ROLES,
              () => import("@/features/partner-installation/components/pages/InstallationPage"),
            ),
          },
        ],
      },
      {
        path: "*", Component: NotFound,
      },
    ],
  },
]);
