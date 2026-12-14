import type { ReactNode } from "react";
import NotFound from "@truckmoov/reusables/components/pages/NotFound";
import {
  Navigate, useLocation,
} from "react-router";
import {
  EMAIL_LINK_ROUTES, PUBLIC_ROUTES,
} from "@/features/auth/utils/publicRoutes";
import { useBackOfficePersona } from "@/shared/hooks/useBackOfficePersona";
import {
  BACK_OFFICE_HOME, isBackOfficePathAllowed,
} from "@/shared/utils/backOffice";
import { useAuthStore } from "@/stores/authStore";

/**
 * Logged out -> public routes only. Logged in -> everything.
 *
 * Sits above the router Outlet, so no route needs to declare whether it is
 * protected: membership in PUBLIC_ROUTES is the whole rule.
 */
export function AuthGuard({ children }: { children: ReactNode }) {
  const location = useLocation();
  const {
    isAuthenticated, isAuthReady,
  } = useAuthStore();
  const persona = useBackOfficePersona();

  // Session bootstrap is still in flight — render nothing rather than
  // flashing a redirect we may be about to reverse.
  if (!isAuthReady) {
    return null;
  }

  const isPublic = PUBLIC_ROUTES.includes(location.pathname);

  if (!isAuthenticated && !isPublic) {
    return (
      <Navigate
        to="/auth"
        replace
        state={{ from: location }}
      />
    );
  }

  // Signed in and sitting on the login screen — send them to the dashboard.
  if (isAuthenticated && isPublic && !EMAIL_LINK_ROUTES.includes(location.pathname)) {
    return (
      <Navigate
        to={persona ? BACK_OFFICE_HOME : "/"}
        replace
      />
    );
  }

  // A back-office persona's home is its own dashboard; other pages are Not Found (design `Ygt`).
  if (isAuthenticated && !isPublic) {
    if (persona && location.pathname === "/") {
      return (
        <Navigate
          to={BACK_OFFICE_HOME}
          replace
        />
      );
    }
    // A return path left by a back-office session lands platform staff on their own dashboard.
    if (!persona && location.pathname === BACK_OFFICE_HOME) {
      return (
        <Navigate
          to="/"
          replace
        />
      );
    }
    if (!isBackOfficePathAllowed(
      persona,
      location.pathname,
    )) {
      return <NotFound />;
    }
  }

  return <>{children}</>;
}
