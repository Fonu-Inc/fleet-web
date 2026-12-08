import type { SystemSupportTicket } from "@truckmoov/api/auth";
import type { ReactNode } from "react";
import type { DashboardPeriod } from "@/features/dashboard/utils/dashboardPeriod";
import { useQuery } from "@tanstack/react-query";
import {
  getSystemDeviceSetupRequestsQueryOptions,
  getSystemOnboardingApplicationsQueryOptions,
} from "@truckmoov/api/auth";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleDot,
  ClipboardCheck,
  Cpu,
  FileQuestion,
  Hourglass,
  Plus,
  Ticket,
  XCircle,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { Link } from "react-router";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";
import { Skeleton } from "@/components/shadcn/skeleton";
import { PeriodSelect } from "@/features/dashboard/components/overview/PeriodSelect";
import { filterByPeriod } from "@/features/dashboard/utils/dashboardPeriod";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import { RaiseTicketDialog } from "@/shared/components/ui/RaiseTicketDialog";
import { useBackOfficeTickets } from "@/shared/hooks/useBackOfficeScope";
import { toDecision } from "@/shared/utils/applicationDecision";
import { DEVICE_PROVISIONING_PATH } from "@/shared/utils/backOffice";
import { getStatusBucket } from "@/shared/utils/deviceRequestStatus";
import { statusToneClass } from "@/shared/utils/statusTone";

type Tone = "default" | "success" | "warning";

const RESOLVED = new Set([
  "resolved",
  "closed",
]);
const PRIORITY_RANK: Record<string, number> = {
  critical: 0, high: 1, medium: 2, low: 3,
};
const TICKET_STATUS_LABEL: Record<string, string> = {
  open: "Open",
  in_progress: "In Progress",
  waiting_on_tenant: "Awaiting Response",
  escalated: "Escalated",
  resolved: "Resolved",
  closed: "Closed",
};
const PRIORITY_LABEL: Record<string, string> = {
  low: "Low", medium: "Medium", high: "High", critical: "Critical",
};
const REQUEST_LABEL: Record<string, string> = {
  pending_review: "Pending Review", approved: "Approved", rejected: "Rejected",
};

// ponytail: applications and device requests page server-side; the dashboard
// counts the first 100 of each, as the Onboarding tab does.
const LIST_LIMIT = 100;

const ticketStatusLabel = (status: string) => TICKET_STATUS_LABEL[status] ?? status;
const tenantNameOf = (ticket: SystemSupportTicket) => String(ticket.contextSnapshot?.tenantName ?? "Unknown tenant");
const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** The design's ticket counts (`Ges`). */
function ticketCounts(tickets: SystemSupportTicket[]) {
  return {
    open: tickets.filter(t => !RESOLVED.has(t.status)).length,
    escalated: tickets.filter(t => t.status === "escalated").length,
    awaitingResponse: tickets.filter(t => t.status === "waiting_on_tenant").length,
    resolved: tickets.filter(t => RESOLVED.has(t.status)).length,
  };
}

/** Escalated first, then by priority, then newest (`Kes`). */
function needsAttention(tickets: SystemSupportTicket[]) {
  return tickets
    .filter(t => !RESOLVED.has(t.status) && (t.status === "escalated" || t.priority === "critical" || t.priority === "high"))
    .sort((a, b) => Number(b.status === "escalated") - Number(a.status === "escalated")
      || (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9)
      || b.createdAt.localeCompare(a.createdAt));
}

const TONE_ICON: Record<Tone, string> = {
  default: "text-primary",
  success: "text-success",
  warning: "text-warning",
};

/** The reference's compact KPI tile (`kpi-modern`): small label over a display figure. */
function KpiTile({
  label, value, icon: Icon, tone = "default",
}: {
  label: string;
  value: number | string;
  icon: typeof Ticket;
  tone?: Tone;
}) {
  return (
    <div className="kpi-modern relative overflow-hidden rounded-2xl p-5">
      <div className="flex items-start gap-4">
        <div className={`kpi-icon flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${TONE_ICON[tone]}`}>
          <Icon
            className="h-[18px] w-[18px]"
            strokeWidth={1.75}
          />
        </div>
        <div className="space-y-1.5 min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="truncate font-display text-xl font-semibold tabular-nums text-foreground">{value}</p>
        </div>
      </div>
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-muted-foreground">{children}</p>;
}

function ListCard({
  title, description, to, children,
}: {
  title: string;
  description: string;
  to: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <Button
          asChild
          variant="outline"
          size="sm"
          className="shrink-0"
        >
          <Link to={to}>
            View all
            {" "}
            <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function RowIcon({ icon: Icon }: { icon: typeof Ticket }) {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
      <Icon className="h-4 w-4" />
    </div>
  );
}

function TicketRow({ ticket }: { ticket: SystemSupportTicket }) {
  const status = ticketStatusLabel(ticket.status);
  return (
    <li className="flex items-start gap-3 py-3">
      <RowIcon icon={Ticket} />
      <div className="min-w-0 flex-1">
        <p
          className="truncate text-sm font-medium"
          title={ticket.subject}
        >
          {ticket.subject}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {`${tenantNameOf(ticket)} · ${PRIORITY_LABEL[ticket.priority] ?? ticket.priority} priority · ${formatDayMonthYearTime(ticket.createdAt)}`}
        </p>
      </div>
      <Badge
        variant="outline"
        className={`shrink-0 ${statusToneClass(status)}`}
      >
        {status}
      </Badge>
    </li>
  );
}

function CustomerSupportDashboard({
  period, periodSelect,
}: {
  period: DashboardPeriod;
  periodSelect: ReactNode;
}) {
  const {
    tenants, tickets: allTickets, isLoading, error, refetch,
  } = useBackOfficeTickets();
  const [
    raiseFor,
    setRaiseFor,
  ] = useState<{
    id: string; name: string;
  } | null>(null);
  const tickets = useMemo(
    () => filterByPeriod(
      allTickets,
      period,
      new Date(),
      t => t.createdAt,
    ),
    [
      allTickets,
      period,
    ],
  );
  const counts = ticketCounts(tickets);
  const attention = needsAttention(tickets);
  const openByTenant = useMemo(
    () => {
      const open: Record<string, number> = {};
      for (const t of tickets) {
        if (!RESOLVED.has(t.status))
          open[t.tenantId] = (open[t.tenantId] ?? 0) + 1;
      }
      return open;
    },
    [tickets],
  );

  let tenantList: ReactNode;
  if (isLoading) {
    tenantList = (
      <div className="space-y-3">
        {[
          1,
          2,
          3,
        ].map(i => (
          <Skeleton
            key={i}
            className="h-12 w-full"
          />
        ))}
      </div>
    );
  }
  else if (error) {
    tenantList = (
      <div className="space-y-3 py-8 text-center">
        <p
          role="alert"
          className="text-sm"
        >
          Couldn&apos;t load this.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }
  else if (tenants.length === 0) {
    tenantList = <Empty>No tenants have been assigned to you yet.</Empty>;
  }
  else {
    tenantList = (
      <ul className="divide-y divide-border">
        {tenants.slice(
          0,
          6,
        ).map((tenant) => {
          const open = openByTenant[tenant.id] ?? 0;
          const status = capitalize(tenant.status);
          return (
            <li
              key={tenant.id}
              className="flex items-center gap-3 py-3"
            >
              <RowIcon icon={Building2} />
              <div className="min-w-0 flex-1">
                <p
                  className="truncate text-sm font-medium"
                  title={tenant.name}
                >
                  {tenant.name}
                </p>
                <p className="text-xs text-muted-foreground">{`${open} open ${open === 1 ? "ticket" : "tickets"}`}</p>
              </div>
              <Badge
                variant="outline"
                className={`shrink-0 ${statusToneClass(status)}`}
              >
                {status}
              </Badge>
              <Button
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => setRaiseFor({
                  id: tenant.id, name: tenant.name,
                })}
              >
                <Plus className="mr-1 h-4 w-4" />
                Raise a Ticket
              </Button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <>
      <PageTitle
        title="Dashboard"
        description="Tickets and issues raised by the tenants assigned to you."
        primaryActions={periodSelect}
      />
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <KpiTile
            label="My Tenants"
            value={isLoading ? "-" : tenants.length}
            icon={Building2}
          />
          <KpiTile
            label="Open Tickets"
            value={counts.open}
            icon={CircleDot}
          />
          <KpiTile
            label="Escalated"
            value={counts.escalated}
            icon={AlertTriangle}
            tone="warning"
          />
          <KpiTile
            label="Awaiting Response"
            value={counts.awaitingResponse}
            icon={Hourglass}
            tone="warning"
          />
          <KpiTile
            label="Resolved"
            value={counts.resolved}
            icon={CheckCircle2}
            tone="success"
          />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <ListCard
            title="Needs Attention"
            description="Escalated and high-priority tickets that are still unresolved."
            to="/support"
          >
            {attention.length === 0
              ? <Empty>Nothing needs your attention right now.</Empty>
              : (
                  <ul className="divide-y divide-border">
                    {attention.slice(
                      0,
                      5,
                    ).map(t => (
                      <TicketRow
                        key={t.id}
                        ticket={t}
                      />
                    ))}
                  </ul>
                )}
          </ListCard>
          <ListCard
            title="Recent Tickets"
            description="The latest tickets raised for your tenants."
            to="/support"
          >
            {tickets.length === 0
              ? <Empty>No tickets have been raised for your tenants in this period.</Empty>
              : (
                  <ul className="divide-y divide-border">
                    {tickets.slice(
                      0,
                      5,
                    ).map(t => (
                      <TicketRow
                        key={t.id}
                        ticket={t}
                      />
                    ))}
                  </ul>
                )}
          </ListCard>
        </div>
        <ListCard
          title="My Tenants"
          description="Tenants you look after, with their account status and open tickets."
          to="/tenants"
        >
          {tenantList}
        </ListCard>
      </div>
      <RaiseTicketDialog
        customer={raiseFor}
        onOpenChange={(open) => {
          if (!open)
            setRaiseFor(null);
        }}
      />
    </>
  );
}

function SectionHeading({
  title, description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div>
      <h2 className="font-display text-base font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function OrderManagementDashboard({
  period, periodSelect,
}: {
  period: DashboardPeriod;
  periodSelect: ReactNode;
}) {
  const applicationsQuery = useQuery(getSystemOnboardingApplicationsQueryOptions({
    params: {
      page: 1,
      limit: LIST_LIMIT,
    },
  }));
  const requestsQuery = useQuery(getSystemDeviceSetupRequestsQueryOptions({ params: {} }));
  // Fixed when the dashboard opens, so the period window does not shift on re-render.
  const [now] = useState(() => new Date());

  // Enterprise applications only: owner-operators are not part of this persona's work.
  const applications = filterByPeriod(
    (applicationsQuery.data?.data.items ?? []).filter(a => a.applicantType !== "owner_operator"),
    period,
    now,
    a => a.submittedAt ?? a.createdAt,
  );
  const decisions = applications.map(a => toDecision(a.status));
  const count = (d: string) => decisions.filter(x => x === d).length;
  const awaiting = applications
    .filter(a => toDecision(a.status) === "pending")
    .sort((a, b) => (a.submittedAt ?? a.createdAt).localeCompare(b.submittedAt ?? b.createdAt));

  const requests = filterByPeriod(
    requestsQuery.data?.data?.requests ?? [],
    period,
    now,
    r => r.createdAt,
  ).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const bucketCount = (b: string) => requests.filter(r => getStatusBucket(r.status) === b).length;

  return (
    <>
      <PageTitle
        title="Dashboard"
        description="Tenant applications awaiting your decision and the progress of device provisioning."
        primaryActions={periodSelect}
      />
      <div className="space-y-6">
        <section
          className="space-y-3"
          aria-label="Tenant Applications"
        >
          <SectionHeading
            title="Tenant Applications"
            description="Enterprise applications to approve or reject."
          />
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <KpiTile
              label="Awaiting Review"
              value={count("pending")}
              icon={ClipboardCheck}
              tone="warning"
            />
            <KpiTile
              label="More Info Needed"
              value={count("more_info")}
              icon={FileQuestion}
              tone="warning"
            />
            <KpiTile
              label="Approved"
              value={count("approved")}
              icon={CheckCircle2}
              tone="success"
            />
            <KpiTile
              label="Rejected"
              value={count("rejected")}
              icon={XCircle}
            />
          </div>
        </section>
        <section
          className="space-y-3"
          aria-label="Device Provisioning"
        >
          <SectionHeading
            title="Device Provisioning"
            description="Device requests from customers and where each one stands."
          />
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <KpiTile
              label="Device Requests"
              value={requests.length}
              icon={Cpu}
            />
            <KpiTile
              label="Pending Review"
              value={bucketCount("pending_review")}
              icon={Hourglass}
              tone="warning"
            />
            <KpiTile
              label="Approved Requests"
              value={bucketCount("approved")}
              icon={CheckCircle2}
              tone="success"
            />
            <KpiTile
              label="Rejected Requests"
              value={bucketCount("rejected")}
              icon={XCircle}
            />
          </div>
        </section>
        <div className="grid gap-6 lg:grid-cols-2">
          <ListCard
            title="Applications Awaiting Review"
            description="New enterprise applications waiting for a decision, oldest first."
            to="/tenants?tab=kyc-review"
          >
            {awaiting.length === 0
              ? <Empty>No applications are waiting for review in this period.</Empty>
              : (
                  <ul className="divide-y divide-border">
                    {awaiting.slice(
                      0,
                      5,
                    ).map(a => (
                      <li
                        key={a.id}
                        className="flex items-center gap-3 py-3"
                      >
                        <RowIcon icon={ClipboardCheck} />
                        <div className="min-w-0 flex-1">
                          <p
                            className="truncate text-sm font-medium"
                            title={a.organizationName}
                          >
                            {a.organizationName}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{`Submitted ${formatDayMonthYearTime(a.submittedAt ?? a.createdAt)}`}</p>
                        </div>
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="shrink-0"
                        >
                          <Link to={`/tenants/onboarding/${a.id}`}>Review</Link>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
          </ListCard>
          <ListCard
            title="Recent Device Requests"
            description="The latest device requests and their provisioning status."
            to={DEVICE_PROVISIONING_PATH}
          >
            {requests.length === 0
              ? <Empty>No device requests in this period.</Empty>
              : (
                  <ul className="divide-y divide-border">
                    {requests.slice(
                      0,
                      5,
                    ).map((r) => {
                      const label = REQUEST_LABEL[getStatusBucket(r.status)] ?? capitalize(r.status.replace(
                        /_/g,
                        " ",
                      ));
                      const name = r.organisationName || "Unknown tenant";
                      return (
                        <li
                          key={r.id}
                          className="flex items-center gap-3 py-3"
                        >
                          <RowIcon icon={Cpu} />
                          <div className="min-w-0 flex-1">
                            <p
                              className="truncate text-sm font-medium"
                              title={name}
                            >
                              {name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {`${r.quantity ?? 1} × ${[
                                r.manufacturer,
                                r.model,
                              ].filter(Boolean).join(" ") || "-"} · ${formatDayMonthYearTime(r.createdAt)}`}
                            </p>
                          </div>
                          <Badge
                            variant="outline"
                            className={`shrink-0 ${statusToneClass(label)}`}
                          >
                            {label}
                          </Badge>
                        </li>
                      );
                    })}
                  </ul>
                )}
          </ListCard>
        </div>
      </div>
    </>
  );
}

/**
 * The back-office personas' dashboard (the design's `/platform/back-office`):
 * the Customer Support Partner's tickets and tenants, or Order Management's
 * applications and device provisioning. PDF page 8.
 */
export default function BackOfficeDashboard() {
  const { access } = useBackOfficeTickets();
  const [
    period,
    setPeriod,
  ] = useState<DashboardPeriod>("overall");
  const periodSelect = (
    <PeriodSelect
      value={period}
      onChange={setPeriod}
      inline
    />
  );
  return access.isCsp
    ? (
        <CustomerSupportDashboard
          period={period}
          periodSelect={periodSelect}
        />
      )
    : (
        <OrderManagementDashboard
          period={period}
          periodSelect={periodSelect}
        />
      );
}
