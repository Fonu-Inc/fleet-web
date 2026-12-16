/**
 * The one href → feature key map for this app (keys from the feature-flag inventory).
 * A path needs every key whose href is it or one of its parents, so `/fleet/fuel`
 * needs `vehicles` and `fuel`. Sidebar entries, tab bars and the route guard in
 * DashboardLayout all read it.
 */
export const FEATURE_BY_HREF: Record<string, string> = {
  "/overview": "operations_overview",
  "/installation": "operations_overview",
  "/aggregator": "aggregator",
  // "/waybill-invoices": "aggregator",
  // "/sustainability": "aggregator",
  "/jobs": "dispatch_jobs",
  "/fleet": "vehicles",
  "/fleet/fleets": "fleet_groups",
  "/fleet/maintenance": "maintenance",
  "/fleet/fuel": "fuel",
  "/fleet/financials": "financials",
  "/fleet/analytics": "analytics",
  "/fleet/pl-statement": "financials",
  "/driver-insights": "driver_insights",
  "/drivers": "drivers",
  "/devices": "devices",
  "/map": "live_tracking",
  "/sims": "sims_bundles",
  "/data-bundles": "sims_bundles",
  "/subscription": "wallet_billing",
  "/whatsapp": "messaging",
  "/inbox": "messaging",
  // "/messages": "messaging",
  "/reports": "reports",
  "/analytics": "analytics",
  "/analytics/financials": "financials",
  "/analytics/operations": "operations_overview",
  "/analytics/fuel-consumption": "fuel",
  "/integrations": "integrations_api",
  "/settings/storage": "storage_documents",
  "/settings/documents": "storage_documents",
  "/settings/fleet": "maintenance",
  "/settings/notifications": "notification_preferences",
  "/settings/users": "team_roles",
  "/settings/audit-log": "activity_log",
  "/settings/upgrade": "upgrade_to_enterprise",
  // "/settings/communication": "messaging",
  // "/settings/integrations": "integrations_api",
  "/dispatcher/dispatch": "dispatch_jobs",
  "/dispatcher/map": "live_tracking",
  "/dispatcher/drivers": "drivers",
  // "/dispatcher/devices": "devices",
  // "/dispatcher/sims": "sims_bundles",
  // "/dispatcher/alerts": "alerts",
  // "/dispatcher/messages": "messaging",
  // "/dispatcher/inbox": "messaging",
  // "/dispatcher/reports": "reports",
  "/help": "support",
};

/**
 * Index tabs share their section's href, so their own key lives here: the tab bar
 * hides them and the section layout sends the user to its first visible tab.
 */
export const INDEX_TAB_FEATURE: Record<string, string> = {};

/** Every feature key a path needs. */
export function featureKeysFor(pathname: string): string[] {
  const path = pathname.split(/[?#]/)[0];
  const keys: string[] = [];
  for (const [
    href,
    key,
  ] of Object.entries(FEATURE_BY_HREF)) {
    if (path === href || path.startsWith(`${href}/`))
      keys.push(key);
  }
  return keys;
}

/** Tab-bar check: the path's keys plus its own index-tab key. */
export function tabFeatureKeys(to: string): string[] {
  const own = INDEX_TAB_FEATURE[to];
  return own ? [
    ...featureKeysFor(to),
    own,
  ] : featureKeysFor(to);
}
