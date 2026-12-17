import type { UserRole } from "@truckmoov/api/auth";
import type React from "react";
import { RequireRole } from "@truckmoov/reusables/components/auth/RequireRole";
import NotAuthorized from "@truckmoov/reusables/components/pages/NotAuthorized";
import NotFound from "@truckmoov/reusables/components/pages/NotFound";
import RouteError from "@truckmoov/reusables/components/pages/RouteError";
import {
  createBrowserRouter, redirect,
} from "react-router";
import App from "@/App";
import { AnalyticsLayout } from "@/features/analytics/components/layout/AnalyticsLayout";
import { AuthLayout } from "@/features/auth/components/layout/AuthLayout";
import AuthPage from "@/features/auth/components/pages/AuthPage";
import CompleteProfilePage from "@/features/auth/components/pages/CompleteProfilePage";
import ForgotPasswordPage from "@/features/auth/components/pages/ForgotPasswordPage";
import InvitePage from "@/features/auth/components/pages/InvitePage";
import ResetPasswordPage from "@/features/auth/components/pages/ResetPasswordPage";
import VerifyEmailPage from "@/features/auth/components/pages/VerifyEmailPage";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { BillingLayout } from "@/features/billing/components/layout/BillingLayout";
import { DashboardLayout } from "@/features/dashboard/components/layout/DashboardLayout";
import { getRolesForHref } from "@/features/dashboard/utils/sidebarNav";
import { DataBundlesLayout } from "@/features/data-bundle/components/layout/DataBundlesLayout";
import { DevicesLayout } from "@/features/device/components/layout/DevicesLayout";
import { DriversLayout } from "@/features/drivers/components/layout/DriversLayout";
import { FleetLayout } from "@/features/fleet/components/layout/FleetLayout";
import { FLEET_TABS } from "@/features/fleet/utils/fleetNav";
import {
  GET_STARTED_PATH, GET_STARTED_ROLES,
} from "@/features/get-started/utils/installationProgress";
import { IntegrationsLayout } from "@/features/integration/components/layout/IntegrationsLayout";
// import { PayoutsInvoicingLayout } from "@/features/payouts-invoicing/components/layout/PayoutsInvoicingLayout";
import { ReportsLayout } from "@/features/reports/components/layout/ReportsLayout";
import { SettingsLayout } from "@/features/settings/components/layout/SettingsLayout";
import { SETTINGS_TABS } from "@/features/settings/utils/settingsNav";
// import { SustainabilityLayout } from "@/features/sustainability/components/layout/SustainabilityLayout";

const useRole = () => useAuthStore(s => s.user?.role);

/**
 * Wrap a lazy Component with a role check. URL-typing a page the current role
 * can't see lands on /not-authorized before the chunk mounts. Two variants:
 *
 *  - `guarded(href, importer)` — role list comes from the sidebar entry; a
 *    typo means the boot-time throw fires instead of the guard leaking.
 *  - `guardedBy(allow, importer)` — for routes that aren't in the sidebar
 *    (details, aliases already redirect elsewhere) or where a settings tab
 *    supplies the list.
 *
 * These return the object react-router's `lazy` expects, so the route table
 * still reads leaf-per-line: `{ path, lazy: guarded("/fleet", () => import(…)) }`.
 */
type LazyImporter = () => Promise<{ default: React.ComponentType<unknown> }>;
type NamedLazyImporter<K extends string> = () => Promise<Record<K, React.ComponentType<unknown>>>;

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

function guarded(href: string, importer: LazyImporter) {
  const allow = getRolesForHref(href);
  if (!allow)
    throw new Error(`route.tsx: no sidebar entry for ${href}`);
  return async () => ({
    Component: withGuard(
      allow,
      (await importer()).default,
    ),
  });
}

function guardedBy(allow: UserRole[], importer: LazyImporter) {
  return async () => ({
    Component: withGuard(
      allow,
      (await importer()).default,
    ),
  });
}

function guardedByNamed<K extends string>(allow: UserRole[], importer: NamedLazyImporter<K>, key: K) {
  return async () => ({
    Component: withGuard(
      allow,
      (await importer())[key],
    ),
  });
}

/**
 * Role list for a `/settings/*` child — reads straight from SETTINGS_TABS
 * so the tab bar and the URL guard cannot disagree. Returns `undefined` when
 * the tab is visible to every role, so the caller skips the wrapper.
 */
function settingsTabRoles(to: string): UserRole[] | undefined {
  const tab = SETTINGS_TABS.find(t => t.to === to);
  if (!tab)
    throw new Error(`route.tsx: no SETTINGS_TABS entry for ${to}`);
  return tab.hasPermissions.length === 0 ? undefined : tab.hasPermissions;
}

/**
 * Role list for a `/fleet/*` tab — the sidebar's /fleet roles minus the tab's
 * `hiddenFor`, narrowed to its `onlyFor` when set, in FLEET_TABS, so the tab bar
 * and the URL guard cannot disagree.
 */
function fleetTabRoles(to: string): UserRole[] {
  const tab = FLEET_TABS.find(t => t.to === to);
  if (!tab)
    throw new Error(`route.tsx: no FLEET_TABS entry for ${to}`);
  return (getRolesForHref("/fleet") ?? []).filter(r => !tab.hiddenFor?.includes(r) && (!tab.onlyFor || tab.onlyFor.includes(r)));
}

/** Old links to a fleet tab the role lacks (Fleets for owner-operators, Fuel for customers) open Vehicles. */
function toVehiclesIfHidden(to: string) {
  return () => {
    const role = useAuthStore.getState().user?.role;
    return role && !fleetTabRoles(to).includes(role) ? redirect("/fleet") : null;
  };
}

/**
 * SettingsLayout, wrapped in the sidebar's /settings role list so URL-typing
 * `/settings/*` from a role that isn't in that list (DISPATCHER, FINANCE_VIEWER)
 * lands on /not-authorized before any child tab loads. Built once at import so
 * the wrapper identity is stable across renders.
 */
const GuardedSettingsLayout = withGuard(
  getRolesForHref("/settings") ?? [],
  SettingsLayout,
);

/**
 * PayoutsInvoicingLayout wrapped in the sidebar's `/waybill-invoices` role
 * list. Same pattern as GuardedSettingsLayout: the pathful layout owns the tab
 * bar, child routes render the Waybills / Invoices / Pricing / Settings panels
 * into its Outlet.
 */
// const GuardedPayoutsInvoicingLayout = withGuard(
//   getRolesForHref("/waybill-invoices") ?? [],
//   PayoutsInvoicingLayout,
// );

/**
 * SustainabilityLayout wrapped in the sidebar's `/sustainability` role list.
 * Same pattern as GuardedPayoutsInvoicingLayout — the pathful layout owns the
 * page header, KPI strip and tab bar; children render into its Outlet.
 */
// const GuardedSustainabilityLayout = withGuard(
//   getRolesForHref("/sustainability") ?? [],
//   SustainabilityLayout,
// );

/**
 * FleetLayout wrapped in the sidebar's `/fleet` role list. Same reason as
 * GuardedSettingsLayout: sub-routes (`/fleet/schedules`, `/fleet/financials/*`,
 * …) inherit the layout guard, so they don't each need to look up a permissions
 * list, and typing a sub-URL from a role that can't see /fleet lands on
 * /not-authorized before any child chunk loads.
 */
const GuardedFleetLayout = withGuard(
  getRolesForHref("/fleet") ?? [],
  FleetLayout,
);

/**
 * DriversLayout wrapped in the sidebar's `/drivers` role list. Same pattern as
 * GuardedFleetLayout: the pathful layout owns the tab bar, child routes render
 * the Drivers / Behaviour panels into its Outlet.
 */
const GuardedDriversLayout = withGuard(
  getRolesForHref("/drivers") ?? [],
  DriversLayout,
);

/** DevicesLayout wrapped in the sidebar's `/devices` role list, like GuardedDriversLayout. */
const GuardedDevicesLayout = withGuard(
  getRolesForHref("/devices") ?? [],
  DevicesLayout,
);

/**
 * DataBundlesLayout wrapped in the sidebar's `/data-bundles` role list. Same
 * pattern as GuardedFleetLayout: the pathful layout owns the header, KPIs,
 * shared dialogs and tab bar; child routes render into its Outlet.
 */
const GuardedDataBundlesLayout = withGuard(
  getRolesForHref("/data-bundles") ?? [],
  DataBundlesLayout,
);

/**
 * AnalyticsLayout wrapped in the sidebar's `/analytics` role list. Pathful
 * layout: the tab bar lives here, `/analytics` renders Profit & Loss, and each
 * other tab (`compliance-audit`, `fuel-consumption`, `fleet-utilization`) is
 * its own child route with its own lazy chunk.
 */
const GuardedAnalyticsLayout = withGuard(
  getRolesForHref("/analytics") ?? [],
  AnalyticsLayout,
);

/**
 * ReportsLayout wrapped in the sidebar's `/reports` role list. Same pattern:
 * `/reports` renders the Daily Summary, `weekly` and `vehicle-activity` are
 * child routes (fleetflow parity port of `pages/admin/Reports.tsx`).
 */
const GuardedReportsLayout = withGuard(
  getRolesForHref("/reports") ?? [],
  ReportsLayout,
);

/**
 * IntegrationsLayout wrapped in the sidebar's `/integrations` role list.
 * Pathful layout: outer tab bar (Developer Portal / ERP & WMS) lives here;
 * DeveloperPortalLayout nests inside as a pathless layout so its inner tab
 * bar and shared overview cards mount once for every dev-portal sub-route.
 */
const GuardedIntegrationsLayout = withGuard(
  getRolesForHref("/integrations") ?? [],
  IntegrationsLayout,
);

/**
 * App is a pathless layout route: it owns the provider tower, the AuthGuard
 * and the Outlet. Children therefore keep absolute paths.
 *
 * Which of these need a session is decided by AuthGuard from PUBLIC_ROUTES
 * (features/auth/utils/publicRoutes.ts), not by nesting here.
 *
 * DashboardLayout is a second pathless layout route holding everything that
 * renders the dashboard shell, so the sidebar and top bar mount once instead
 * of per page. Routes outside it — auth, the redirects, the print preview,
 * 404/403 — own their own chrome.
 *
 * `/settings` is the one pathful layout route: SettingsLayout owns the tab bar,
 * each tab is a child route. Tabs are routes, not query params — see the block
 * further down and features/settings/utils/settingsNav.ts.
 *
 * Pages are loaded through react-router's `lazy`, not imported at the top: each
 * becomes its own chunk that arrives when the route is first visited. Eagerly
 * importing all fifty-odd of them put every dashboard, table, chart and map into
 * the initial bundle, so the first paint waited on code for pages nobody had
 * opened. `DashboardLayout` renders the router's pending state while a chunk
 * loads. No `Suspense` boundary is involved — the router owns the wait.
 *
 * `App`, the two layouts, the auth pages and the status screens stay eager:
 * they are small and on the critical path, and a spinner in place of the login
 * form would be worse than the bytes.
 */
export const router = createBrowserRouter([
  {
    Component: App,
    ErrorBoundary: RouteError,
    children: [
      // Auth screens that share the split branding panel. AuthLayout derives
      // the help mode from the pathname, so it wraps them rather than each
      // page rendering the panel itself.
      {
        Component: AuthLayout,
        children: [
          {
            path: "/auth",
            Component: AuthPage,
          },
          {
            path: "/auth/forgot-password",
            Component: ForgotPasswordPage,
          },
        ],
      },

      // These two use their own centred card shell, not the panel.
      {
        path: "/auth/reset-password",
        Component: ResetPasswordPage,
      },
      {
        path: "/auth/invite",
        Component: InvitePage,
      },
      {
        path: "/auth/verify-email",
        Component: VerifyEmailPage,
      },
      {
        path: "/auth/complete-profile",
        Component: CompleteProfilePage,
      },

      {
        path: "/stock-offer/:requestId", lazy: async () => ({ Component: (await import("@/pages/StockOfferPage")).default }),
      },

      // Public account application. Renders its own split branding panel, so it
      // sits outside AuthLayout. Also listed in PUBLIC_ROUTES.
      {
        path: "/apply",
        lazy: async () => ({ Component: (await import("@/features/apply/components/pages/ApplyForAccount")).default }),
      },

      // Customer-facing live tracking link — no auth, no app chrome (OPEN_ROUTE_PREFIXES).
      // The assigned driver's trip link — no auth, no app chrome (OPEN_ROUTE_PREFIXES).
      {
        path: "/trip/:token",
        lazy: async () => ({ Component: (await import("@/features/jobs/components/pages/DriverTripPage")).default }),
      },
      {
        path: "/track/:token",
        lazy: async () => ({ Component: (await import("@/features/tracking/components/pages/PublicTrackPage")).default }),
      },

      {
        path: "/not-authorized",
        Component: NotAuthorized,
      },

      // Hidden until the feature is enabled.
      // {
      //   path: "/onboarding",
      //   lazy: async () => ({ Component: (await import("@/pages/onboarding/SubscriptionOnboarding")).default }),
      // },
      // {
      //   path: "/onboarding/kyc",
      //   lazy: async () => ({ Component: (await import("@/pages/onboarding/KycOnboarding")).default }),
      // },
      // {
      //   path: "/onboarding/activate",
      //   lazy: async () => ({ Component: (await import("@/pages/onboarding/ActivationOnboarding")).default }),
      // },
      // {
      //   path: "/onboarding/quick-access",
      //   lazy: async () => ({ Component: (await import("@/pages/onboarding/WelcomeDashboard")).default }),
      // },

      // Hidden until the feature is enabled.
      // {
      //   path: "/debug/map",
      //   lazy: async () => ({ Component: (await import("@/pages/debug/DebugMap")).default }),
      // },

      // Aliases for pages that are now a tab on another page. A loader
      // redirect resolves before render, unlike the <Navigate> these replaced.
      // Hidden until the feature is enabled.
      // {
      //   path: "/ivr-dashboard",
      //   loader: () => redirect("/messages/ivr-dashboard"),
      // },
      {
        path: "/fuel",
        loader: () => redirect("/fleet/fuel"),
      },
      {
        path: "/compliance",
        loader: () => redirect("/fleet/compliance"),
      },
      {
        path: "/subscription-invoices",
        loader: () => redirect("/subscription/invoices"),
      },
      {
        path: "/settings/subscription",
        loader: () => redirect("/subscription"),
      },
      {
        path: "/settings/subscription/invoices",
        loader: () => redirect("/subscription/invoices"),
      },

      // Everything inside the dashboard shell. Pages render their own content
      // only; the sidebar, top bar and page title come from DashboardLayout.
      //
      // Routes whose href appears in the sidebar are guarded via `guarded()` —
      // the role list is read from `getRolesForHref`, so typing a hidden URL
      // returns /not-authorized instead of rendering. Routes that aren't in
      // the sidebar (onboarding, detail pages, the supervisor tree, help and
      // architecture docs) stay open to any logged-in role, matching today.
      {
        Component: DashboardLayout,
        children: [
          // Onboarding — no sidebar entry, no guard.
          {
            path: GET_STARTED_PATH,
            lazy: guardedBy(
              GET_STARTED_ROLES,
              () => import("@/features/get-started/components/pages/GetStartedPage"),
            ),
          },

          // Role dashboards (each home has a single-role sidebar entry).
          // `/` is the shared overview for ENTERPRISE_ADMIN and OWNER_OPERATOR;
          // the sidebar entry pins the role list, guarded() reads it.
          {
            index: true,
            lazy: guarded(
              "/",
              () => import("@/features/get-started/components/pages/HomeGate"),
            ),
          },
          {
            path: "/aggregator",
            lazy: guarded(
              "/aggregator",
              () => import("@/features/dashboard/components/pages/AggregatorDashboard"),
            ),
          },

          // Tenant Admin / Fleet Provider
          {
            path: "/overview",
            lazy: guarded(
              "/overview",
              () => import("@/features/dashboard/components/pages/TenantAdminDashboard"),
            ),
          },
          // Fleet is a pathful layout route, mirroring /settings: FleetLayout
          // owns the tab bar, each tab is a child route. Financials nests one
          // more pathful layout — FleetFinancialsLayout owns the KPI cards,
          // inner tab bar, config dialog and statement builder; each financials
          // sub-route is one of its children (Overview / Vehicle P&L / Cost
          // Breakdown / Underperforming). See features/fleet/utils/fleetNav.ts
          // and features/fleet/utils/fleetFinancialsNav.ts.
          // Print preview, opened in a new tab by the statement builder. Inside the shell
          // so the setup and feature gates cover it; the shell hides itself when printing.
          {
            path: "/fleet/pl-statement",
            lazy: async () => ({ Component: (await import("@/pages/admin/VehiclePLStatementPreview")).default }),
          },
          {
            path: "/fleet",
            Component: GuardedFleetLayout,
            children: [
              {
                index: true,
                // Roles without the Vehicles tab (FINANCE_VIEWER) land on their default fleet tab instead of a 403.
                loader: () => {
                  const role = useAuthStore.getState().user?.role;
                  return role && !fleetTabRoles("/fleet").includes(role) ? redirect("/fleet/analytics") : null;
                },
                lazy: guardedBy(
                  fleetTabRoles("/fleet"),
                  () => import("@/features/fleet/components/pages/VehiclesPage"),
                ),
              },
              {
                path: "fleets",
                loader: toVehiclesIfHidden("/fleet/fleets"),
                lazy: guardedBy(
                  fleetTabRoles("/fleet/fleets"),
                  () => import("@/features/fleet/components/pages/FleetsPage"),
                ),
              },
              {
                path: "violations",
                lazy: guardedBy(
                  fleetTabRoles("/fleet/violations"),
                  () => import("@/features/fleet/components/pages/VehicleViolationsPage"),
                ),
              },
              {
                path: "insights",
                lazy: guardedBy(
                  fleetTabRoles("/fleet/insights"),
                  () => import("@/features/fleet/components/pages/VehicleInsightsPage"),
                ),
              },
              {
                path: "schedules",
                // The design's 2nd tab is Trips. Maintenance profiles are a section of /fleet/maintenance.
                lazy: guardedByNamed(
                  fleetTabRoles("/fleet/schedules"),
                  () => import("@/features/fleet/components/ui/TripsTab"),
                  "TripsTab",
                ),
              },
              {
                path: "maintenance",
                lazy: async () => ({ Component: (await import("@/features/fleet/components/ui/MaintenanceTab")).MaintenanceTab }),
              },
              {
                path: "fuel",
                loader: toVehiclesIfHidden("/fleet/fuel"),
                lazy: async () => ({ Component: (await import("@/features/fleet/components/ui/FuelTab")).FuelTab }),
              },
              {
                path: "compliance",
                lazy: guardedByNamed(
                  fleetTabRoles("/fleet/compliance"),
                  () => import("@/features/fleet/components/ui/ComplianceTab"),
                  "ComplianceTab",
                ),
              },
              {
                path: "analytics",
                lazy: guardedByNamed(
                  fleetTabRoles("/fleet/analytics"),
                  () => import("@/features/fleet/components/ui/FleetAnalyticsTab"),
                  "FleetAnalyticsTab",
                ),
              },
              {
                path: "financials",
                loader: toVehiclesIfHidden("/fleet/financials"),
                lazy: guardedByNamed(
                  fleetTabRoles("/fleet/financials"),
                  () => import("@/features/fleet/components/layout/FleetFinancialsLayout"),
                  "FleetFinancialsLayout",
                ),
                children: [
                  {
                    index: true,
                    lazy: async () => ({ Component: (await import("@/features/fleet/components/pages/FinancialsOverviewPage")).default }),
                  },
                  {
                    path: "vehicle-pl",
                    lazy: async () => ({ Component: (await import("@/features/fleet/components/pages/FinancialsVehiclePLPage")).default }),
                  },
                  {
                    path: "cost-breakdown",
                    lazy: async () => ({ Component: (await import("@/features/fleet/components/pages/FinancialsCostBreakdownPage")).default }),
                  },
                  {
                    path: "underperforming",
                    lazy: async () => ({ Component: (await import("@/features/fleet/components/pages/FinancialsUnderperformingPage")).default }),
                  },
                ],
              },
            ],
          },
          // /drivers is a pathful layout route: DriversLayout owns the tab
          // bar, each tab is a child route. See design.md § "Tabs are routes,
          // not query params".
          {
            path: "/drivers",
            Component: GuardedDriversLayout,
            children: [
              {
                index: true,
                lazy: async () => ({ Component: (await import("@/features/drivers/components/pages/DriversPage")).default }),
              },
              {
                path: "violations",
                lazy: async () => ({ Component: (await import("@/features/drivers/components/pages/DriverViolationsPage")).default }),
              },
              {
                // The design app dropped its Behavior and Fatigue tabs; old links land on Drivers.
                path: "behaviour", loader: () => redirect("/drivers"),
              },
              {
                path: "insights",
                lazy: async () => ({ Component: (await import("@/features/drivers/components/pages/DriverInsightsPage")).default }),
              },
              {
                path: "fatigue", loader: () => redirect("/drivers"),
              },
              {
                path: "groups",
                lazy: async () => ({ Component: (await import("@/features/drivers/components/pages/DriverGroupsPage")).default }),
              },
              {
                path: "compliance",
                lazy: async () => ({ Component: (await import("@/features/drivers/components/pages/DriverCompliancePage")).default }),
              },
            ],
          },
          // /devices is a pathful layout route: DevicesLayout owns the tab
          // bar, each tab is a child route.
          {
            path: "/devices",
            Component: GuardedDevicesLayout,
            children: [
              {
                index: true,
                lazy: async () => ({ Component: (await import("@/features/device/components/pages/DeviceManagementPage")).default }),
              },
              {
                path: "requests",
                lazy: async () => ({ Component: (await import("@/features/device/components/pages/DeviceRequestsPage")).default }),
              },
            ],
          },
          {
            // Device Insights is now a tab on Driver Insights; links in sent emails and pushes land there.
            path: "/device-insights",
            lazy: async () => ({ Component: (await import("@/features/drivers/components/pages/DeviceInsightsRedirect")).default }),
          },
          {
            path: "/driver-insights",
            lazy: guarded(
              "/driver-insights",
              () => import("@/features/drivers/components/pages/MyDriverInsightsPage"),
            ),
          },
          {
            path: "/sims",
            lazy: guarded(
              "/sims",
              () => import("@/features/sims/components/pages/SIMManagementPage"),
            ),
          },
          // /data-bundles is a pathful layout route: DataBundlesLayout owns the header,
          // KPI cards, alerts, tab bar and shared dialogs; each tab is a child route.
          // See design.md § "Tabs are routes, not query params".
          {
            path: "/data-bundles",
            Component: GuardedDataBundlesLayout,
            children: [
              {
                index: true,
                lazy: async () => ({ Component: (await import("@/features/data-bundle/components/pages/MyBundlesPage")).default }),
              },
              {
                path: "topups",
                lazy: async () => ({ Component: (await import("@/features/data-bundle/components/pages/TransactionHistoryPage")).default }),
              },
              {
                path: "analytics",
                lazy: async () => ({ Component: (await import("@/features/data-bundle/components/pages/AnalyticsPage")).default }),
              },
              {
                path: "rates",
                lazy: async () => ({ Component: (await import("@/features/data-bundle/components/pages/CurrentRatesPage")).default }),
              },
            ],
          },
          {
            path: "/analytics",
            Component: GuardedAnalyticsLayout,
            children: [
              {
                index: true,
                lazy: async () => ({ Component: (await import("@/features/analytics/components/pages/FleetUtilizationPage")).default }),
              },
              {
                path: "financials",
                lazy: async () => ({ Component: (await import("@/features/analytics/components/pages/ProfitLossPage")).default }),
              },
              {
                path: "compliance-audit",
                lazy: async () => ({ Component: (await import("@/features/analytics/components/pages/ComplianceAuditPage")).default }),
              },
              {
                path: "fuel-consumption",
                lazy: async () => ({ Component: (await import("@/features/analytics/components/pages/FuelConsumptionPage")).default }),
              },
              {
                // Older links to the Fleet Utilization tab; it is the index now.
                path: "fleet-utilization",
                loader: () => redirect("/analytics"),
              },
              {
                path: "operations",
                lazy: async () => ({ Component: (await import("@/features/analytics/components/pages/OperationsSafetyPage")).default }),
              },
            ],
          },
          {
            path: "/subscription",
            Component: BillingLayout,
            children: [
              {
                index: true, lazy: async () => ({ Component: (await import("@/features/billing/components/ui/BillingOverviewTab")).BillingOverviewTab }),
              },
              {
                path: "quotations", lazy: async () => ({ Component: (await import("@/features/billing/components/ui/BillingQuotationsTab")).BillingQuotationsTab }),
              },
              {
                path: "invoices", lazy: async () => ({ Component: (await import("@/features/billing/components/ui/BillingInvoicesTab")).BillingInvoicesTab }),
              },
              {
                path: "payments", lazy: async () => ({ Component: (await import("@/features/billing/components/ui/BillingPaymentsTab")).BillingPaymentsTab }),
              },
            ],
          },
          {
            path: "/jobs",
            lazy: guarded(
              "/jobs",
              () => import("@/features/jobs/components/pages/JobsPage"),
            ),
          },
          {
            path: "/map",
            lazy: guarded(
              "/map",
              () => import("@/features/map/components/pages/LiveMap"),
            ),
          },
          // Messages is a pathful layout route: CommunicationsLayout owns the
          // Bare WhatsApp Setup page — the Communications sidebar entry.
          // Flat `/whatsapp`, mirroring apps/admin's Communications group
          // (WhatsApp Setup → /whatsapp, Messaging Center → /inbox): it renders
          // the panel alone, without the /messages tab bar.
          {
            path: "/whatsapp",
            lazy: guardedByNamed(
              getRolesForHref("/whatsapp") ?? [],
              () => import("@/features/communications/components/ui/WhatsAppBusinessSetup"),
              "WhatsAppBusinessSetup",
            ),
          },
          // Messages is a pathful layout route: CommunicationsLayout owns the
          // outer tab bar, each tab is a child route (see design.md "Tabs are
          // routes, not query params"). Email nests one more layout for its
          // Inbox / Provider Settings sub-tabs. Outer guard covers the subtree.
          // Hidden until the feature is enabled.
          // {
          //   path: "/messages",
          //   lazy: guardedBy(
          //     getRolesForHref("/whatsapp") ?? [],
          //     () => import("@/features/communications/components/layout/CommunicationsLayout"),
          //   ),
          //   children: [
          //     {
          //       index: true,
          //       lazy: async () => ({ Component: (await import("@/features/communications/components/pages/CampaignsPage")).CampaignsPage }),
          //     },
          //     {
          //       path: "whatsapp",
          //       lazy: async () => ({ Component: (await import("@/features/communications/components/ui/WhatsAppBusinessSetup")).WhatsAppBusinessSetup }),
          //     },
          //     {
          //       path: "email",
          //       lazy: async () => ({ Component: (await import("@/features/communications/components/layout/EmailLayout")).EmailLayout }),
          //       children: [
          //         {
          //           index: true,
          //           lazy: async () => ({ Component: (await import("@/features/communications/components/ui/EmailInbox")).EmailInbox }),
          //         },
          //         {
          //           path: "settings",
          //           lazy: async () => ({ Component: (await import("@/features/communications/components/ui/EmailProviderSettings")).EmailProviderSettings }),
          //         },
          //       ],
          //     },
          //     {
          //       path: "templates",
          //       lazy: async () => ({ Component: (await import("@/features/communications/components/ui/SMSTemplatesManager")).SMSTemplatesManager }),
          //     },
          //     {
          //       path: "voice",
          //       lazy: async () => ({ Component: (await import("@/features/communications/components/ui/VoiceIVRManager")).VoiceIVRManager }),
          //     },
          //     {
          //       path: "recordings",
          //       lazy: async () => ({ Component: (await import("@/features/communications/components/ui/CallRecordingsManager")).CallRecordingsManager }),
          //     },
          //     {
          //       path: "ivr-dashboard",
          //       lazy: async () => ({ Component: (await import("@/features/communications/components/ui/IVRDashboardTab")).IVRDashboardTab }),
          //     },
          //   ],
          // },
          {
            path: "/inbox",
            lazy: guarded(
              "/inbox",
              () => import("@/pages/admin/OmnichannelInbox"),
            ),
          },
          {
            path: "/installation",
            lazy: guarded(
              "/installation",
              () => import("@/features/installation/components/layout/InstallationLayout"),
            ),
            children: [
              {
                index: true,
                lazy: async () => ({ Component: (await import("@/features/installation/components/pages/ConfigQueuePage")).default }),
              },
              {
                path: "installer-guide",
                lazy: async () => ({ Component: (await import("@/features/installation/components/pages/InstallerGuidePage")).default }),
              },
              {
                path: "verification",
                lazy: async () => ({ Component: (await import("@/features/installation/components/pages/VerificationPage")).default }),
              },
              {
                path: "troubleshooting",
                lazy: async () => ({ Component: (await import("@/features/installation/components/pages/TroubleshootingPage")).default }),
              },
            ],
          },
          // Integrations is a pathful layout route: IntegrationsLayout owns the
          // outer tab bar (Developer Portal / ERP & WMS); DeveloperPortalLayout
          // is a pathless nested layout that owns the inner tab bar and the
          // overview cards, so every dev-portal sub-route (api keys, webhooks,
          // usage, docs, audit) keeps them mounted. `/integrations/docs` nests
          // one more sub-tab layout for the API Reference sections. See
          // features/integration/utils/integrationsNav.ts.
          {
            path: "/integrations",
            Component: GuardedIntegrationsLayout,
            children: [
              {
                lazy: async () => ({ Component: (await import("@/features/integration/components/layout/DeveloperPortalLayout")).DeveloperPortalLayout }),
                children: [
                  {
                    index: true,
                    lazy: async () => ({ Component: (await import("@/components/integrations/ApiKeyManagement")).ApiKeyManagement }),
                  },
                  {
                    path: "webhooks",
                    lazy: async () => ({ Component: (await import("@/components/integrations/WebhookManagementPanel")).WebhookManagementPanel }),
                  },
                  {
                    path: "usage",
                    lazy: async () => ({ Component: (await import("@/components/integrations/ApiUsageAnalytics")).ApiUsageAnalytics }),
                  },
                  {
                    path: "docs",
                    lazy: async () => ({ Component: (await import("@/features/integration/components/layout/ApiDocsLayout")).ApiDocsLayout }),
                    children: [
                      {
                        index: true,
                        lazy: async () => ({ Component: (await import("@/features/integration/components/pages/EndpointsPage")).default }),
                      },
                      {
                        path: "authentication",
                        lazy: async () => ({ Component: (await import("@/features/integration/components/pages/AuthenticationPage")).default }),
                      },
                      {
                        path: "errors",
                        lazy: async () => ({ Component: (await import("@/features/integration/components/pages/ErrorsPage")).default }),
                      },
                      {
                        path: "webhooks-guide",
                        lazy: async () => ({ Component: (await import("@/features/integration/components/pages/WebhookGuidePage")).default }),
                      },
                    ],
                  },
                  {
                    path: "audit",
                    lazy: async () => ({ Component: (await import("@/features/integration/components/pages/AuditPage")).default }),
                  },
                ],
              },
              // Hidden until the feature is enabled.
              // {
              //   path: "erp-wms",
              //   lazy: async () => ({ Component: (await import("@/features/integration/components/pages/ErpWmsPage")).default }),
              // },
            ],
          },
          {
            path: "/reports",
            Component: GuardedReportsLayout,
            children: [
              {
                index: true, lazy: async () => ({ Component: (await import("@/features/reports/components/pages/DailySummaryPage")).default }),
              },
              {
                path: "weekly", lazy: async () => ({ Component: (await import("@/features/reports/components/pages/WeeklySummaryPage")).default }),
              },
              // Hidden until the feature is enabled.
              // {
              //   path: "vehicle-activity", lazy: async () => ({ Component: (await import("@/features/reports/components/pages/VehicleActivityPage")).default }),
              // },
            ],
          },
          // Payouts & Invoicing is a pathful layout route, mirroring /settings:
          // PayoutsInvoicingLayout owns the tab bar, each tab is a child route.
          // Tab list lives in features/payouts-invoicing/utils/payoutsInvoicingNav.ts.
          //
          // All four tabs inherit the section-level guard (empty `hasPermissions`),
          // so the child routes have no extra wrapper — GuardedPayoutsInvoicingLayout
          // already keeps non-sidebar roles out.
          // Hidden until the feature is enabled.
          // {
          //   path: "/waybill-invoices",
          //   Component: GuardedPayoutsInvoicingLayout,
          //   children: [
          //     {
          //       index: true,
          //       lazy: async () => ({ Component: (await import("@/features/payouts-invoicing/components/pages/WaybillsPage")).default }),
          //     },
          //     {
          //       path: "invoices",
          //       lazy: async () => ({ Component: (await import("@/features/payouts-invoicing/components/pages/InvoicesPage")).default }),
          //     },
          //     {
          //       path: "pricing",
          //       lazy: async () => ({ Component: (await import("@/features/payouts-invoicing/components/pages/PricingRulesPage")).default }),
          //     },
          //     {
          //       path: "settings",
          //       lazy: async () => ({ Component: (await import("@/features/payouts-invoicing/components/pages/InvoiceSettingsPage")).default }),
          //     },
          //   ],
          // },
          // Sustainability is a pathful layout route, mirroring /waybill-invoices:
          // SustainabilityLayout owns the header, KPI strip and tab bar; each tab
          // is a child route. Tab list lives in
          // features/sustainability/utils/sustainabilityNav.ts.
          // Hidden until the feature is enabled.
          // {
          //   path: "/sustainability",
          //   Component: GuardedSustainabilityLayout,
          //   children: [
          //     {
          //       index: true,
          //       lazy: async () => ({ Component: (await import("@/features/sustainability/components/pages/Co2OverviewPage")).default }),
          //     },
          //     {
          //       path: "eco-scores",
          //       lazy: async () => ({ Component: (await import("@/features/sustainability/components/pages/EcoDrivingPage")).default }),
          //     },
          //     {
          //       path: "ev-fleet",
          //       lazy: async () => ({ Component: (await import("@/features/sustainability/components/pages/EvFleetPage")).default }),
          //     },
          //     {
          //       path: "targets",
          //       lazy: async () => ({ Component: (await import("@/features/sustainability/components/pages/TargetsPage")).default }),
          //     },
          //   ],
          // },
          // Settings is a pathful layout route: SettingsLayout owns the tab bar
          // and the Outlet, one child route per tab. The tab list it renders is
          // features/settings/utils/settingsNav.ts — keep the two in step.
          //
          // Two levels of guarding: the whole subtree is behind the sidebar
          // guard (four tenant admin roles), and each restricted tab wraps its
          // lazy Component with `settingsTabRoles(to)`. A tab with an empty
          // `hasPermissions` skips the wrapper. Subscription nests one more
          // layout — Plan (index) and Invoices — under a sub-tab bar.
          {
            path: "/settings",
            Component: GuardedSettingsLayout,
            children: [
              {
                index: true,
                lazy: guardedBy(
                  settingsTabRoles("/settings") ?? [],
                  () => import("@/features/settings/components/pages/OrganizationSettingsPage"),
                ),
              },
              {
                path: "documents",
                lazy: guardedByNamed(
                  settingsTabRoles("/settings/documents") ?? [],
                  () => import("@/features/settings/components/ui/OrgDocumentsPanel"),
                  "OrgDocumentsPanel",
                ),
              },
              {
                path: "storage",
                lazy: guardedByNamed(
                  settingsTabRoles("/settings/storage") ?? [],
                  () => import("@/features/settings/components/ui/StoragePanel"),
                  "StoragePanel",
                ),
              },
              // Hidden until the feature is enabled.
              // {
              //   path: "invoicing",
              //   lazy: guardedByNamed(
              //     settingsTabRoles("/settings/invoicing") ?? [],
              //     () => import("@/features/settings/components/ui/TenantInvoiceConfigPanel"),
              //     "TenantInvoiceConfigPanel",
              //   ),
              // },
              // {
              //   path: "kyc",
              //   lazy: guardedBy(
              //     settingsTabRoles("/settings/kyc") ?? [],
              //     () => import("@/features/settings/components/pages/KycSettingsPage"),
              //   ),
              // },
              {
                path: "fleet",
                lazy: guardedByNamed(
                  settingsTabRoles("/settings/fleet") ?? [],
                  () => import("@/features/settings/components/ui/MaintenanceConfigPanel"),
                  "MaintenanceConfigPanel",
                ),
              },
              {
                path: "notifications",
                lazy: guardedByNamed(
                  settingsTabRoles("/settings/notifications") ?? [],
                  () => import("@/features/settings/components/ui/NotificationPreferencesPanel"),
                  "NotificationPreferencesPanel",
                ),
              },
              {
                path: "dispatch",
                lazy: guardedByNamed(
                  settingsTabRoles("/settings/dispatch") ?? [],
                  () => import("@/features/settings/components/ui/DispatchPreferencesPanel"),
                  "DispatchPreferencesPanel",
                ),
              },
              // Hidden until the feature is enabled.
              // {
              //   path: "communication",
              //   lazy: guardedByNamed(
              //     settingsTabRoles("/settings/communication") ?? [],
              //     () => import("@/features/settings/components/ui/TenantCommunicationSettings"),
              //     "TenantCommunicationSettings",
              //   ),
              // },
              {
                path: "users",
                lazy: guardedBy(
                  settingsTabRoles("/settings/users") ?? [],
                  () => import("@/features/settings/components/pages/UsersSettingsPage"),
                ),
              },
              {
                path: "branding",
                lazy: guardedByNamed(
                  settingsTabRoles("/settings/branding") ?? [],
                  () => import("@/features/settings/components/ui/TenantBrandingPanel"),
                  "TenantBrandingPanel",
                ),
              },
              // Hidden until the feature is enabled.
              // {
              //   path: "integrations",
              //   lazy: guardedBy(
              //     settingsTabRoles("/settings/integrations") ?? [],
              //     () => import("@/features/settings/components/pages/IntegrationsSettingsPage"),
              //   ),
              // },
              {
                path: "audit-log",
                lazy: guardedByNamed(
                  settingsTabRoles("/settings/audit-log") ?? [],
                  () => import("@/features/settings/components/ui/AuditLogPanel"),
                  "AuditLogPanel",
                ),
              },
              {
                path: "upgrade",
                lazy: guardedByNamed(
                  settingsTabRoles("/settings/upgrade") ?? [],
                  () => import("@/features/settings/components/ui/UpgradeSettingsPanel"),
                  "UpgradeSettingsPanel",
                ),
              },
              {
                // TRU-FE-7 § D — /settings/security is universally accessible (empty
                // `hasPermissions`). No withGuard wrapper: withGuard([]) would deny all.
                path: "security",
                lazy: async () => ({ Component: (await import("@/features/settings/components/pages/SecuritySettingsPage")).default }),
              },
            ],
          },

          // Dispatcher Portal
          // Hidden until the feature is enabled.
          // {
          //   path: "/dispatcher",
          //   lazy: async () => ({ Component: (await import("@/features/dashboard/components/pages/DispatcherDashboard")).default }),
          // },
          {
            path: "/dispatcher/dispatch",
            lazy: async () => ({ Component: (await import("@/pages/dispatcher/DispatcherDispatch")).default }),
          },
          {
            path: "/dispatcher/map",
            lazy: guarded(
              "/map",
              () => import("@/features/map/components/pages/LiveMap"),
            ),
          },
          {
            path: "/dispatcher/drivers",
            lazy: async () => ({ Component: (await import("@/pages/dispatcher/DispatcherDrivers")).default }),
          },
          // Hidden until the feature is enabled.
          // {
          //   path: "/dispatcher/devices",
          //   lazy: async () => ({ Component: (await import("@/pages/dispatcher/DispatcherDevices")).default }),
          // },
          // {
          //   path: "/dispatcher/sims",
          //   lazy: async () => ({ Component: (await import("@/pages/dispatcher/DispatcherSIMs")).default }),
          // },
          // {
          //   path: "/dispatcher/alerts",
          //   lazy: async () => ({ Component: (await import("@/pages/dispatcher/DispatcherAlerts")).default }),
          // },
          // {
          //   path: "/dispatcher/messages",
          //   lazy: async () => ({ Component: (await import("@/pages/dispatcher/DispatcherMessages")).default }),
          // },
          // {
          //   path: "/dispatcher/inbox",
          //   lazy: async () => ({ Component: (await import("@/pages/dispatcher/DispatcherInbox")).default }),
          // },
          // {
          //   path: "/dispatcher/reports",
          //   lazy: async () => ({ Component: (await import("@/pages/dispatcher/DispatcherReports")).default }),
          // },
          // {
          //   path: "/dispatcher/*",
          //   lazy: async () => ({ Component: (await import("@/features/dashboard/components/pages/DispatcherDashboard")).default }),
          // },

          // Help & Support — pathful layout route: HelpLayout owns the tab
          // bar, each tab is a child route ("tabs are routes, not query
          // params", see design.md). HelpLayout guards it by the
          // tenant.support.* permissions, not by role: three staff roles get
          // support only inside an owner-operator organisation.
          {
            path: "/help",
            lazy: async () => ({ Component: (await import("@/features/help/components/layout/HelpLayout")).HelpLayout }),
            children: [
              {
                index: true,
                lazy: async () => ({ Component: (await import("@/features/help/components/pages/TicketsPage")).default }),
              },
              {
                path: "report-issue",
                lazy: async () => ({ Component: (await import("@/features/help/components/pages/ReportIssuePage")).default }),
              },
            ],
          },
        ],
      },

      {
        path: "*",
        Component: NotFound,
      },
    ],
  },
]);
