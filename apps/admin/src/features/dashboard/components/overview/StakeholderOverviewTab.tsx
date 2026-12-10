import type { SystemTenant } from "@truckmoov/api/auth";
import type { DashboardPeriod } from "@/features/dashboard/utils/dashboardPeriod";
import { useQuery } from "@tanstack/react-query";
import { getSystemTenantsQueryOptions } from "@truckmoov/api/auth";
import {
  Building2,
  CircleHelp,
  Cpu,
  Loader2,
  Network,
  Sparkles,
  Truck,
  Users,
} from "lucide-react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { Badge } from "@/components/shadcn/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";
import { filterByPeriod } from "@/features/dashboard/utils/dashboardPeriod";
import { WidgetBody } from "./WidgetBody";

const ORG_TYPE_ICONS: Record<string, typeof Building2> = {
  ENTERPRISE: Building2,
  FLEET_PROVIDER: Truck,
  AGGREGATOR: Network,
  OWNER_OPERATOR: Sparkles,
  UNCLASSIFIED: CircleHelp,
};

const ORG_TYPE_COLORS: Record<string, string> = {
  ENTERPRISE: "hsl(var(--primary))",
  FLEET_PROVIDER: "hsl(var(--success))",
  AGGREGATOR: "hsl(var(--warning))",
  OWNER_OPERATOR: "hsl(var(--info, var(--primary)))",
  UNCLASSIFIED: "hsl(var(--muted-foreground))",
};

const ORG_TYPE_BG: Record<string, string> = {
  ENTERPRISE: "bg-primary/10 text-primary",
  FLEET_PROVIDER: "bg-success/10 text-success",
  AGGREGATOR: "bg-warning/10 text-warning",
  OWNER_OPERATOR: "bg-accent/10 text-accent-foreground",
  UNCLASSIFIED: "bg-muted text-muted-foreground",
};

const ORG_TYPE_LABELS: Record<string, string> = {
  ENTERPRISE: "Enterprise",
  OWNER_OPERATOR: "Owner-Operator",
  UNCLASSIFIED: "Unclassified",
};

const VISIBLE_ORG_TYPES = [
  "ENTERPRISE",
  "OWNER_OPERATOR",
];

/** Fleetflow's tenant-type rule: owner-operator wins, else any fleet org type is Enterprise. */
function tenantType(tenant: SystemTenant): string {
  const types = (tenant.organizationTypes ?? (tenant.organizationType ? [tenant.organizationType] : []))
    .map(t => t.toUpperCase());
  if (types.includes("OWNER_OPERATOR"))
    return "OWNER_OPERATOR";
  if (types.some(t => [
    "ENTERPRISE",
    "FLEET_PROVIDER",
    "AGGREGATOR",
  ].includes(t))) {
    return "ENTERPRISE";
  }
  return "UNCLASSIFIED";
}

/**
 * Fleetflow's StakeholderOverviewTab, built from the live tenant list. Under a
 * dated report period it covers tenants onboarded in that period.
 */
export function StakeholderOverviewTab({ period }: { period: DashboardPeriod }) {
  const {
    data,
    isLoading,
    isError,
    refetch,
  } = useQuery(getSystemTenantsQueryOptions());

  const orgDetails = filterByPeriod(
    data?.data.tenants ?? [],
    period,
    undefined,
    t => t.createdAt,
  ).map(tenant => ({
    id: tenant.id,
    name: tenant.name,
    organizationType: tenantType(tenant),
    status: tenant.status.toUpperCase(),
    vehicleCount: tenant.vehicleCount,
    driverCount: tenant.driverCount,
    deviceCount: tenant.deviceCount,
  }));
  const hasUnclassified = orgDetails.some(o => o.organizationType === "UNCLASSIFIED");
  const summaryTypes = hasUnclassified ? [
    ...VISIBLE_ORG_TYPES,
    "UNCLASSIFIED",
  ] : VISIBLE_ORG_TYPES;
  const allSummaries = summaryTypes.map((type) => {
    const ofType = orgDetails.filter(o => o.organizationType === type);
    return {
      type,
      label: ORG_TYPE_LABELS[type],
      count: ofType.length,
      activeCount: ofType.filter(o => o.status === "ACTIVE").length,
      vehicleCount: ofType.reduce(
        (sum, o) => sum + o.vehicleCount,
        0,
      ),
      driverCount: ofType.reduce(
        (sum, o) => sum + o.driverCount,
        0,
      ),
      deviceCount: ofType.reduce(
        (sum, o) => sum + o.deviceCount,
        0,
      ),
    };
  });
  // The two type cards stay fixed; Unclassified shows in the distribution and assets lists.
  const typeSummaries = allSummaries.filter(t => VISIBLE_ORG_TYPES.includes(t.type));
  const totalOrgs = orgDetails.length;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    return (
      <WidgetBody
        isLoading={false}
        isError
        onRetry={refetch}
      >
        {null}
      </WidgetBody>
    );
  }

  const pieData = allSummaries
    .filter(t => t.count > 0)
    .map(t => ({
      name: t.label,
      value: t.count,
      color: ORG_TYPE_COLORS[t.type],
    }));

  return (
    <div className="space-y-6">
      {/* Stat cards per org type */}
      <div className="grid gap-4 md:grid-cols-2">

        {typeSummaries.map((summary) => {
          const Icon = ORG_TYPE_ICONS[summary.type] || Building2;
          return (
            <Card key={summary.type}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-muted-foreground">
                      {`${summary.label}s`}
                    </p>
                    <p className="text-3xl font-bold">{summary.count}</p>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className="text-xs bg-success/10 text-success border-success/30"
                      >
                        {`${summary.activeCount} active`}
                      </Badge>
                    </div>
                  </div>
                  <div
                    className={`h-12 w-12 rounded-lg flex items-center justify-center ${ORG_TYPE_BG[summary.type]}`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Distribution pie chart */}
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Network className="h-5 w-5 text-primary" />
                  Tenant Distribution
                </CardTitle>
                <CardDescription>
                  {period === "overall"
                    ? `${totalOrgs} total tenants across all stakeholder types`
                    : `${totalOrgs} tenants onboarded in the period`}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {pieData.length === 0
              ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    {period === "overall" ? "No organizations registered yet." : "No tenants onboarded in this period."}
                  </p>
                )
              : (
                  <div className="flex items-center gap-8">
                    <ResponsiveContainer
                      width="55%"
                      height={220}
                    >
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={85}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {pieData.map(entry => (
                            <Cell
                              key={entry.name}
                              fill={entry.color}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "8px",
                          }}
                          formatter={(value: number, name: string) => [
                            `${value} org${value !== 1 ? "s" : ""}`,
                            name,
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex-1 space-y-3">
                      {pieData.map(entry => (
                        <div
                          key={entry.name}
                          className="flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2">
                            <div
                              className="h-3 w-3 rounded-full"
                              style={{ backgroundColor: entry.color }}
                            />
                            <span className="text-sm font-medium">
                              {entry.name}
                            </span>
                          </div>
                          <span className="text-sm text-muted-foreground">
                            {entry.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
          </CardContent>
        </Card>

        {/* Asset distribution by org type */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" />
              Assets by Tenants
            </CardTitle>
            <CardDescription>
              Vehicles, drivers, and devices per tenants.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {allSummaries.map((summary) => {
                const Icon = ORG_TYPE_ICONS[summary.type] || Building2;
                const hasAssets
                  = summary.vehicleCount + summary.driverCount + summary.deviceCount > 0;
                return (
                  <div
                    key={summary.type}
                    className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`h-8 w-8 rounded-lg flex items-center justify-center ${ORG_TYPE_BG[summary.type]}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-sm font-medium">
                        {summary.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Truck className="h-3.5 w-3.5" />
                        <span>{summary.vehicleCount}</span>
                      </div>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Users className="h-3.5 w-3.5" />
                        <span>{summary.driverCount}</span>
                      </div>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Cpu className="h-3.5 w-3.5" />
                        <span>{summary.deviceCount}</span>
                      </div>
                      {!hasAssets && (
                        <Badge
                          variant="outline"
                          className="text-xs"
                        >
                          No assets
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6">

        {/* Top organizations */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              Top Organizations by Assets
            </CardTitle>
            <CardDescription>
              Organizations with the largest fleet footprint
            </CardDescription>
          </CardHeader>
          <CardContent>
            {orgDetails.length === 0
              ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No organizations yet.
                  </p>
                )
              : (
                  <div className="space-y-3">
                    {[...orgDetails]
                      .sort(
                        (a, b) =>
                          b.vehicleCount
                          + b.driverCount
                          + b.deviceCount
                          - (a.vehicleCount + a.driverCount + a.deviceCount),
                      )
                      .slice(
                        0,
                        6,
                      )
                      .map((org) => {
                        const Icon
                          = ORG_TYPE_ICONS[org.organizationType] || Building2;
                        return (
                          <div
                            key={org.id}
                            className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/30 transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`h-8 w-8 rounded-lg flex items-center justify-center ${ORG_TYPE_BG[org.organizationType]}`}
                              >
                                <Icon className="h-4 w-4" />
                              </div>
                              <div>
                                <p className="text-sm font-medium">{org.name}</p>
                                <p className="text-xs text-muted-foreground capitalize">
                                  {org.organizationType
                                    .replace(
                                      /_/g,
                                      " ",
                                    )
                                    .toLowerCase()}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3 text-sm text-muted-foreground">
                              <span>{`${org.vehicleCount} veh`}</span>
                              <span>{`${org.driverCount} drv`}</span>
                              <span>{`${org.deviceCount} dev`}</span>
                              <Badge
                                className={
                                  org.status === "ACTIVE"
                                    ? "bg-success/10 text-success border-success/30"
                                    : "bg-destructive/10 text-destructive border-destructive/30"
                                }
                              >
                                {org.status.toLowerCase()}
                              </Badge>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
