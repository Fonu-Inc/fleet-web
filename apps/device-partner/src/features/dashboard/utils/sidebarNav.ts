import type { ElementType } from "react";
import {
  Cpu,
  LayoutDashboard,
  LifeBuoy,
  Rocket,
  Settings,
  Wrench,
} from "lucide-react";

/** A flat nav, as in the design app's Device Partner portal. */
export type SidebarNavItem = {
  /** Nav link text. */
  label: string;
  href: string;
  icon: ElementType;
  /** Roles allowed to see this entry. */
  hasPermission: string[];
  /** Shown only while the Get Started journey is open (see `useOnboardingStore`). */
  onboardingOnly?: boolean;
};

/**
 * The roles that can open the device partner portal. Exported so route.tsx gates the whole
 * shell with the same list the sidebar uses.
 *
 * ponytail: "DEVICE_PARTNER" is not in the API's `UserRole` yet. Add it there when the
 * backend issues device partner accounts.
 */
export const DEVICE_PARTNER_ROLES: string[] = ["DEVICE_PARTNER"];

/**
 * Every sidebar entry, in order. There is no top-bar title: every page renders the design
 * app's in-page heading (`h1` + description) itself.
 */
export const SIDEBAR_ENTRIES: SidebarNavItem[] = [
  {
    label: "Get Started", href: "/get-started", icon: Rocket, hasPermission: DEVICE_PARTNER_ROLES, onboardingOnly: true,
  },
  {
    label: "Dashboard", href: "/", icon: LayoutDashboard, hasPermission: DEVICE_PARTNER_ROLES,
  },
  {
    label: "Devices", href: "/inventory", icon: Cpu, hasPermission: DEVICE_PARTNER_ROLES,
  },
  {
    label: "Installation", href: "/installations", icon: Wrench, hasPermission: DEVICE_PARTNER_ROLES,
  },
  {
    label: "Support", href: "/support", icon: LifeBuoy, hasPermission: DEVICE_PARTNER_ROLES,
  },
  {
    label: "Settings", href: "/settings", icon: Settings, hasPermission: DEVICE_PARTNER_ROLES,
  },
];

/** The entries this role may see, in `SIDEBAR_ENTRIES` order. */
export function getEntriesForRole(role: string, onboardingOpen: boolean): SidebarNavItem[] {
  return SIDEBAR_ENTRIES.filter(entry => entry.hasPermission.includes(role) && (onboardingOpen || !entry.onboardingOnly));
}
