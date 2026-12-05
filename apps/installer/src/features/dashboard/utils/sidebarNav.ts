import type { UserRole } from "@truckmoov/api/auth";
import type { ElementType } from "react";
import {
  LayoutDashboard,
  LifeBuoy,
  Rocket,
  Settings,
  Wrench,
} from "lucide-react";

/**
 * The installer nav is flat — no collapsible groups. The group machinery in
 * `apps/admin` / `apps/main` stayed behind rather than arriving with no caller.
 */
export type SidebarNavItem = {
  /** Nav link text. */
  label: string;
  href: string;
  icon: ElementType;
  /** Shown only while the Get Started journey is open (see `useOnboardingStore`). */
  onboardingOnly?: boolean;
  /** Roles allowed to see this entry. */
  hasPermission?: UserRole[];
};

export type SidebarEntry = SidebarNavItem;

/**
 * The roles that can sign in to the installer portal. Exported so route.tsx
 * gates the whole dashboard shell with the same list the sidebar uses.
 *
 * ponytail: INSTALLER only. Add SUPER_ADMIN here if support staff ever need to
 * open the portal as a tenant installer — deliberately left out until asked,
 * so a platform admin cannot wander in by typing the URL.
 */
export const INSTALLER_ROLES: UserRole[] = ["INSTALLER"];

/**
 * Every sidebar entry, in order, as in the design app's Installer portal. There is no
 * top-bar title: every page renders its own in-page heading (`PageTitle`).
 */
export const SIDEBAR_ENTRIES: (SidebarNavItem & { hasPermission: UserRole[] })[] = [
  {
    label: "Get Started", href: "/get-started", icon: Rocket, hasPermission: INSTALLER_ROLES, onboardingOnly: true,
  },
  {
    label: "Dashboard", href: "/", icon: LayoutDashboard, hasPermission: INSTALLER_ROLES,
  },
  {
    label: "Installations", href: "/jobs", icon: Wrench, hasPermission: INSTALLER_ROLES,
  },
  {
    label: "Support", href: "/support", icon: LifeBuoy, hasPermission: INSTALLER_ROLES,
  },
  {
    label: "Settings", href: "/settings", icon: Settings, hasPermission: INSTALLER_ROLES,
  },
];

const entriesByKey = new Map<string, SidebarEntry[]>();

/**
 * The entries this role may see, in `SIDEBAR_ENTRIES` order. Get Started drops out once
 * onboarding is retired.
 *
 * Cached per role and onboarding state, never invalidated: `SIDEBAR_ENTRIES` is a module
 * constant, so the sidebar's `memo`'d rows never see a new prop object.
 */
export function getEntriesForRole(role: UserRole, onboardingOpen: boolean): SidebarEntry[] {
  const key = `${role}:${onboardingOpen}`;
  const cached = entriesByKey.get(key);
  if (cached)
    return cached;

  const visible = SIDEBAR_ENTRIES.filter(entry => entry.hasPermission.includes(role) && (onboardingOpen || !entry.onboardingOnly));
  entriesByKey.set(
    key,
    visible,
  );
  return visible;
}
