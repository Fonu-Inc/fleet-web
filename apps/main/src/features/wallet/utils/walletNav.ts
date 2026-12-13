import type { UserRole } from "@truckmoov/api/auth";

export type WalletTab = {
  /** Absolute path, matching the child route in `shared/lib/route.tsx`. */
  to: string;
  label: string;
  /** Roles that may see this tab. Empty means every role reaching /wallet. */
  hasPermissions: UserRole[];
  description: string;
};

/** The wallet tab bar, in order. One entry per child route of `/wallet`. */
export const WALLET_TABS: WalletTab[] = [
  {
    to: "/wallet", label: "Overview", hasPermissions: [], description: "Your balance, top-ups and what the wallet pays for.",
  },
  {
    to: "/wallet/transactions", label: "Transactions", hasPermissions: [], description: "Every top-up and charge on your wallet.",
  },
  // Admins and owner operators see the licence under Billing; Finance has no Billing page.
  {
    to: "/wallet/licence", label: "Licence", hasPermissions: ["FINANCE_VIEWER"], description: "Your plan and its invoices.",
  },
];

export function canSeeWalletTab(tab: WalletTab, role?: UserRole): boolean {
  return tab.hasPermissions.length === 0 || (!!role && tab.hasPermissions.includes(role));
}
