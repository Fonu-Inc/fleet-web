import type { UserRole } from "@truckmoov/api/auth";
import type { ElementType } from "react";
import {
  Activity, DollarSign, Fuel, Shield, Truck,
} from "lucide-react";

export type AnalyticsTab = {
  /** Absolute path, matching the child route in `shared/lib/route.tsx`. */
  to: string;
  /** Tab text. Hidden below `sm`, where only the icon shows. */
  label: string;
  icon: ElementType;
  /** Roles that may see this tab. Empty means every role reaching /analytics. */
  hasPermissions: UserRole[];
  /** Hidden from everyone in an owner operator's account, staff roles included. */
  hiddenInOwnerOperatorAccounts?: boolean;
};

const FLEET_OPERATORS: UserRole[] = [
  "ENTERPRISE_ADMIN",
  "OWNER_OPERATOR",
  "OPERATIONS_MANAGER",
];
const FINANCE_READERS: UserRole[] = [
  "ENTERPRISE_ADMIN",
  "OWNER_OPERATOR",
  "FINANCE_VIEWER",
];

/**
 * The analytics tab bar, in order. One entry per child route of `/analytics` —
 * add a route here and in `shared/lib/route.tsx`, same as `settingsNav.ts`.
 *
 * `hasPermissions` mirrors the roles the report endpoints accept, so a role
 * never sees a tab that would answer 403. Empty means every role that can
 * already reach `/analytics`.
 */
export const ANALYTICS_TABS: AnalyticsTab[] = [
  {
    // Fleet Utilization is the first and default tab (change log #14).
    to: "/analytics", label: "Fleet Utilization", icon: Truck, hasPermissions: FLEET_OPERATORS,
  },
  {
    to: "/analytics/compliance-audit", label: "Compliance Audit", icon: Shield, hasPermissions: FLEET_OPERATORS,
  },
  {
    // Owner-operator accounts see only Fleet Utilization and Compliance Audit, as in the design app.
    to: "/analytics/financials", label: "Financials", icon: DollarSign, hasPermissions: FINANCE_READERS, hiddenInOwnerOperatorAccounts: true,
  },
  {
    to: "/analytics/operations", label: "Operations & Safety", icon: Activity, hasPermissions: FLEET_OPERATORS, hiddenInOwnerOperatorAccounts: true,
  },
  {
    // The design app has no Fuel Consumption tab; kept for FINANCE_VIEWER only,
    // who would otherwise be left with a single analytics tab.
    to: "/analytics/fuel-consumption", label: "Fuel Consumption", icon: Fuel, hasPermissions: ["FINANCE_VIEWER"], hiddenInOwnerOperatorAccounts: true,
  },
];

export function canSeeTab(tab: AnalyticsTab, role?: UserRole, ownerOperatorAccount = false): boolean {
  if (ownerOperatorAccount && tab.hiddenInOwnerOperatorAccounts)
    return false;
  return tab.hasPermissions.length === 0 || (!!role && tab.hasPermissions.includes(role));
}
