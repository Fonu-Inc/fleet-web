import type { LucideIcon } from "lucide-react";
import { formatDayMonthTime12 } from "@truckmoov/app-core/utils/time-utils";
import {
  Activity,
  ArrowRight,
  ChevronRight,
  Clock,
  MapPin,
  MessageSquare,
  Package,
  ShieldAlert,
  Truck,
  Users,
} from "lucide-react";
import { Link } from "react-router";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import { DriverAvatar } from "@/shared/components/ui/DriverAvatar";
import {
  SLEEK_HEADER, SLEEK_TITLE, SleekCard,
} from "./DashboardListCard";
import { EmptyState } from "./EmptyState";

/* ── Fleet utilization ─────────────────────────────────────────── */

export function FleetUtilizationCard({
  data,
  vehiclesHref,
}: {
  data: {
    region: string; utilization: number;
  }[];
  vehiclesHref: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="h-5 w-5 text-primary" />
            Fleet Utilization
          </CardTitle>
          <CardDescription>Vehicles in-use vs idle by region</CardDescription>
        </div>
        <Button
          asChild
          variant="outline"
          size="sm"
        >
          <Link to={vehiclesHref}>
            View vehicles
            <ArrowRight className="h-4 w-4 ml-1" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer
          width="100%"
          height={260}
        >
          <BarChart
            data={data}
            layout="vertical"
            margin={{
              left: 8, right: 8,
            }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="hsl(var(--border))"
              horizontal={false}
            />
            <XAxis
              type="number"
              domain={[
                0,
                100,
              ]}
              tick={{ fontSize: 11 }}
              stroke="hsl(var(--muted-foreground))"
            />
            <YAxis
              type="category"
              dataKey="region"
              tick={{ fontSize: 11 }}
              width={90}
              stroke="hsl(var(--muted-foreground))"
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12,
              }}
              formatter={(v: number) => [
                `${v}%`,
                "Utilization",
              ]}
            />
            <Bar
              dataKey="utilization"
              radius={[
                0,
                4,
                4,
                0,
              ]}
            >
              {data.map((r, i) => (
                <Cell
                  key={i}
                  fill={r.utilization >= 75 ? "hsl(var(--success))" : r.utilization >= 50 ? "hsl(var(--primary))" : "hsl(var(--warning))"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

/* ── Jobs ──────────────────────────────────────────────────────── */

export type OverviewJob = {
  id: string;
  reference: string;
  status: string;
  pickup_address?: string | null;
  delivery_address?: string | null;
  amount_ngn?: number | null;
  created_at?: string | null;
  /** Planned pickup start; the card falls back to created_at, labelled "Created". */
  pickup_start?: string | null;
};

const IN_PROGRESS_JOB_STATUSES = new Set([
  "en-route",
  "en_route",
  "arrived",
  "arrived_pickup",
  "arrived_dropoff",
  "loaded",
  "in_progress",
]);

function statusVariant(status: string): "default" | "secondary" | "outline" | "destructive" {
  const s = (status || "").toLowerCase();
  if (s === "delivered" || s === "completed")
    return "default";
  if (IN_PROGRESS_JOB_STATUSES.has(s))
    return "secondary";
  if (s === "cancelled")
    return "destructive";
  return "outline";
}

/** Dispatch statuses (created, assigned, en-route, arrived, loaded, delivered, cancelled) in the design app's wording. */
function jobStatusLabel(status: string) {
  const s = (status || "").toLowerCase();
  if (!s || s === "created")
    return "unassigned";
  if (IN_PROGRESS_JOB_STATUSES.has(s))
    return "in progress";
  return s.replace(
    /[_-]/g,
    " ",
  );
}

/** The design app's vehicle availability (`O4e`). */
function vehicleStatusLabel(status: string) {
  const s = (status || "").toLowerCase().replace(
    /[\s-]/g,
    "_",
  );
  if ([
    "active",
    "on_trip",
    "on_route",
    "in_transit",
    "on_job",
    "busy",
    "loading",
    "moving",
  ].includes(s)) {
    return "Active";
  }
  if ([
    "maintenance",
    "in_maintenance",
    "repair",
    "in_repair",
    "servicing",
  ].includes(s)) {
    return "In Maintenance";
  }
  if ([
    "inactive",
    "offline",
    "disabled",
    "suspended",
    "retired",
  ].includes(s)) {
    return "Inactive";
  }
  if (s === "decommissioned")
    return "Decommissioned";
  return s ? s.charAt(0).toUpperCase() + s.slice(1).replace(
    /_/g,
    " ",
  ) : "-";
}

/** The design app's driver availability (`R4e`). */
function driverStatusLabel(status: string) {
  const s = (status || "").toLowerCase().replace(
    /[\s-]/g,
    "_",
  );
  if ([
    "active",
    "on_trip",
    "on_job",
    "busy",
    "driving",
    "on_duty",
  ].includes(s)) {
    return "Active";
  }
  if ([
    "suspended",
    "blocked",
    "banned",
  ].includes(s)) {
    return "Suspended";
  }
  if ([
    "offline",
    "inactive",
    "off_duty",
    "unavailable",
  ].includes(s)) {
    return "Offline";
  }
  return "Available";
}

/** Shared header for the overview's icon-title cards (Jobs, My Vehicles, My Drivers). */
function OverviewCardHeader({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
  className = SLEEK_HEADER,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel: string;
  actionHref: string;
  /** Jobs keeps a single row; My Vehicles / My Drivers stack on mobile. */
  className?: string;
}) {
  return (
    <div className={className}>
      <div>
        <h3 className={`${SLEEK_TITLE} flex items-center gap-2`}>
          <Icon className="h-5 w-5 text-primary" />
          {title}
        </h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Button
        asChild
        variant="outline"
        size="sm"
      >
        <Link to={actionHref}>
          {actionLabel}
          <ArrowRight className="h-4 w-4 ml-1" />
        </Link>
      </Button>
    </div>
  );
}

export function JobsOverviewCard({
  jobs,
  jobsHref,
  unavailable = false,
}: {
  jobs: OverviewJob[];
  jobsHref: string;
  /** Dispatch could not be read, so an empty list would be false. */
  unavailable?: boolean;
}) {
  return (
    <SleekCard>
      <OverviewCardHeader
        icon={Package}
        title="Jobs"
        description="Jobs created recently and their delivery progress"
        actionLabel="View All Jobs"
        actionHref={jobsHref}
        className="p-6 pb-4 flex flex-row items-start justify-between gap-3 space-y-0"
      />
      <div className="p-6 pt-0">
        {unavailable || jobs.length === 0
          ? (
              <EmptyState
                icon={Package}
                title={unavailable ? "Jobs couldn't be loaded" : "No jobs yet"}
                description={unavailable ? "Dispatch didn't respond. Refresh the page to try again." : "Jobs created will appear here."}
              />
            )
          : (
              <div className="space-y-2">
                {jobs.slice(
                  0,
                  8,
                ).map(job => (
                  <div
                    key={job.id}
                    className="flex items-center justify-between rounded-lg border border-border p-3 transition-colors hover:bg-secondary/30"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <MapPin className="h-4 w-4 shrink-0 text-primary" />
                        <span className="font-medium text-sm truncate">
                          {job.pickup_address?.split(",")[0] || "Pickup"}
                          {" → "}
                          {job.delivery_address?.split(",")[0] || "Delivery"}
                        </span>
                        <Badge
                          variant={statusVariant(job.status)}
                          className="rounded-full px-2.5 shrink-0"
                        >
                          {jobStatusLabel(job.status)}
                        </Badge>
                      </div>
                      <p className="pl-6 text-xs text-muted-foreground">{`Job ID: ${job.reference || "-"}`}</p>
                    </div>
                    <div className="text-right shrink-0 ml-4">
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{job.pickup_start ? "Start Date" : "Created"}</p>
                      <p className="font-medium text-sm">
                        {formatDayMonthTime12(
                          job.pickup_start || job.created_at,
                          "-",
                        )}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
      </div>
    </SleekCard>
  );
}

/* ── Vehicles ──────────────────────────────────────────────────── */

export type OverviewVehicle = {
  id: string;
  registration_number: string;
  make?: string | null;
  model?: string | null;
  year?: number | string | null;
  status: string;
};

export function VehiclesOverviewCard({
  vehicles,
  vehiclesHref,
}: {
  vehicles: OverviewVehicle[];
  vehiclesHref: string;
}) {
  return (
    <SleekCard className="min-w-0">
      <OverviewCardHeader
        icon={Truck}
        title="My Vehicles"
        description="Vehicles on your account and their current status"
        actionLabel="View vehicles"
        actionHref={vehiclesHref}
      />
      <div className="p-6 pt-0">
        {vehicles.length === 0
          ? (
              <EmptyState
                icon={Truck}
                title="No vehicles registered"
                description="Your vehicles will appear here once registered."
              />
            )
          : (
              <div className="space-y-3">
                {vehicles.slice(
                  0,
                  6,
                ).map((v) => {
                  const status = vehicleStatusLabel(v.status);
                  return (
                    <Link
                      key={v.id}
                      to={vehiclesHref}
                      className="flex flex-col items-start justify-between gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-secondary/30 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                          <Truck className="h-4 w-4 text-primary" />
                        </div>
                        <div className="space-y-1 min-w-0">
                          <p className="font-medium text-sm break-words sm:truncate">
                            {[
                              v.make,
                              v.model,
                            ].filter(Boolean).join(" ") || "-"}
                          </p>
                          <p className="text-xs text-muted-foreground break-words sm:truncate">{v.registration_number}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge
                          variant={status === "Active" ? "default" : "secondary"}
                          className="rounded-full px-2.5"
                        >
                          {status}
                        </Badge>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
      </div>
    </SleekCard>
  );
}

/* ── Drivers ───────────────────────────────────────────────────── */

export type OverviewDriver = {
  id: string;
  name: string;
  phone?: string | null;
  licenseNumber?: string | null;
  status: string;
  score: number;
};

export function DriversOverviewCard({
  drivers,
  driversHref,
}: {
  drivers: OverviewDriver[];
  driversHref: string;
}) {
  return (
    <SleekCard className="min-w-0">
      <OverviewCardHeader
        icon={Users}
        title="My Drivers"
        description="Drivers on your account and their current availability"
        actionLabel="View All Drivers"
        actionHref={driversHref}
      />
      <div className="p-6 pt-0">
        {drivers.length === 0
          ? (
              <EmptyState
                icon={Users}
                title="No drivers yet"
                description="Drivers added to your account will appear here."
              />
            )
          : (
              <div className="space-y-3">
                {drivers.slice(
                  0,
                  6,
                ).map((d) => {
                  const status = driverStatusLabel(d.status);
                  return (
                    <Link
                      key={d.id}
                      to={driversHref}
                      className="flex flex-col items-start justify-between gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-secondary/30 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <DriverAvatar name={d.name} />
                        <div className="space-y-0.5 min-w-0">
                          <p className="font-medium text-sm break-words sm:truncate">{d.name}</p>
                          <p className="text-xs text-muted-foreground break-words sm:truncate">{d.phone || "-"}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge
                          variant={status === "Active" || status === "Available" ? "default" : "secondary"}
                          className="rounded-full px-2.5"
                        >
                          {status}
                        </Badge>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
      </div>
    </SleekCard>
  );
}

/* ── Recent alerts ─────────────────────────────────────────────── */

export type OverviewAlert = {
  id: string;
  title: string;
  description?: string;
  severity?: "critical" | "warning" | "info";
  time: string;
};

export function RecentAlertsCard({
  alerts,
  total,
  thresholdHours,
  alertsHref,
}: {
  alerts: OverviewAlert[];
  /** All alerts in the window, not just the rows shown. */
  total: number;
  thresholdHours: number;
  alertsHref: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-5 w-5 text-primary" />
            Recent Alerts
          </CardTitle>
          <CardDescription>
            {`${total} alert${total === 1 ? "" : "s"} in the last ${thresholdHours} hour${thresholdHours === 1 ? "" : "s"}`}
          </CardDescription>
        </div>
        <Button
          asChild
          variant="outline"
          size="sm"
        >
          <Link to={alertsHref}>
            View all
            <ArrowRight className="h-4 w-4 ml-1" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {alerts.length === 0
          ? (
              <p className="text-sm text-muted-foreground">No alerts right now.</p>
            )
          : (
              alerts.map(a => (
                <div
                  key={a.id}
                  className="flex items-start justify-between gap-3 rounded-xl border p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{a.title}</p>
                    {a.description && (
                      <p className="text-xs text-muted-foreground truncate">{a.description}</p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <Badge variant={a.severity === "critical" ? "destructive" : a.severity === "warning" ? "secondary" : "outline"}>
                      {a.severity ?? "info"}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{a.time}</span>
                  </div>
                </div>
              ))
            )}
      </CardContent>
    </Card>
  );
}

/* ── Recent activity ───────────────────────────────────────────── */

export type OverviewActivity = {
  id: string;
  title: string;
  description?: string;
  time: string;
  /** Opens the alert details dialog. */
  alertId?: string;
  /** The record the row is about. */
  href?: string;
};

const ACTIVITY_ROW = "flex items-start gap-3 rounded-lg border border-border p-3";
const ACTIVITY_LINK = `${ACTIVITY_ROW} w-full text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`;

function ActivityRowBody({ item }: { item: OverviewActivity }) {
  return (
    <>
      <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${item.alertId ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}>
        {item.alertId ? <ShieldAlert className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm truncate">{item.title}</p>
        {item.description && <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>}
      </div>
      <span className="text-xs text-muted-foreground shrink-0">{item.time}</span>
    </>
  );
}

export function RecentActivityCard({
  items,
  description = "Latest events across jobs, vehicles and drivers",
  onRetry,
  onOpenAlert,
}: {
  items: OverviewActivity[];
  description?: string;
  /** Set when the feed could not be loaded. */
  onRetry?: () => void;
  onOpenAlert?: (alertId: string) => void;
}) {
  return (
    <SleekCard>
      <div className="flex flex-col space-y-1.5 p-6 pb-4">
        <h3 className={`${SLEEK_TITLE} flex items-center gap-2`}>
          <Activity className="h-5 w-5 text-primary" />
          Recent Activity
        </h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="p-6 pt-0">
        {onRetry
          ? (
              <EmptyState
                icon={Activity}
                title="Couldn't load activity"
                description="Something went wrong loading your recent activity."
                actionLabel="Try again"
                onAction={onRetry}
              />
            )
          : items.length === 0
            ? (
                <EmptyState
                  icon={Activity}
                  title="No activity yet"
                  description="Account activity will show up here."
                />
              )
            : (
                <div className="space-y-3">
                  {items.map((a) => {
                    if (a.alertId && onOpenAlert) {
                      const alertId = a.alertId;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          className={ACTIVITY_LINK}
                          onClick={() => onOpenAlert(alertId)}
                        >
                          <ActivityRowBody item={a} />
                        </button>
                      );
                    }
                    if (a.href) {
                      return (
                        <Link
                          key={a.id}
                          to={a.href}
                          className={ACTIVITY_LINK}
                        >
                          <ActivityRowBody item={a} />
                        </Link>
                      );
                    }
                    return (
                      <div
                        key={a.id}
                        className={ACTIVITY_ROW}
                      >
                        <ActivityRowBody item={a} />
                      </div>
                    );
                  })}
                </div>
              )}
      </div>
    </SleekCard>
  );
}

/* ── Recent chats ──────────────────────────────────────────────── */

export type OverviewChat = {
  id: string;
  name: string;
  channel: string;
  preview: string;
  time: string;
  unread: number;
};

export function RecentChatsCard({
  chats,
  inboxHref = "/inbox",
}: {
  chats: OverviewChat[];
  inboxHref?: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquare className="h-5 w-5 text-primary" />
            Recent Chats
          </CardTitle>
          <CardDescription>Latest driver and partner conversations</CardDescription>
        </div>
        <Button
          asChild
          variant="outline"
          size="sm"
        >
          <Link to={inboxHref}>
            Open inbox
            <ArrowRight className="h-4 w-4 ml-1" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {chats.map(c => (
            <Link
              key={c.id}
              to={inboxHref}
              className="flex items-start justify-between gap-3 rounded-lg border border-border p-3 hover:bg-muted/50 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium truncate">{c.name}</p>
                  <Badge
                    variant="outline"
                    className="text-[10px] px-1.5"
                  >
                    {c.channel}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground truncate mt-0.5">{c.preview}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[11px] text-muted-foreground">{c.time}</p>
                {c.unread > 0 && (
                  <Badge className="mt-1 h-5 px-1.5 text-[10px]">
                    {c.unread}
                    {" new"}
                  </Badge>
                )}
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
