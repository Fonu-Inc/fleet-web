import type { DashboardPeriod } from "@/features/dashboard/utils/dashboardPeriod";
import { useQuery } from "@tanstack/react-query";
import {
  getSystemDashboardQueryOptions,
  getSystemTenantsQueryOptions,
} from "@truckmoov/api/auth";
import { useMemo } from "react";
import {
  filterByPeriod,
  periodRange,
} from "@/features/dashboard/utils/dashboardPeriod";

/**
 * The dashboard KPI figures. "overall" reads all-time totals; a dated period asks
 * the server for records created inside it (devices: assigned to a tenant) and
 * tenants whose users were active in it. `periodTenants` (tenants onboarded in
 * the period) feeds the per-tenant charts. Values are undefined until loaded.
 */
export function useDashboardTotals(period: DashboardPeriod) {
  // Fixed per period choice so the query key does not change on every render.
  const range = useMemo(
    () => {
      const bounds = periodRange(period);
      return bounds?.start && bounds.end
        ? {
            from: bounds.start.toISOString(),
            to: bounds.end.toISOString(),
          }
        : undefined;
    },
    [period],
  );
  const dashboard = useQuery(getSystemDashboardQueryOptions(range));
  const tenantList = useQuery(getSystemTenantsQueryOptions());

  const periodTenants = filterByPeriod(
    tenantList.data?.data.tenants ?? [],
    period,
    undefined,
    t => t.createdAt,
  );
  const data = dashboard.data?.data;
  const added = data?.period;
  const loading = dashboard.isLoading;

  return {
    dated: Boolean(range),
    periodTenants,
    tenantsLoading: tenantList.isLoading,
    tenantsError: tenantList.isError,
    refetchTenants: tenantList.refetch,
    totalsLoading: loading,
    totalsError: dashboard.isError,
    refetchTotals: dashboard.refetch,
    totals: range
      ? {
          tenants: added?.tenantsAdded,
          activeTenants: added?.activeTenants,
          vehicles: added?.vehiclesAdded,
          drivers: added?.driversAdded,
          devices: added?.devicesAdded,
        }
      : {
          tenants: data?.totalTenants,
          activeTenants: data?.activeTenants,
          vehicles: data?.totalVehicles,
          drivers: data?.totalDrivers,
          devices: data?.totalTenantDevices,
        },
    // Month-over-month chips only make sense against all-time totals.
    changes: range
      ? {}
      : {
          tenants: data?.changes?.totalTenants,
          activeTenants: data?.changes?.activeTenants,
          vehicles: data?.changes?.totalVehicles,
          drivers: data?.changes?.totalDrivers,
          devices: data?.changes?.totalDevices,
        },
    loading: {
      tenants: loading,
      activeTenants: loading,
      vehicles: loading,
      drivers: loading,
      devices: loading,
    },
  };
}
