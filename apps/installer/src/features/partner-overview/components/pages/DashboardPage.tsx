import type { ReportPeriod } from "@truckmoov/app-core/utils/time-utils";
import type { ReactNode } from "react";
import type { StockStatus } from "@/shared/utils/partnerDemoSeed";
import {
  formatDayMonthYearTime, isInReportPeriod,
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
import { usePartnerStore } from "@/shared/stores/partnerStore";
import {
  isActiveJob,
  JOB_STATUS_LABEL,
  JOB_STATUS_ORDER,
  jobStatusGroup,
  waitlistPosition,
  waitlistStatus,
} from "@/shared/utils/installations";

const STOCK_STATUS_ORDER: StockStatus[] = [
  "Pending Approval",
  "In Stock",
  "Reserved",
  "Assigned",
  "Installed",
  "Faulty",
  "Retired",
];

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
 * The Device Partner dashboard, a copy of the design app's `/device-partner` page. Every figure
 * comes from the partner API through `usePartnerStore`; the period filter applies to
 * installations and alerts, as in the design.
 */
export default function DashboardPage() {
  const organizationName = usePartnerProfileStore(st => st.profile.organizationName);
  const models = usePartnerStore(s => s.models);
  const stock = usePartnerStore(s => s.stock);
  const allInstallers = usePartnerStore(s => s.installers);
  const installations = usePartnerStore(s => s.installations);
  const waitlist = usePartnerStore(s => s.waitlist);
  const allNotices = usePartnerStore(s => s.notices);
  const [
    period,
    setPeriod,
  ] = useState<ReportPeriod>("overall");

  const installers = allInstallers.filter(i => i.status !== "Removed");
  const jobs = installations.filter(j => isInReportPeriod(
    j.date,
    period,
  ));
  const notices = allNotices
    .filter(n => isInReportPeriod(
      n.at,
      period,
    ));
  const stockCount = (status: StockStatus) => stock.filter(d => d.status === status).length;
  const jobCount = (status: string) => jobs.filter(j => j.status === status).length;
  const devicesHeld = stock.filter(d => ![
    "Installed",
    "Retired",
    "Faulty",
  ].includes(d.status)).length;
  const activeJobs = jobs
    .filter(isActiveJob)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(
      0,
      5,
    );
  const statusGroups = [...new Set(JOB_STATUS_ORDER.map(jobStatusGroup))];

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
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <KpiTile
            title="Total Device Models"
            value={models.length}
            icon={Cpu}
          />
          <KpiTile
            title="Total Devices in Stock"
            value={devicesHeld}
            icon={Boxes}
          />
          <KpiTile
            title="Available Devices"
            value={stockCount("In Stock")}
            icon={PackageCheck}
            variant="success"
          />
          <KpiTile
            title="Reserved Devices"
            value={stockCount("Reserved")}
            icon={Package}
            variant="warning"
          />
          <KpiTile
            title="Total Installers"
            value={installers.length}
            icon={Users}
          />
          <KpiTile
            title="Active Installers"
            value={installers.filter(i => i.status === "Active").length}
            icon={UserCheck}
            variant="success"
          />
          <KpiTile
            title="Total Installations"
            value={jobs.length}
            icon={ClipboardList}
          />
          <KpiTile
            title="Completed Installations"
            value={jobCount("Done")}
            icon={CircleCheck}
            variant="success"
          />
          <KpiTile
            title="Installations in progress"
            value={jobCount("Offered") + jobCount("Scheduled") + jobCount("In Progress") + jobCount("Problem")}
            icon={Wrench}
          />
          <KpiTile
            title="Unassigned Installations"
            value={jobCount("Unassigned")}
            icon={Hourglass}
            variant="warning"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <OverviewCard
            title="Installation Overview"
            description="Jobs by status across your operations"
            to="/installations?tab=installations"
          >
            <StatusBars rows={statusGroups.map(g => ({
              label: JOB_STATUS_LABEL[g],
              value: jobs.filter(j => jobStatusGroup(j.status) === g).length,
            }))}
            />
          </OverviewCard>
          <OverviewCard
            title="Device Inventory Overview"
            description="How your stock is distributed"
            to="/inventory?view=stock"
          >
            <StatusBars rows={STOCK_STATUS_ORDER.map(s => ({
              label: s,
              value: stockCount(s),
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
              installers={installers}
              emptyText={jobs.some(isActiveJob) ? "No installations match your search or filters." : "No recorded installations yet."}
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
                          <TableCell>{jobs.filter(j => j.installerId === i.id && j.status !== "Done").length}</TableCell>
                          <TableCell>{i.completedJobs}</TableCell>
                          <TableCell>{i.rating?.toFixed(1) ?? "-"}</TableCell>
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
          {waitlist.length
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
                      {[...waitlist].sort((a, b) => a.joinedAt.localeCompare(b.joinedAt)).map((w) => {
                        const m = models.find(x => x.id === w.modelId);
                        const outstanding = w.quantity - w.allocated;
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
                            <TableCell>{stock.filter(d => d.modelId === w.modelId && d.status === "In Stock").length}</TableCell>
                            <TableCell>{outstanding}</TableCell>
                            <TableCell className="whitespace-nowrap">{formatDayMonthYearTime(w.joinedAt)}</TableCell>
                            <TableCell>
                              {outstanding ? `#${waitlistPosition(
                                waitlist,
                                w.id,
                              )}` : "-"}
                            </TableCell>
                            <TableCell><StatusBadge value={waitlistStatus(w)} /></TableCell>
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
