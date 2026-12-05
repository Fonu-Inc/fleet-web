import { revokeSession } from "@truckmoov/api/auth";
import { useAuthStore as useApiAuthStore } from "@truckmoov/api/lib/auth-store";
import { queryClient } from "@truckmoov/api/lib/query-client";
import { create } from "zustand";

/**
 * The signed-in device partner. `role` is a plain string, not the API's `UserRole`:
 * the backend has no DEVICE_PARTNER role yet, so the union would reject it.
 */
export type PortalUser = {
  id: string;
  email: string;
  role: string;
  tenantId: string;
};

/**
 * ponytail: demo session for the parity port. The backend has no DEVICE_PARTNER role or
 * endpoints yet, so nobody can sign in for real. The demo session carries no token (it can
 * reach mock screens only) and lives under its own key, so it never touches the shared
 * `truckmoov_auth` session the other apps use on localhost. Delete it once real accounts exist.
 */
const DEMO_SESSION_KEY = "device-partner-demo-session";

export const DEMO_USER: PortalUser = {
  id: "demo-device-partner",
  email: "andrew@standrews.ng",
  role: "DEVICE_PARTNER",
  tenantId: "demo",
};

/** Dev builds, or a deployment that opts in with VITE_DEVICE_PARTNER_DEMO=true. */
export const DEMO_SESSION_ENABLED = import.meta.env.DEV || import.meta.env.VITE_DEVICE_PARTNER_DEMO === "true";

type AuthState = {
  user: PortalUser | null;
  isAuthenticated: boolean;
  isAuthReady: boolean;
  isDemo: boolean;
  bootstrapFromSession: () => Promise<void>;
  startDemoSession: () => void;
  logout: () => Promise<void>;
};

function readDemoFlag() {
  try {
    return DEMO_SESSION_ENABLED && localStorage.getItem(DEMO_SESSION_KEY) === "1";
  }
  catch {
    return false;
  }
}

export const useAuthStore = create<AuthState>(set => ({
  user: null,
  isAuthenticated: false,
  isAuthReady: false,
  isDemo: false,
  bootstrapFromSession: async () => {
    if (readDemoFlag()) {
      set({
        user: DEMO_USER,
        isAuthenticated: true,
        isAuthReady: true,
        isDemo: true,
      });
      return;
    }
    const {
      accessToken,
      user: apiUser,
    } = useApiAuthStore.getState();
    if (accessToken && apiUser) {
      set({
        user: apiUser,
        isAuthenticated: true,
        isAuthReady: true,
        isDemo: false,
      });
      return;
    }
    set({
      user: null,
      isAuthenticated: false,
      isAuthReady: true,
      isDemo: false,
    });
  },
  startDemoSession: () => {
    if (!DEMO_SESSION_ENABLED)
      return;
    localStorage.setItem(
      DEMO_SESSION_KEY,
      "1",
    );
    set({
      user: DEMO_USER,
      isAuthenticated: true,
      isAuthReady: true,
      isDemo: true,
    });
  },
  logout: async () => {
    localStorage.removeItem(DEMO_SESSION_KEY);
    // Revoke first: the request needs the bearer token we are about to clear. A failed
    // revoke must not strand the user signed in, so local state clears regardless.
    const { refreshToken } = useApiAuthStore.getState();
    if (refreshToken)
      await revokeSession({ data: { refreshToken } }).catch(() => {});
    useApiAuthStore.getState().logout();
    queryClient.clear();
    set({
      user: null,
      isAuthenticated: false,
      isAuthReady: true,
      isDemo: false,
    });
  },
}));
