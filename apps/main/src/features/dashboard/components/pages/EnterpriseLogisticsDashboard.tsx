import type { ViolationSummary } from "@truckmoov/api/fleet";
import type { ReportPeriod } from "@truckmoov/app-core/utils/time-utils";
import type { VehicleLabel } from "../ui/DashboardListCard";
import type {
  OverviewActivity, OverviewDriver, OverviewJob, OverviewVehicle,
} from "../ui/OverviewSections";
import type { WorkshopVehicle } from "../ui/VehicleStatusListCard";
import {
  useDevicesSummary,
  useDrivers,
  useFleetOverview,
  useMaintenanceProfiles,
  useMaintenanceRecords,
  useVehicles,
  useVehiclesSummary,
  useViolations,
} from "@truckmoov/api/fleet";
import {
  daysUntil,
  getReportPeriodRange,
  isInReportPeriod,
  REPORT_PERIOD_OPTIONS,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Activity, CalendarRange, Cpu, Package, Truck, Users,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { StatCard } from "@/components/dashboard/StatCard";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { MaintenanceListCard } from "../ui/MaintenanceListCard";
import {
  DriversOverviewCard,
  JobsOverviewCard,

  RecentActivityCard,
  VehiclesOverviewCard,
} from "../ui/OverviewSections";
import { QuickActionsCard } from "../ui/QuickActionsCard";
import {
  VehiclesInMaintenanceCard, VehiclesInOperationCard,
} from "../ui/VehicleStatusListCard";
import { ViolationsCard } from "../ui/ViolationsCard";

/** `/fleet/violations` looks back at most 365 days. */
const MAX_VIOLATION_DAYS = 365;

/**
 * Days of violations to fetch so the report period is covered: from its start to today.
 * "Overall" / "All Time" take the API's maximum.
 */
function violationDaysFor(period: ReportPeriod) {
  const range = getReportPeriodRange(period);
  if (!range)
    return MAX_VIOLATION_DAYS;
  const days = Math.ceil((Date.now() - range.start.getTime()) / 86_400_000);
  return Math.min(
    MAX_VIOLATION_DAYS,
    Math.max(
      1,
      days,
    ),
  );
}

/**
 * The violation summary narrowed to the report period: `/fleet/violations` counts back from
 * today, so periods ending earlier (Yesterday, Last Week, …) are cut from its items here.
 *
 * ponytail: the API returns at most 500 items, so a period with more is undercounted; send
 * `from` / `to` to the endpoint once it takes a date range.
 */
function narrowViolations(summary: ViolationSummary | undefined, period: ReportPeriod, subjectOf: (v: ViolationSummary["items"][number]) => string | null): ViolationSummary | undefined {
  if (!summary)
    return undefined;
  const items = summary.items.filter(v => isInReportPeriod(
    v.occurredAt,
    period,
  ));
  const perSubject = new Map<string, number>();
  for (const v of items) {
    const id = subjectOf(v);
    if (id) {
      perSubject.set(
        id,
        (perSubject.get(id) ?? 0) + 1,
      );
    }
  }
  return {
    ...summary,
    items,
    total: items.length,
    criticalCount: items.filter(v => v.severity === "critical").length,
    subjectsWithViolations: perSubject.size,
    repeatOffenders: [...perSubject.values()].filter(n => n > 1).length,
  };
}

/** One shared feed size: the endpoint is the same for every role. */
const ACTIVITY_LIMIT = 8;

// shortcut: the drivers list caps a page at 100, so names past that show "-"; page through if tenants outgrow it.
const DRIVER_LOOKUP_LIMIT = 100;

const ACTIVITY_DESCRIPTIONS: Record<string, string> = {
  job: "A job was created or updated for your fleet.",
  vehicle: "This vehicle's status or location was updated.",
  driver: "This driver's details or availability were updated.",
  maintenance: "Maintenance activity was recorded for this vehicle.",
};

function activityDescription(entityType: string, action: string) {
  const type = entityType.toLowerCase();
  // The generic "…was updated" lines would misdescribe a removal.
  if (/delet|remov/i.test(action))
    return undefined;
  if (type === "job" && /complet|deliver/i.test(action))
    return "A job was completed and marked as delivered.";
  return ACTIVITY_DESCRIPTIONS[type];
}

/** "6 min ago", "1 hr ago", "3 hrs ago", "2 days ago". */
function timeAgo(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (Number.isNaN(minutes))
    return "-";
  if (minutes < 1)
    return "just now";
  if (minutes < 60)
    return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24)
    return `${hours} ${hours === 1 ? "hr" : "hrs"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}

export default function EnterpriseLogisticsDashboard() {
  const role = useAuthStore(s => s.user?.role);
  const isOwnerOperator = role === "OWNER_OPERATOR";
  const [
    period,
    setPeriod,
  ] = useState<ReportPeriod>("overall");
  const periodDays = violationDaysFor(period);

  const {
    data, isLoading, isError, refetch,
  } = useFleetOverview();
  const devicesSummary = useDevicesSummary();
  const vehiclesSummary = useVehiclesSummary();
  const driverViolations = useViolations({
    entity: "drivers", periodDays,
  });
  const vehicleViolations = useViolations({
    entity: "vehicles", periodDays,
  });
  const maintenanceProfiles = useMaintenanceProfiles();
  const maintenanceRecords = useMaintenanceRecords();
  // Name/plate lookups for the id-only rows (violations, maintenance profiles).
  const vehicles = useVehicles();
  const drivers = useDrivers({ params: { limit: DRIVER_LOOKUP_LIMIT } });

  const overview = data?.data;

  const vehicleById = useMemo(
    () => new Map((vehicles.data?.data ?? []).map((v) => {
      const plate = v.plateNumber || v.registrationNumber;
      return [
        v.id,
        {
          plate,
          name: [
            v.make,
            v.model,
          ].filter(Boolean).join(" ") || plate,
        },
      ];
    })),
    [vehicles.data],
  );
  const nameById = useMemo(
    () => new Map((drivers.data?.data ?? []).map(d => [
      d.id,
      d.name || `${d.firstName} ${d.lastName}`.trim(),
    ])),
    [drivers.data],
  );
  const vehicleLabel = (id: string | null): VehicleLabel => (id && vehicleById.get(id)) || {
    plate: "-", name: "-",
  };
  const vehiclePlate = (id: string | null) => vehicleLabel(id).plate;
  const driverName = (id: string | null) => (id && nameById.get(id)) || "-";

  const {
    dueProfiles, overdueProfiles,
  } = useMemo(
    () => {
      const all = maintenanceProfiles.data?.data ?? [];
      const byDueDate = (a: { nextDueDate: string | null }, b: { nextDueDate: string | null }) =>
        (a.nextDueDate ?? "9999").localeCompare(b.nextDueDate ?? "9999");
      return {
        dueProfiles: all.filter(p => p.lifecycleStatus === "due" || p.lifecycleStatus === "upcoming").sort(byDueDate),
        overdueProfiles: all.filter(p => p.lifecycleStatus === "overdue").sort(byDueDate),
      };
    },
    [maintenanceProfiles.data],
  );

  // Same rule as the Overdue tile on /fleet/maintenance: scheduled and past its date.
  const overdueRecords = useMemo(
    () => (maintenanceRecords.data?.data ?? [])
      .filter((r) => {
        const days = r.status === "scheduled" ? daysUntil(r.scheduledDate) : null;
        return days !== null && days < 0;
      })
      .sort((a, b) => (a.scheduledDate ?? "").localeCompare(b.scheduledDate ?? "")),
    [maintenanceRecords.data],
  );

  // Same source as In Maintenance on the Vehicles page: the vehicle's own status. One row per vehicle.
  const workshopVehicles = useMemo<WorkshopVehicle[]>(
    () => {
      const openRecord = new Map<string, NonNullable<WorkshopVehicle["record"]>>();
      for (const r of maintenanceRecords.data?.data ?? []) {
        if (r.status !== "in_progress" && r.status !== "scheduled")
          continue;
        const current = openRecord.get(r.vehicleId);
        if (!current || (r.status === "in_progress" && current.status !== "in_progress")) {
          openRecord.set(
            r.vehicleId,
            r,
          );
        }
      }
      return (vehicles.data?.data ?? [])
        .filter(v => v.status === "maintenance")
        .map(v => ({
          vehicleId: v.id,
          record: openRecord.get(v.id) ?? null,
        }));
    },
    [
      vehicles.data,
      maintenanceRecords.data,
    ],
  );

  const overviewJobs = useMemo<OverviewJob[]>(
    () => {
      if (!overview)
        return [];
      return overview.jobs.items.filter(j => isInReportPeriod(
        j.createdAt,
        period,
      )).map(j => ({
        id: j.id,
        reference: j.reference,
        status: j.status,
        pickup_address: j.pickupAddress,
        delivery_address: j.dropoffAddress,
        amount_ngn: j.amountNgn,
        created_at: j.createdAt,
      }));
    },
    [
      overview,
      period,
    ],
  );

  const overviewVehicles = useMemo<OverviewVehicle[]>(
    () => {
      if (!overview)
        return [];
      return overview.vehicles.items.map(v => ({
        id: v.id,
        registration_number: v.plateNumber,
        make: v.make,
        model: v.model,
        year: v.year,
        status: v.status,
      }));
    },
    [overview],
  );

  const overviewDrivers = useMemo<OverviewDriver[]>(
    () => {
      if (!overview)
        return [];
      return overview.drivers.items.map(d => ({
        id: d.id,
        name: d.name,
        phone: d.phone,
        licenseNumber: d.licenseNumber,
        status: d.status,
        score: d.performanceScore,
      }));
    },
    [overview],
  );

  const recentActivity = useMemo<OverviewActivity[]>(
    () => {
      if (!overview)
        return [];
      return overview.recentActivity.filter(a => isInReportPeriod(
        a.occurredAt,
        period,
        // Owner-operators have no jobs or drivers pages, so only vehicle events apply.
      ) && (!isOwnerOperator || a.entityType === "vehicle")).map(a => ({
        id: a.id,
        title: a.title || a.summary || a.action,
        description: a.description || activityDescription(
          a.entityType,
          a.action,
        ),
        time: timeAgo(a.occurredAt),
      }));
    },
    [
      overview,
      period,
      isOwnerOperator,
    ],
  );

  const violationState = (q: typeof driverViolations, subjectOf: (v: ViolationSummary["items"][number]) => string | null) => ({
    summary: narrowViolations(
      q.data?.data,
      period,
      subjectOf,
    ),
    driverName,
    vehiclePlate,
    isLoading: q.isLoading,
    isError: q.isError,
    onRetry: () => q.refetch(),
  });

  const maintenanceProfilesState = {
    vehicleLabel,
    isLoading: maintenanceProfiles.isLoading,
    isError: maintenanceProfiles.isError,
    onRetry: () => maintenanceProfiles.refetch(),
  };

  return (
    <>
      <OverviewHeader
        period={period}
        onPeriodChange={setPeriod}
        isOwnerOperator={isOwnerOperator}
      />
      <div className="space-y-6">
        <QuickActionsCard ownerOperator={isOwnerOperator} />

        <div className={isOwnerOperator ? "grid gap-4 md:grid-cols-3" : "grid gap-4 md:grid-cols-2 lg:grid-cols-4"}>
          <StatCard
            title="Total Vehicles"
            value={overview?.cards.totalVehicles ?? "-"}
            loading={isLoading}
            icon={Truck}
          />
          {isOwnerOperator
            ? (
                <StatCard
                  title="Active Vehicles"
                  value={vehiclesSummary.isError ? "-" : (vehiclesSummary.data?.data.active ?? 0)}
                  loading={vehiclesSummary.isLoading}
                  icon={Activity}
                />
              )
            : (
                <>
                  <StatCard
                    title="Total Jobs"
                    value={overview?.cards.totalJobs ?? "-"}
                    loading={isLoading}
                    icon={Package}
                  />
                  <StatCard
                    title="Total Drivers"
                    value={overview?.cards.totalDrivers ?? "-"}
                    loading={isLoading}
                    icon={Users}
                  />
                </>
              )}
          <StatCard
            title="Total Devices"
            value={devicesSummary.isError ? "-" : (devicesSummary.data?.data.total ?? 0)}
            loading={devicesSummary.isLoading}
            icon={Cpu}
          />
        </div>

        {isLoading
          ? <ListCardSkeleton rows={5} />
          : overview
            ? (
                <RecentActivityCard
                  items={recentActivity.slice(
                    0,
                    ACTIVITY_LIMIT,
                  )}
                  description={isOwnerOperator ? "Latest updates on your vehicles" : undefined}
                />
              )
            : <EnterpriseLogisticsDashboardError onRetry={() => refetch()} />}

        <div className="space-y-6">
          {!isOwnerOperator && (
            <ViolationsCard
              mode="driver"
              {...violationState(
                driverViolations,
                v => v.driverId,
              )}
            />
          )}
          <ViolationsCard
            mode="vehicle"
            {...violationState(
              vehicleViolations,
              v => v.vehicleId,
            )}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <MaintenanceListCard
              variant="due"
              profiles={dueProfiles}
              {...maintenanceProfilesState}
            />
            <MaintenanceListCard
              variant="overdue"
              profiles={overdueProfiles}
              records={overdueRecords}
              {...maintenanceProfilesState}
              isLoading={maintenanceProfiles.isLoading || maintenanceRecords.isLoading}
              isError={maintenanceProfiles.isError || maintenanceRecords.isError}
              onRetry={() => {
                void maintenanceProfiles.refetch();
                void maintenanceRecords.refetch();
              }}
            />
            <VehiclesInOperationCard
              vehicles={overview?.vehiclesInOperation?.items ?? []}
              vehicleLabel={vehicleLabel}
              isLoading={isLoading}
              isError={!isLoading && (isError || !overview)}
              onRetry={() => refetch()}
              individual={isOwnerOperator}
            />
            <VehiclesInMaintenanceCard
              vehicles={workshopVehicles}
              vehicleLabel={vehicleLabel}
              isLoading={vehicles.isLoading}
              isError={vehicles.isError}
              onRetry={() => vehicles.refetch()}
            />
          </div>
        </div>

        {isLoading && (
          <>
            <ListCardSkeleton rows={5} />
            <div className="grid gap-6 lg:grid-cols-2">
              <ListCardSkeleton rows={4} />
              <ListCardSkeleton rows={4} />
            </div>
          </>
        )}

        {overview && (
          <>
            {/* Owner-operators have no jobs or drivers pages to link to. */}
            {!isOwnerOperator && (
              <JobsOverviewCard
                jobs={overviewJobs}
                jobsHref="/jobs"
              />
            )}

            {/* The design gives owner-operators My Vehicles at full width. */}
            {isOwnerOperator
              ? (
                  <VehiclesOverviewCard
                    vehicles={overviewVehicles}
                    vehiclesHref="/fleet"
                  />
                )
              : (
                  <div className="grid gap-6 lg:grid-cols-2">
                    <VehiclesOverviewCard
                      vehicles={overviewVehicles}
                      vehiclesHref="/fleet"
                    />
                    <DriversOverviewCard
                      drivers={overviewDrivers}
                      driversHref="/drivers"
                    />
                  </div>
                )}
          </>
        )}
      </div>
    </>
  );
}

/**
 * The design app's page heading with the period filter in its action slot.
 * `/` sets `manualTitle` in sidebarNav, so the top bar leaves the title to this.
 */
function OverviewHeader({
  period, onPeriodChange, isOwnerOperator,
}: {
  period: ReportPeriod;
  onPeriodChange: (period: ReportPeriod) => void;
  isOwnerOperator: boolean;
}) {
  return (
    <PageHeader
      title="Overview"
      description={isOwnerOperator
        ? "Keep track of your vehicles, tracking devices, and recent activity."
        : "Enterprise-wide job monitoring & provider performance"}
      actions={(
        <div className="flex">
          <Select
            value={period}
            onValueChange={v => onPeriodChange(v as ReportPeriod)}
          >
            <SelectTrigger
              className="h-9 w-[160px] rounded-xl"
              aria-label="Report period"
            >
              <CalendarRange className="h-4 w-4 mr-2 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {REPORT_PERIOD_OPTIONS.map(p => (
                <SelectItem
                  key={p.value}
                  value={p.value}
                >
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    />
  );
}

function ListCardSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Card className="rounded-2xl surface-sleek">
      <CardHeader className="p-6 pb-4 space-y-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-64" />
      </CardHeader>
      <CardContent className="p-6 pt-0 space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton
            key={i}
            className="h-10 w-full"
          />
        ))}
      </CardContent>
    </Card>
  );
}

function EnterpriseLogisticsDashboardError({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="bg-card/50 border-border/50 border-l-2 border-l-destructive">
      <CardHeader>
        <CardTitle>Couldn't load the overview</CardTitle>
        <CardDescription>
          The fleet overview didn't respond. Check your connection and try again.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button onClick={onRetry}>Try again</Button>
      </CardContent>
    </Card>
  );
}
