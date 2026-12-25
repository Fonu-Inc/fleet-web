import type {
  DashboardJob, InstallerDashboard, InstallerProfile,
} from "@truckmoov/api/auth";
import type { ReportPeriod } from "@truckmoov/app-core/utils/time-utils";
import type { LucideIcon } from "lucide-react";
import {
  useAcceptInstallerJob,
  useInstallerActivity,
  useInstallerDashboard,
  useInstallerDisplayPreferences,
  useInstallerProfile,
} from "@truckmoov/api/auth";
import { formatAddress } from "@truckmoov/app-core/address/formatAddress";
import {
  formatDayMonthYearTimeInTimezone,
  formatRelative,
  formatScheduleInTimezone,
  formatWithPattern,
  reportPeriodDays,
} from "@truckmoov/app-core/utils/time-utils";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  CalendarClock,
  CircleCheck,
  ClipboardList,
  MapPin,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { StatCard } from "@/components/dashboard/StatCard";
import { QueryState } from "@/components/QueryState";
import { Button } from "@/components/shadcn/button";
import { PaginationBar } from "@/components/shadcn/data-table";
import { Skeleton } from "@/components/shadcn/skeleton";
import { RejectOfferForm } from "@/features/jobs/components/forms/RejectOfferForm";
import { DayNote } from "@/features/jobs/components/ui/DayNote";
import { InstallerJobStatusBadge } from "@/features/jobs/components/ui/InstallerJobStatusBadge";
import { useBookedJobs } from "@/features/jobs/hooks/useBookedJobs";
import { CONTACT_HIDDEN } from "@/features/jobs/utils/jobRows";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/Card";
import { ReportPeriodSelect } from "@/shared/components/ui/ReportPeriodSelect";
import { useConfirmAction } from "@/shared/hooks/useConfirmAction";

// Display Preferences default (TRU-FE-21) until the installer picks another zone.
const DEFAULT_ZONE = "Africa/Lagos";

const ACTIVITY_LABEL: Record<InstallerDashboard["recentActivity"][number]["type"], string> = {
  offered: "Installation job offered",
  accepted: "Installation job accepted",
  started: "Installation started",
  issue_reported: "Issue reported",
  completed: "Installation completed",
  cancelled: "Installation cancelled",
};

/** "Tunde Akinwale · Ikeja, Lagos", as under the design's Dashboard heading. */
function dashboardSubtitle(personal: InstallerProfile["personal"]) {
  const place = [
    personal.city,
    personal.state,
  ].filter(Boolean).join(", ");
  return [
    `${personal.firstName} ${personal.lastName}`.trim(),
    place,
  ].filter(Boolean).join(" · ");
}

/** The installer dashboard. The report period drives the KPIs, the chart and Recent Activity. */
export default function DashboardPage() {
  const [
    period,
    setPeriod,
  ] = useState<ReportPeriod>("overall");
  const range = reportPeriodDays(period);
  const dashboard = useInstallerDashboard(range);
  const {
    page: activityPage, pageSize: activityPageSize, pagination: activityPagination,
  } = useServerPagination([period]);
  const activityQuery = useInstallerActivity({
    ...range,
    page: activityPage,
    limit: activityPageSize,
  });
  const zone = useInstallerDisplayPreferences().data?.data.timezone ?? DEFAULT_ZONE;
  const personal = useInstallerProfile().data?.data.personal;
  const navigate = useNavigate();
  const accept = useAcceptInstallerJob();
  const {
    confirm, confirmDialog,
  } = useConfirmAction();
  const [
    rejecting,
    setRejecting,
  ] = useState<DashboardJob | null>(null);
  const booked = useBookedJobs(dashboard.data?.data.offers.items ?? []);

  const heading = (
    <PageTitle
      title="Dashboard"
      description={personal ? dashboardSubtitle(personal) : undefined}
      actions={(
        <ReportPeriodSelect
          value={period}
          onChange={setPeriod}
        />
      )}
    />
  );

  if (dashboard.isError) {
    return (
      <>
        {heading}
        <Card>
          <CardContent className="p-6">
            <QueryState
              query={dashboard}
              errorMessage="Unable to load your dashboard."
            >
              {null}
            </QueryState>
          </CardContent>
        </Card>
      </>
    );
  }

  const data = dashboard.data?.data;
  const loading = dashboard.isLoading;
  const activity = activityQuery.data?.data;

  const acceptOffer = (job: DashboardJob) => confirm({
    title: "Accept installation offer?",
    description: `${job.jobNumber} will move into Scheduled Installations for ${formatDayMonthYearTimeInTimezone(
      job.scheduledAt,
      zone,
    )}.`,
    confirmLabel: "Accept Offer",
    onConfirm: () => new Promise<void>(resolve => accept.mutate(
      { jobId: job.jobId },
      {
        onSuccess: () => toast.success("Offer accepted and scheduled."),
        onError: error => toast.error(error.statusCode === 409
          ? "This job changed. The dashboard has been refreshed."
          : error.message),
        onSettled: () => resolve(),
      },
    )),
  });

  return (
    <>
      {heading}
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatCard
            title="Total Installations"
            value={data?.counters.total ?? 0}
            icon={ClipboardList}
            changeLabel="assigned to you"
            loading={loading}
          />
          <StatCard
            title="Completed"
            value={data?.counters.completed ?? 0}
            icon={CircleCheck}
            variant="success"
            changeLabel="closed successfully"
            loading={loading}
          />
          <StatCard
            title="Pending"
            value={data?.counters.pending ?? 0}
            icon={CalendarClock}
            variant="warning"
            changeLabel="require action"
            loading={loading}
          />
          <StatCard
            title="Success Rate"
            value={`${data?.counters.successRate ?? 0}%`}
            icon={TrendingUp}
            variant="success"
            changeLabel="of finished jobs completed"
            loading={loading}
          />
        </div>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
            <div className="space-y-1.5">
              <CardTitle>New Installation Offers</CardTitle>
              <CardDescription>Review the complete job before accepting or rejecting it.</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/jobs?tab=offers")}
            >
              View All
            </Button>
          </CardHeader>
          <CardContent className="grid gap-4 grid-cols-1">
            {loading
              ? <RowsSkeleton />
              : !data?.offers.items.length
                  ? <EmptyText text="No new installation offers." />
                  : data.offers.items.slice(
                      0,
                      5,
                    ).map(job => (
                      <div
                        key={job.jobId}
                        className="flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-semibold">{job.companyName}</p>
                            </div>
                            <InstallerJobStatusBadge status={job.status} />
                          </div>
                          <div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                            <Field
                              label="Site Contact"
                              value={job.siteContactName}
                            />
                            <Field
                              label="Phone"
                              value={job.siteContactPhone ?? CONTACT_HIDDEN}
                            />
                            <Field
                              label="Installation Location"
                              value={formatAddress(
                                job.address,
                                job.city,
                                job.state,
                              )}
                            />
                            <Field
                              label="Scheduled"
                              value={formatScheduleInTimezone(
                                job.scheduledAt,
                                zone,
                              )}
                              icon={CalendarClock}
                            />
                          </div>
                          <DayNote
                            booked={booked}
                            scheduledAt={job.scheduledAt}
                            zone={zone}
                          />
                        </div>
                        <div className="flex shrink-0 flex-col gap-2 sm:w-40">
                          <Button
                            variant="outline"
                            onClick={() => navigate(
                              `/jobs/${job.jobId}`,
                              { state: { from: "dashboard" } },
                            )}
                          >
                            View Details
                          </Button>
                          <Button onClick={() => acceptOffer(job)}>
                            Accept
                          </Button>
                          <Button
                            variant="destructive"
                            onClick={() => setRejecting(job)}
                          >
                            Reject
                          </Button>
                        </div>
                      </div>
                    ))}
          </CardContent>
        </Card>

        <JobsCard
          title="Today’s Installations"
          description="Installations scheduled for today."
          jobs={data?.todaysJobs.items}
          loading={loading}
          zone={zone}
        />
        <JobsCard
          title="Upcoming Installations"
          description="Accepted installations from tomorrow onward."
          jobs={data?.upcomingJobs.items}
          loading={loading}
          zone={zone}
        />

        <Card>
          <CardHeader>
            <CardTitle>Installation Activity Over Time</CardTitle>
            <CardDescription>Jobs completed, started and booked each month.</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {loading
              ? <Skeleton className="h-full w-full rounded-xl" />
              : (
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <AreaChart data={(data?.activityOverTime ?? []).map(m => ({
                      ...m,
                      // Mid-month so no time zone can tip the label into the previous month.
                      name: formatWithPattern(
                        `${m.month}-15`,
                        "MMM",
                      ),
                    }))}
                    >
                      <defs>
                        <linearGradient
                          id="installerCompleted"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="hsl(var(--success))"
                            stopOpacity={0.35}
                          />
                          <stop
                            offset="95%"
                            stopColor="hsl(var(--success))"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(var(--border))"
                      />
                      <XAxis
                        dataKey="name"
                        fontSize={12}
                      />
                      <YAxis
                        allowDecimals={false}
                        fontSize={12}
                      />
                      <Tooltip contentStyle={{
                        background: "hsl(var(--popover))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: 8,
                      }}
                      />
                      <Legend />
                      <Area
                        type="monotone"
                        dataKey="completed"
                        name="Completed"
                        stroke="hsl(var(--success))"
                        fill="url(#installerCompleted)"
                      />
                      <Area
                        type="monotone"
                        dataKey="inProgress"
                        name="Started"
                        stroke="hsl(var(--warning))"
                        fill="transparent"
                      />
                      <Area
                        type="monotone"
                        dataKey="scheduled"
                        name="Booked"
                        stroke="hsl(var(--primary))"
                        fill="transparent"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription className="mt-1.5">Recorded activity and changes, listed with their dates and details.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-0">
            {activityQuery.isLoading
              ? <RowsSkeleton />
              : activityQuery.isError
                ? <EmptyText text="Unable to load your activity." />
                : !activity?.items.length
                    ? <EmptyText text="No activity in this period." />
                    : activity.items.map(a => (
                        <div
                          key={`${a.jobId}-${a.type}-${a.occurredAt}`}
                          className="flex gap-3 border-b py-3 last:border-0"
                        >
                          <span className="mt-1.5 h-2 w-2 rounded-full bg-primary" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">{ACTIVITY_LABEL[a.type]}</p>
                            <p className="text-xs text-muted-foreground">
                              {a.jobNumber}
                              {" · "}
                              {formatRelative(a.occurredAt)}
                            </p>
                          </div>
                        </div>
                      ))}
            {!!activity?.total && <PaginationBar pagination={activityPagination(activity.total)} />}
          </CardContent>
        </Card>
      </div>
      <RejectOfferForm
        offer={rejecting}
        zone={zone}
        onClose={() => setRejecting(null)}
      />
      {confirmDialog}
    </>
  );
}

function JobsCard({
  title, description, jobs, loading, zone,
}: {
  title: string;
  description: string;
  jobs?: DashboardJob[];
  loading: boolean;
  zone: string;
}) {
  const navigate = useNavigate();

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1.5">
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate("/jobs")}
        >
          View All
        </Button>
      </CardHeader>
      <CardContent className="grid gap-4 grid-cols-1">
        {loading
          ? <RowsSkeleton />
          : !jobs?.length
              ? <EmptyText text={`No ${title.toLowerCase()}.`} />
              : jobs.slice(
                  0,
                  5,
                ).map(job => (
                  <div
                    key={job.jobId}
                    className="flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold">{job.companyName}</p>
                          <p className="text-xs text-muted-foreground">{job.jobNumber}</p>
                        </div>
                        <InstallerJobStatusBadge status={job.status} />
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                        <Field
                          label="Site Contact"
                          value={job.siteContactName}
                        />
                        <Field
                          label="Phone"
                          value={job.siteContactPhone}
                        />
                        <Field
                          label="Location"
                          value={formatAddress(
                            job.address,
                            job.city,
                          )}
                          icon={MapPin}
                        />
                        <Field
                          label="Scheduled"
                          value={formatScheduleInTimezone(
                            job.scheduledAt,
                            zone,
                          )}
                          icon={CalendarClock}
                        />
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col gap-2 sm:w-40">
                      <Button
                        variant="outline"
                        className="h-11 w-full"
                        onClick={() => navigate(`/jobs/${job.jobId}`)}
                      >
                        View Details
                      </Button>
                    </div>
                  </div>
                ))}
      </CardContent>
    </Card>
  );
}

function Field({
  label, value, icon: Icon,
}: {
  label: string;
  value: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium uppercase text-muted-foreground">{label}</p>
      <p className="flex items-start gap-1.5 break-words text-sm">
        {Icon && <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />}
        {value}
      </p>
    </div>
  );
}

function EmptyText({ text }: { text: string }) {
  return <p className="col-span-full py-8 text-center text-sm text-muted-foreground">{text}</p>;
}

function RowsSkeleton() {
  return (
    <div
      className="space-y-3"
      aria-busy="true"
    >
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-24 w-full rounded-2xl" />
    </div>
  );
}
