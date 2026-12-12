import { useFeatures } from "@truckmoov/reusables/hooks/useFeatures";
import {
  Navigate, NavLink, Outlet, useLocation,
} from "react-router";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { useAuthStore } from "@/features/auth/stores/authStore";
import {
  canSeeTab, SETTINGS_TABS,
} from "@/features/settings/utils/settingsNav";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { tabFeatureKeys } from "@/shared/lib/featureRoutes";

/**
 * The settings shell, mounted as a pathful layout route at `/settings` (see
 * `shared/lib/route.tsx`), so the tab bar stays put while each tab's chunk
 * loads into the `Outlet`. Tab pages render only their own content.
 *
 * Links, not Radix `Tabs`: every tab is its own route, so the bar is navigation
 * — real anchors, back/forward, middle-click, and no `aria-controls` pointing
 * at panels that no longer exist. The classes are `TabsTrigger`'s, with
 * `data-[state=active]` swapped for `NavLink`'s `isActive`, so the bar looks
 * exactly as it did when these were tabs.
 */
export function SettingsLayout() {
  const role = useAuthStore(s => s.user?.role);
  const ownerOperatorAccount = useIsOwnerOperatorAccount();
  const { pathname } = useLocation();
  const { isEnabled } = useFeatures();
  const canSee = (tab: (typeof SETTINGS_TABS)[number]) => canSeeTab(
    tab,
    role,
    ownerOperatorAccount,
  ) && tabFeatureKeys(tab.to).every(isEnabled)
  && (!ownerOperatorAccount || !tab.ownerOperatorFeature || isEnabled(tab.ownerOperatorFeature));
  const visibleTabs = SETTINGS_TABS.filter(canSee).map(tab => (ownerOperatorAccount && tab.ownerOperator
    ? {
        ...tab, ...tab.ownerOperator,
      }
    : tab));
  const barTabs = visibleTabs.filter(tab => !tab.hidden);
  // Hidden tabs (Subscription, KYC, …) still get a heading — their label.
  const activeTab = visibleTabs.find(tab => tab.to === pathname)
    ?? visibleTabs.find(tab => tab.to !== "/settings" && pathname.startsWith(`${tab.to}/`));

  // Organization is enterprise-admin-only, but the sidebar routes several
  // other roles to /settings. Send them (and anyone typing a tab this account
  // can't see, e.g. Users in an owner operator's account) to their first
  // visible tab instead of an empty Outlet. `visibleTabs` is
  // non-empty in practice — sidebar gating keeps roles with no settings at
  // all off /settings — but if it ever is, RequireRole above catches it.
  const currentTab = SETTINGS_TABS.find(tab => tab.to === pathname);
  if (currentTab && !canSee(currentTab) && visibleTabs.length > 0) {
    return (
      <Navigate
        to={visibleTabs[0].to}
        replace
      />
    );
  }

  return (
    <div className="space-y-6">
      {barTabs.length > 1 && (
        <nav
          aria-label="Settings sections"
          className="items-center justify-center rounded-xl text-muted-foreground bg-muted/50 flex flex-wrap gap-1 h-auto p-1"
        >
          {barTabs.map(tab => (
            <NavLink
              key={tab.to}
              to={tab.to}
              // Every settings route is a leaf, so nothing wants prefix matching:
              // without `end`, /settings and /settings/subscription would both
              // stay lit on their children.
              end
              className={({ isActive }) => cn(
                "justify-center whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium ring-offset-background transition-all duration-150 hover:text-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 flex items-center gap-2",
                isActive && "bg-background text-foreground shadow-sm border-b-2 border-primary",
              )}
            >
              <tab.icon className="h-4 w-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </NavLink>
          ))}
        </nav>
      )}

      {/* The design app: tab bar, then the active tab's page heading, then its `mt-3` panel. */}
      <PageHeader
        title={activeTab?.label ?? "Settings"}
        description={activeTab?.description}
      />
      <div className="mt-3 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 space-y-6">
        <Outlet />
      </div>
    </div>
  );
}
