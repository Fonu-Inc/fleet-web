import type { ViolationType } from "@truckmoov/api/fleet";
import type { ViolationsPeriod } from "@/features/fleet/components/ui/violations/violationsUi";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { useViolations } from "@truckmoov/api/fleet";
import {
  Repeat, ShieldAlert, TriangleAlert, Truck,
} from "lucide-react";
import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { Skeleton } from "@/components/shadcn/skeleton";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { VehicleViolationsTab } from "@/features/fleet/components/ui/violations/VehicleViolationsTab";
import { ViolationEventsTab } from "@/features/fleet/components/ui/violations/ViolationEventsTab";
import { ViolationRulesTab } from "@/features/fleet/components/ui/violations/ViolationRulesTab";
import { ViolationsPeriodSelect } from "@/features/fleet/components/ui/violations/ViolationsPeriodSelect";
import {
  CARD_CLASS, isViolationsPeriod, isViolationType, severeCount, violationsPeriodLabel, violationsPeriodQuery, violationTypeLabel,
} from "@/features/fleet/components/ui/violations/violationsUi";
import { PageHeader } from "@/shared/components/layout/PageHeader";

const TAB_TRIGGER_CLASS = "inline-flex items-center justify-center whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium ring-offset-background transition-all duration-150 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-primary hover:text-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";
const TAB_CONTENT_CLASS = "ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

const TABS = [
  "rules",
  "vehicles",
  "events",
] as const;
type Tab = (typeof TABS)[number];

function Kpi({
  icon: Icon, label, value, hint, tint,
}: {
  icon: React.ElementType; label: string; value: string | null; hint?: string; tint: "primary" | "destructive" | "warning" | "accent";
}) {
  const chip = {
    primary: "bg-primary/10",
    destructive: "bg-destructive/10",
    warning: "bg-warning/10",
    accent: "bg-accent/10",
  }[tint];
  const icon = {
    primary: "text-primary",
    destructive: "text-destructive",
    warning: "text-warning",
    accent: "text-accent",
  }[tint];
  return (
    <div className={CARD_CLASS}>
      <div className="p-4">
        <div className="flex items-center gap-3">
          <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${chip} shrink-0`}>
            <Icon className={`h-5 w-5 ${icon}`} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">{label}</p>
            {value === null
              ? <Skeleton className="mt-1 h-7 w-12" />
              : <p className="text-xl font-bold mt-1 truncate">{value}</p>}
            {hint && value !== null && <p className="text-xs text-muted-foreground mt-0.5 truncate">{hint}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** `/fleet/violations` — the design app's Violations tab. */
export default function VehicleViolationsPage() {
  const individual = useIsOwnerOperatorAccount();
  const [
    params,
    setParams,
  ] = useSearchParams();
  const rawTab = params.get("tab");
  const tab: Tab = TABS.includes(rawTab as Tab) ? rawTab as Tab : "rules";
  const rawPeriod = params.get("period");
  const period: ViolationsPeriod = isViolationsPeriod(rawPeriod) ? rawPeriod : "last30days";
  const vehicleId = params.get("vehicle") || undefined;
  const rawType = params.get("type");
  const type: ViolationType | undefined = isViolationType(rawType) ? rawType : undefined;

  const update = (patch: Record<string, string | undefined>) => setParams(
    (prev) => {
      const next = new URLSearchParams(prev);
      for (const [
        k,
        v,
      ] of Object.entries(patch)) {
        if (v) {
          next.set(
            k,
            v,
          );
        }
        else {
          next.delete(k);
        }
      }
      return next;
    },
    { replace: true },
  );
  const setTab = (v: string) => update({ tab: v === "rules" ? undefined : v });
  const setPeriod = (v: ViolationsPeriod) => update({ period: v === "last30days" ? undefined : v });
  const viewEvents = (id: string, t?: ViolationType) => update({
    tab: "events",
    vehicle: id,
    type: t,
  });

  const periodQuery = useMemo(
    () => ({
      entity: "vehicles" as const,
      ...violationsPeriodQuery(period),
    }),
    [period],
  );
  // Counts and per-vehicle rows only; the events tab pages its own rows.
  const violationsQuery = useViolations({
    ...periodQuery,
    limit: 1,
  });

  const summary = violationsQuery.data?.data;
  const subjects = useMemo(
    () => summary?.subjects ?? [],
    [summary?.subjects],
  );

  const bySeverity = summary?.bySeverity ?? subjects.reduce(
    (acc, sub) => ({
      low: acc.low + sub.bySeverity.low,
      medium: acc.medium + sub.bySeverity.medium,
      high: acc.high + sub.bySeverity.high,
      critical: acc.critical + sub.bySeverity.critical,
    }),
    {
      low: 0, medium: 0, high: 0, critical: 0,
    },
  );
  const filteredVehicle = vehicleId ? subjects.find(sub => sub.subjectId === vehicleId) : undefined;
  const vehicleLabel = filteredVehicle
    ? [
        filteredVehicle.name,
        filteredVehicle.plate,
      ].filter(Boolean).join(" · ") || "Selected vehicle"
    : "Selected vehicle";
  const eventsQuery = useMemo(
    () => ({
      ...periodQuery,
      vehicleId,
      type,
    }),
    [
      periodQuery,
      vehicleId,
      type,
    ],
  );

  const loading = violationsQuery.isLoading;
  const queryState = {
    isLoading: loading,
    isError: violationsQuery.isError,
    onRetry: () => void violationsQuery.refetch(),
  };

  return (
    <>
      <PageHeader
        title="Vehicle Violations"
        description={individual ? "Recorded driving incidents on your vehicles and their current status." : "Recorded driving incidents, affected Drivers, and their current status."}
        actions={(
          <ViolationsPeriodSelect
            value={period}
            onChange={setPeriod}
          />
        )}
      />
      <div className="mt-3 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
        <div className="space-y-6">
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi
              icon={TriangleAlert}
              label="Total Violations"
              value={loading ? null : `${summary?.total ?? 0}`}
              tint="primary"
            />
            <Kpi
              icon={ShieldAlert}
              label="High & Critical"
              value={loading ? null : `${severeCount(bySeverity)}`}
              hint={`${bySeverity.critical} critical · ${bySeverity.high} high · ${bySeverity.medium + bySeverity.low} lower`}
              tint="destructive"
            />
            <Kpi
              icon={Truck}
              label="Vehicles With Violations"
              value={loading ? null : `${summary?.subjectsWithViolations ?? 0}`}
              tint="warning"
            />
            <Kpi
              icon={Repeat}
              label="Repeat Offenders"
              value={loading ? null : `${summary?.repeatOffenders ?? 0}`}
              tint="accent"
            />
          </div>

          <TabsPrimitive.Root
            value={tab}
            onValueChange={setTab}
          >
            <TabsPrimitive.List className="inline-flex items-center justify-center rounded-xl p-1 text-muted-foreground bg-muted/50 flex-wrap h-auto">
              <TabsPrimitive.Trigger
                value="rules"
                className={TAB_TRIGGER_CLASS}
              >
                Violation Rules
              </TabsPrimitive.Trigger>
              <TabsPrimitive.Trigger
                value="vehicles"
                className={TAB_TRIGGER_CLASS}
              >
                Vehicle Violations
              </TabsPrimitive.Trigger>
              <TabsPrimitive.Trigger
                value="events"
                className={TAB_TRIGGER_CLASS}
              >
                Violation Events
              </TabsPrimitive.Trigger>
            </TabsPrimitive.List>
            <TabsPrimitive.Content
              value="rules"
              className={`${TAB_CONTENT_CLASS} mt-4`}
            >
              <ViolationRulesTab entity="vehicles" />
            </TabsPrimitive.Content>
            <TabsPrimitive.Content
              value="vehicles"
              className={`${TAB_CONTENT_CLASS} space-y-6 mt-4`}
            >
              <VehicleViolationsTab
                subjects={subjects}
                periodLabel={violationsPeriodLabel(period)}
                onViewEvents={viewEvents}
                {...queryState}
              />
            </TabsPrimitive.Content>
            <TabsPrimitive.Content
              value="events"
              className={`${TAB_CONTENT_CLASS} mt-4`}
            >
              <ViolationEventsTab
                query={eventsQuery}
                description={`Individual incidents that met an active violation rule · ${violationsPeriodLabel(period)}`}
                typeFilter={{
                  value: type ?? "all",
                  onChange: v => update({ type: v === "all" ? undefined : v }),
                }}
                filterChips={[
                  ...(vehicleId
                    ? [
                        {
                          key: "vehicle",
                          label: `Vehicle: ${vehicleLabel}`,
                          onClear: () => update({ vehicle: undefined }),
                        },
                      ]
                    : []),
                  ...(type
                    ? [
                        {
                          key: "type",
                          label: `Type: ${violationTypeLabel(type)}`,
                          onClear: () => update({ type: undefined }),
                        },
                      ]
                    : []),
                ]}
              />
            </TabsPrimitive.Content>
          </TabsPrimitive.Root>
        </div>
      </div>
    </>
  );
}
