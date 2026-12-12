import type { ReportPeriod } from "@truckmoov/app-core/utils/time-utils";
import type { VehicleLabel } from "../ui/DashboardListCard";
import type {
  OverviewActivity, OverviewDriver, OverviewJob, OverviewVehicle,
} from "../ui/OverviewSections";
import type { WorkshopVehicle } from "../ui/VehicleStatusListCard";
import { useQuery } from "@tanstack/react-query";
import {
  getDevicesSummaryQueryOptions,
  getMaintenanceProfilesQueryOptions,
  getMaintenanceRecordsQueryOptions,
  getVehiclesQueryOptions,
  getVehiclesSummaryQueryOptions,
  useFleetOverview,
  useViolations,
} from "@truckmoov/api/fleet";
import {
  daysUntil,
  REPORT_PERIOD_OPTIONS,
  reportPeriodBounds,
} from "@truckmoov/app-core/utils/time-utils";
import { useFeatures } from "@truckmoov/reusables/hooks/useFeatures";
import {
  Activity, CalendarRange, Cpu, Package, Truck, Users,
} from "lucide-react";
import {
  useEffect, useMemo, useState,
} from "react";
import { toast } from "sonner";
import { StatCard } from "@/components/dashboard/StatCard";
import {
  Card, CardContent, CardHeader,
} from "@/components/shadcn/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ComplianceAlertsCard } from "../ui/ComplianceAlertsCard";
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

/** One shared feed size: the endpoint is the same for every role. */
const ACTIVITY_LIMIT = 8;
const OVERVIEW_ERROR_TOAST = "overview-load-error";

/** The violations cards list this many recent rows; their counts come from the whole period. */
const RECENT_VIOLATIONS = 5;
/** Profiles count as due within this many days (the backend's "due" window); records use the same. */
const DUE_WITHIN_DAYS = 14;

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
  const { isEnabled } = useFeatures();
  const on = {
    vehicles: isEnabled("vehicles"),
    jobs: isEnabled("dispatch_jobs"),
    drivers: isEnabled("drivers"),
    devices: isEnabled("devices"),
    maintenance: isEnabled("maintenance"),
    activity: isEnabled("activity_log"),
  };
  const [
    period,
    setPeriod,
  ] = useState<ReportPeriod>("overall");
  const bounds = useMemo(
    () => reportPeriodBounds(period),
    [period],
  );
  const periodLabel = period === "overall" || period === "allTime"
    ? null
    : REPORT_PERIOD_OPTIONS.find(p => p.value === period)?.label ?? null;

  // Jobs and activity follow the period; vehicle, driver and device counts are as of now.
  const {
    data, isLoading, isError, refetch,
  } = useFleetOverview(periodLabel ? bounds : undefined);
  const devicesSummary = useQuery({
    ...getDevicesSummaryQueryOptions(), enabled: on.devices,
  });
  const vehiclesSummary = useQuery({
    ...getVehiclesSummaryQueryOptions(), enabled: on.vehicles,
  });
  const driverViolations = useViolations(
    {
      entity: "drivers", ...bounds, limit: RECENT_VIOLATIONS,
    },
    !isOwnerOperator && on.drivers,
  );
  const vehicleViolations = useViolations(
    {
      entity: "vehicles", ...bounds, limit: RECENT_VIOLATIONS,
    },
    on.vehicles,
  );
  const maintenanceProfiles = useQuery({
    ...getMaintenanceProfilesQueryOptions(), enabled: on.maintenance,
  });
  const maintenanceRecords = useQuery({
    ...getMaintenanceRecordsQueryOptions(), enabled: on.maintenance,
  });
  // Name/plate lookups for the id-only rows (maintenance profiles and records).
  const vehicles = useQuery({
    ...getVehiclesQueryOptions(), enabled: on.vehicles || on.maintenance,
  });

  const overview = data?.data;

  useEffect(
    () => {
      if (!isError) {
        toast.dismiss(OVERVIEW_ERROR_TOAST);
        return;
      }
      toast.error(
        "Couldn't load the overview",
        {
          id: OVERVIEW_ERROR_TOAST,
          duration: Number.POSITIVE_INFINITY,
          description: "The fleet overview didn't respond.",
          action: {
            label: "Try again", onClick: () => void refetch(),
          },
        },
      );
    },
    [
      isError,
      refetch,
    ],
  );
  useEffect(() => () => {
    toast.dismiss(OVERVIEW_ERROR_TOAST);
  }, []);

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
  const vehicleLabel = (id: string | null): VehicleLabel => (id && vehicleById.get(id)) || {
    plate: "-", name: "-",
  };

  const {
    dueProfiles, overdueProfiles,
  } = useMemo(
    () => {
      const all = maintenanceProfiles.data?.data ?? [];
      const byDueDate = (a: { nextDueDate: string | null }, b: { nextDueDate: string | null }) =>
        (a.nextDueDate ?? "9999").localeCompare(b.nextDueDate ?? "9999");
      return {
        dueProfiles: all.filter(p => p.lifecycleStatus === "due").sort(byDueDate),
        overdueProfiles: all.filter(p => p.lifecycleStatus === "overdue").sort(byDueDate),
      };
    },
    [maintenanceProfiles.data],
  );

  // Same rule as the Overdue tile on /fleet/maintenance: scheduled and past its date.
  const {
    dueRecords, overdueRecords,
  } = useMemo(
    () => {
      const scheduled = (maintenanceRecords.data?.data ?? [])
        .filter(r => r.status === "scheduled" && daysUntil(r.scheduledDate) !== null)
        .sort((a, b) => (a.scheduledDate ?? "").localeCompare(b.scheduledDate ?? ""));
      return {
        dueRecords: scheduled.filter((r) => {
          const days = daysUntil(r.scheduledDate)!;
          return days >= 0 && days <= DUE_WITHIN_DAYS;
        }),
        overdueRecords: scheduled.filter(r => daysUntil(r.scheduledDate)! < 0),
      };
    },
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
      return overview.jobs.items.map(j => ({
        id: j.id,
        reference: j.reference,
        status: j.status,
        pickup_address: j.pickupAddress,
        delivery_address: j.dropoffAddress,
        amount_ngn: j.amountNgn,
        created_at: j.createdAt,
        pickup_start: j.pickupStart,
      }));
    },
    [overview],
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
      // Owner-operators have no jobs or drivers pages, so only vehicle events apply.
      return overview.recentActivity.filter(a => !isOwnerOperator || a.entityType === "vehicle").map(a => ({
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
      isOwnerOperator,
    ],
  );

  const violationState = (q: typeof driverViolations) => ({
    summary: q.data?.data,
    periodLabel,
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
          {on.vehicles && (
            <StatCard
              title="Total Vehicles"
              value={overview?.cards.totalVehiclesInService ?? "-"}
              loading={isLoading}
              icon={Truck}
            />
          )}
          {isOwnerOperator
            ? on.vehicles && (
              <StatCard
                title="Active Vehicles"
                value={vehiclesSummary.isError ? "-" : (vehiclesSummary.data?.data.active ?? 0)}
                loading={vehiclesSummary.isLoading}
                icon={Activity}
              />
            )
            : (
                <>
                  {on.jobs && (
                    <StatCard
                      title={periodLabel ? `Jobs · ${periodLabel}` : "Total Jobs"}
                      value={overview?.cards.jobsAvailable ? overview.cards.totalJobs : "-"}
                      loading={isLoading}
                      icon={Package}
                    />
                  )}
                  {on.drivers && (
                    <StatCard
                      title="Total Drivers"
                      value={overview?.cards.totalDrivers ?? "-"}
                      loading={isLoading}
                      icon={Users}
                    />
                  )}
                </>
              )}
          {on.devices && (
            <StatCard
              title="Total Devices"
              value={devicesSummary.isError ? "-" : ((devicesSummary.data?.data.total ?? 0) - (devicesSummary.data?.data.decommissioned ?? 0))}
              loading={devicesSummary.isLoading}
              icon={Cpu}
            />
          )}
        </div>

        {!on.activity
          ? null
          : isLoading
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
              : null}

        <div className="space-y-6">
          {!isOwnerOperator && on.drivers && (
            <ViolationsCard
              mode="driver"
              {...violationState(driverViolations)}
            />
          )}
          {on.vehicles && (
            <ViolationsCard
              mode="vehicle"
              {...violationState(vehicleViolations)}
            />
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            {on.maintenance && (
              <MaintenanceListCard
                variant="due"
                profiles={dueProfiles}
                records={dueRecords}
                {...maintenanceProfilesState}
                isLoading={maintenanceProfiles.isLoading || maintenanceRecords.isLoading}
                isError={maintenanceProfiles.isError || maintenanceRecords.isError}
                onRetry={() => {
                  void maintenanceProfiles.refetch();
                  void maintenanceRecords.refetch();
                }}
              />
            )}
            {on.maintenance && (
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
            )}
            {on.vehicles && (
              <VehiclesInOperationCard
                vehicles={overview?.vehiclesInOperation?.items ?? []}
                vehicleLabel={vehicleLabel}
                isLoading={isLoading}
                isError={!isLoading && (isError || !overview)}
                onRetry={() => refetch()}
                individual={isOwnerOperator}
              />
            )}
            {on.maintenance && (
              <VehiclesInMaintenanceCard
                vehicles={workshopVehicles}
                vehicleLabel={vehicleLabel}
                isLoading={vehicles.isLoading}
                isError={vehicles.isError}
                onRetry={() => vehicles.refetch()}
              />
            )}
            {isOwnerOperator && on.vehicles && <ComplianceAlertsCard />}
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
            {!isOwnerOperator && on.jobs && (
              <JobsOverviewCard
                jobs={overviewJobs}
                jobsHref="/jobs"
                unavailable={!overview.cards.jobsAvailable}
              />
            )}

            {/* The design gives owner-operators My Vehicles at full width. */}
            {isOwnerOperator
              ? on.vehicles && (
                <VehiclesOverviewCard
                  vehicles={overviewVehicles}
                  vehiclesHref="/fleet"
                />
              )
              : (on.vehicles || on.drivers) && (
                  <div className="grid gap-6 lg:grid-cols-2">
                    {on.vehicles && (
                      <VehiclesOverviewCard
                        vehicles={overviewVehicles}
                        vehiclesHref="/fleet"
                      />
                    )}
                    {on.drivers && (
                      <DriversOverviewCard
                        drivers={overviewDrivers}
                        driversHref="/drivers"
                      />
                    )}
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
        : "Your fleet's jobs, vehicles, drivers, violations and maintenance at a glance."}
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
