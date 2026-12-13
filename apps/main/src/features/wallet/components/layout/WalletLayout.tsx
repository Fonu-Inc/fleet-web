import {
  NavLink, Outlet, useLocation,
} from "react-router";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { TopUpWalletButton } from "@/features/wallet/components/ui/TopUpWalletButton";
import {
  canSeeWalletTab, WALLET_TABS,
} from "@/features/wallet/utils/walletNav";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/shared/components/layout/PageHeader";

/**
 * The wallet shell at `/wallet`: heading with the Top Up action first, so
 * funding the wallet never needs a scroll, then the tab bar, then the tab.
 */
export function WalletLayout() {
  const role = useAuthStore(s => s.user?.role);
  const { pathname } = useLocation();
  const tabs = WALLET_TABS.filter(tab => canSeeWalletTab(
    tab,
    role,
  ));
  const active = tabs.find(tab => tab.to === pathname) ?? tabs[0];

  return (
    <div>
      <PageHeader
        title="Wallet"
        description={active?.description}
        actions={<TopUpWalletButton />}
      />
      <nav
        aria-label="Wallet sections"
        className="mb-6 flex w-fit max-w-full flex-wrap items-center rounded-xl bg-muted/50 p-1 text-muted-foreground"
      >
        {tabs.map(tab => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end
            className={({ isActive }) => cn(
              "inline-flex items-center justify-center whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all duration-150 hover:text-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              isActive && "bg-background text-foreground shadow-sm",
            )}
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
