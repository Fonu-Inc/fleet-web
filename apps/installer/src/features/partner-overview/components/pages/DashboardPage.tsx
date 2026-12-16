import type { InstallerJobStatus } from "@truckmoov/api/auth";
import type { PartnerStockCounts } from "@truckmoov/api/auth/device-partner";
import type { ReportPeriod } from "@truckmoov/app-core/utils/time-utils";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  partnerDashboardQueryOptions, partnerInstallationsQueryOptions, partnerStockQueryOptions,
} from "@truckmoov/api/auth/device-partner";
import {
  formatDayMonthYearTime, reportPeriodDays,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Bell,
  Boxes,
  Building2,
  CircleCheck,
  ClipboardList,
  Cpu,
  HardHat,
  Hourglass,
  Package,
  PackageCheck,
  UserCheck,
  Users,
  Wrench,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/shadcn/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { IconCell } from "@/shared/components/ui/IconCell";
import { InstallationsTable } from "@/shared/components/ui/InstallationsTable";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { ReportPeriodSelect } from "@/shared/components/ui/ReportPeriodSelect";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { usePartnerProfileStore } from "@/shared/stores/partnerProfileStore";
import {
  JOB_STATUS, modelKey, toInstallation, usePartnerStore,
} from "@/shared/stores/partnerStore";
import {
  ACTIVE_JOB_API_STATUSES,
  JOB_STATUS_LABEL,
  JOB_STATUS_ORDER,
  jobStatusGroup,
} from "@/shared/utils/installations";

const STOCK_BARS: {
  label: string; key: keyof PartnerStockCounts;
}[] = [
  {
    label: "Pending Approval", key: "pending",
  },
  {
    label: "Available", key: "available",
  },
  {
    label: "Reserved", key: "held",
  },
  {
    label: "With Customers", key: "deployed",
  },
  {
    label: "Unavailable", key: "unavailable",
  },
  {
    label: "Rejected", key: "rejected",
  },
];

const EMPTY_STOCK: PartnerStockCounts = {
  pending: 0, available: 0, held: 0, deployed: 0, unavailable: 0, rejected: 0,
};

const empty = (text: string) => <p className="py-10 text-center text-sm text-muted-foreground">{text}</p>;

/** Horizontal bars, longest = full width. */
function StatusBars({ rows }: {
  rows: {
    label: string;
    value: number;
  }[];
}) {
  const max = Math.max(
    1,
    ...rows.map(r => r.value),
  );
  return (
    <div className="space-y-2.5">
      {rows.map(r => (
        <div
          key={r.label}
          className="grid grid-cols-[8rem_1fr_2rem] items-center gap-3 text-sm"
        >
          <span className="text-muted-foreground">{r.label}</span>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(r.value / max) * 100}%` }}
            />
          </div>
          <span className="text-right font-medium">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

function OverviewCard({
  title, description, to, children,
}: {
  title: string;
  description: string;
  to?: string;
  children: ReactNode;
}) {
  return (
    <Card className="rounded-2xl">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {to && <ViewAll to={to} />}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function ViewAll({ to }: { to: string }) {
  return (
    <Button
      asChild
      size="sm"
      variant="outline"
      className="shrink-0 bg-transparent"
    >
      <Link to={to}>View all</Link>
    </Button>
  );
}

/**
 * The Device Partner dashboard, a copy of the design app's `/device-partner` page. Figures are the
 * server's totals. The period applies to Total Installations and the Installation Overview (by date
 * created) and to Completed Installations (by date completed); stock, installers, current job states,
 * alerts and the waitlist are as they stand now.
 */
export default function DashboardPage() {
  const organizationName = usePartnerProfileStore(st => st.profile.organizationName);
  const models = usePartnerStore(s => s.models);
  const installers = usePartnerStore(s => s.installers);
  const waitlist = usePartnerStore(s => s.waitlist);
  const notices = usePartnerStore(s => s.notices);
  const [
    period,
    setPeriod,
  ] = useState<ReportPeriod>("overall");
  const {
    from, to,
  } = reportPeriodDays(period);

  const dashboard = useQuery(partnerDashboardQueryOptions()).data;
  const stockByModel = useQuery(partnerStockQueryOptions()).data?.items ?? [];
  const current = useQuery(partnerInstallationsQueryOptions({
    status: ACTIVE_JOB_API_STATUSES.join(","), sort: "newest", limit: 5,
  })).data;
  const created = useQuery(partnerInstallationsQueryOptions({
    createdFrom: from, createdTo: to, limit: 1,
  })).data;
  const closed = useQuery(partnerInstallationsQueryOptions({
    completedFrom: from, completedTo: to, limit: 1,
  })).data;

  const stock = dashboard?.stock ?? EMPTY_STOCK;
  const now = (status: InstallerJobStatus) => current?.countsByStatus[status] ?? 0;
  const modelIds = new Map(models.map(m => [
    modelKey(
      m.manufacturer,
      m.model,
    ),
    m.id,
  ]));
  const activeJobs = (current?.items ?? []).map(j => toInstallation(
    j,
    modelIds,
  ));
  const statusGroups = [...new Set(JOB_STATUS_ORDER.map(jobStatusGroup))];
  const createdIn = (group: string) => Object.entries(created?.countsByStatus ?? {})
    .filter(([status]) => jobStatusGroup(JOB_STATUS[status as InstallerJobStatus]) === group)
    .reduce(
      (sum, [
        , n,
      ]) => sum + n,
      0,
    );
  const available = (modelId: string) => stockByModel.find(i => i.model.id === modelId)?.available ?? 0;
  const waiting = waitlist
    .filter(w => w.waiting > 0 && !w.optedOut)
    .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
  const modelCount = dashboard ? dashboard.models.approved + dashboard.models.waiting + dashboard.models.rejected : models.length;

  return (
    <>
      <PageTitle
        title="Dashboard"
        description={`${organizationName}, an overview of your devices, installers and installations`}
        actions={(
          <ReportPeriodSelect
            value={period}
            onChange={setPeriod}
          />
        )}
      />
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          <KpiTile
            title="Total Device Models"
            value={modelCount}
            icon={Cpu}
          />
          <KpiTile
            title="Total Devices in Stock"
            value={stock.available + stock.held}
            icon={Boxes}
          />
          <KpiTile
            title="Available Devices"
            value={stock.available}
            icon={PackageCheck}
            variant="success"
          />
          <KpiTile
            title="Reserved Devices"
            value={stock.held}
            icon={Package}
            variant="warning"
          />
          <KpiTile
            title="Total Installers"
            value={dashboard?.installers.total ?? 0}
            icon={Users}
          />
          <KpiTile
            title="Active Installers"
            value={dashboard?.installers.active ?? 0}
            icon={UserCheck}
            variant="success"
          />
          <KpiTile
            title="Total Installations"
            value={created?.total ?? 0}
            icon={ClipboardList}
          />
          <KpiTile
            title="Completed Installations"
            value={closed?.countsByStatus.completed ?? 0}
            icon={CircleCheck}
            variant="success"
          />
          <KpiTile
            title="Installations in progress"
            value={now("in_progress")}
            icon={Wrench}
          />
          <KpiTile
            title="Unassigned Installations"
            value={now("unassigned")}
            icon={Hourglass}
            variant="warning"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <OverviewCard
            title="Installation Overview"
            description="Installations created in the period, by current status"
            to="/installations?tab=installations"
          >
            <StatusBars rows={statusGroups.map(g => ({
              label: JOB_STATUS_LABEL[g],
              value: createdIn(g),
            }))}
            />
          </OverviewCard>
          <OverviewCard
            title="Device Inventory Overview"
            description="How your stock is distributed"
            to="/inventory?view=stock"
          >
            <StatusBars rows={STOCK_BARS.map(b => ({
              label: b.label,
              value: stock[b.key],
            }))}
            />
          </OverviewCard>
        </div>

        <Card className="min-w-0">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <CardTitle>Active Installations</CardTitle>
                <CardDescription>Customer bookings, installation assignments and field progress.</CardDescription>
              </div>
              <ViewAll to="/installations?tab=installations" />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <InstallationsTable
              jobs={activeJobs}
              emptyText="No active installations."
            />
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <OverviewCard
            title="Installer Overview"
            description="Availability and performance"
            to="/installations?tab=installers"
          >
            {installers.length
              ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Installer</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Current</TableHead>
                        <TableHead>Completed</TableHead>
                        <TableHead>Rating</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {installers.map(i => (
                        <TableRow key={i.id}>
                          <IconCell
                            icon={HardHat}
                            className="font-medium"
                          >
                            {i.name}
                          </IconCell>
                          <TableCell><StatusBadge value={i.status} /></TableCell>
                          <TableCell>{i.activeJobs}</TableCell>
                          <TableCell>{i.completedJobs}</TableCell>
                          <TableCell>{i.rating === null ? "-" : `${i.rating.toFixed(1)} (${i.ratingCount})`}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )
              : empty("No installers yet.")}
          </OverviewCard>
          <OverviewCard
            title="Notifications and Alerts"
            description="What needs your attention"
          >
            {notices.length
              ? (
                  <ul className="space-y-2">
                    {notices.slice(
                      0,
                      8,
                    ).map(n => (
                      <li key={n.id}>
                        <Link
                          to={n.href}
                          className="flex items-start gap-3 rounded-xl border p-3 text-sm hover:bg-muted/40"
                        >
                          <Bell className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          <span className="flex-1">{n.text}</span>
                          <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDayMonthYearTime(n.at)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )
              : empty("You're all caught up.")}
          </OverviewCard>
        </div>

        <OverviewCard
          title="Customer Requests and Waitlist"
          description="Requests that can't be fulfilled from current stock"
          to="/installations?tab=waitlist"
        >
          {waiting.length
            ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Customer Name</TableHead>
                        <TableHead>Requested Device Model</TableHead>
                        <TableHead>Quantity Requested</TableHead>
                        <TableHead>Available Quantity</TableHead>
                        <TableHead>Outstanding Quantity</TableHead>
                        <TableHead>Date Joined</TableHead>
                        <TableHead>Waitlist Position</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {waiting.map((w) => {
                        const m = models.find(x => x.id === w.modelId);
                        return (
                          <TableRow key={w.id}>
                            <IconCell
                              icon={Building2}
                              className="font-medium"
                            >
                              {w.customer}
                            </IconCell>
                            <TableCell>{m ? `${m.manufacturer} ${m.model}` : "-"}</TableCell>
                            <TableCell>{w.quantity}</TableCell>
                            <TableCell>{available(w.modelId)}</TableCell>
                            <TableCell>{w.waiting}</TableCell>
                            <TableCell className="whitespace-nowrap">{formatDayMonthYearTime(w.joinedAt)}</TableCell>
                            <TableCell>{w.position ? `#${w.position}` : "-"}</TableCell>
                            <TableCell><StatusBadge value={w.status} /></TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )
            : empty("No customers are waiting for stock.")}
        </OverviewCard>
      </div>
    </>
  );
}
