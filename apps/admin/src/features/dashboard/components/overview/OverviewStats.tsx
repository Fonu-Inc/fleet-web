import type { DashboardPeriod } from "@/features/dashboard/utils/dashboardPeriod";
import {
  Building2,
  Cpu,
  ShieldCheck,
  Truck,
  Users,
} from "lucide-react";
import { useDashboardTotals } from "@/features/dashboard/hooks/useDashboardTotals";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { formatCount } from "./overviewFormat";

/** Primary Stats Grid — the only KPIs on this dashboard (fleetflow PlatformDashboard). */
export function OverviewStats({ period }: { period: DashboardPeriod }) {
  const {
    dated,
    totals,
    changes,
    loading,
  } = useDashboardTotals(period);

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
      <KpiTile
        label={dated ? "Tenants Onboarded" : "Total Tenants"}
        value={formatCount(totals.tenants)}
        change={changes.tenants}
        changeLabel="vs last month"
        icon={Building2}
        loading={loading.tenants}
      />
      <KpiTile
        label="Active Tenants"
        value={formatCount(totals.activeTenants)}
        change={changes.activeTenants}
        changeLabel="vs last month"
        icon={ShieldCheck}
        tone="success"
        loading={loading.activeTenants}
      />
      <KpiTile
        label={dated ? "Vehicles Added by Tenants" : "Total Vehicles by Tenant"}
        value={formatCount(totals.vehicles)}
        change={changes.vehicles}
        changeLabel="vs last month"
        icon={Truck}
        loading={loading.vehicles}
      />
      <KpiTile
        label={dated ? "Drivers Added by Tenants" : "Total Drivers by Tenant"}
        value={formatCount(totals.drivers)}
        change={changes.drivers}
        changeLabel="vs last month"
        icon={Users}
        loading={loading.drivers}
      />
      <KpiTile
        label={dated ? "Devices Assigned to Tenants" : "Total Devices by Tenant"}
        value={formatCount(totals.devices)}
        change={changes.devices}
        changeLabel="vs last month"
        icon={Cpu}
        loading={loading.devices}
      />
    </div>
  );
}
