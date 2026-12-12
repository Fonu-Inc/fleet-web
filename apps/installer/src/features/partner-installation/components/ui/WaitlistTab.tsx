import type { SystemInstallationJob } from "@truckmoov/api/auth";
import type { PartnerInstallationsQuery } from "@truckmoov/api/auth/device-partner";
import type { FilterValues } from "@/components/shadcn/table-toolbar";
import type { DateColumn } from "@/shared/components/ui/InstallationsTable";
import type { WaitlistJobStatus } from "@/shared/utils/installations";
import type { Installation } from "@/shared/utils/partnerDemoSeed";
import {
  keepPreviousData, useQuery,
} from "@tanstack/react-query";
import { getPublicFeaturesQueryOptions } from "@truckmoov/api/auth";
import {
  DEVICE_PARTNER_QUERY_KEY, partnerInstallationsQueryOptions,
} from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import {
  ClipboardList, Clock, Hourglass, TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { ExportButton } from "@/components/shadcn/export-button";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { InstallationDetailsDialog } from "@/features/partner-installation/components/ui/InstallationDetailsDialog";
import {
  allInstallations, modelIdsOf, rangeOf, selectOf,
} from "@/features/partner-installation/utils/installationQuery";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { InstallationsTable } from "@/shared/components/ui/InstallationsTable";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import {
  toInstallation, usePartnerStore,
} from "@/shared/stores/partnerStore";
import { matchesFilter } from "@/shared/utils/filters";
import {
  jobScheduleLabel, scheduledWithinWeek, waitlistJobStatus,
} from "@/shared/utils/installations";

const PAGE_SIZE = 8;

const DATE_COLUMNS: DateColumn[] = [
  {
    header: "Scheduled Date",
    value: jobScheduleLabel,
  },
  {
    header: "Date Created",
    value: j => formatDayMonthYearTime(j.createdAt),
  },
];

const WAIT_STATUSES: WaitlistJobStatus[] = [
  "Awaiting Assignment",
  "Requires Attention",
];

/**
 * Installation → Waitlist: jobs no installer holds yet. Every unassigned job is loaded, since
 * whether one needs attention depends on the partner's installers' service areas.
 */
export function WaitlistTab() {
  const installers = usePartnerStore(s => s.installers);
  const accountTypes = useQuery(getPublicFeaturesQueryOptions()).data?.data;
  const modelIds = modelIdsOf(usePartnerStore(s => s.models));
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const [
    page,
    setPage,
  ] = useState(1);
  const [
    viewing,
    setViewing,
  ] = useState<Installation | null>(null);

  const created = rangeOf(filters.createdDate);
  const query: PartnerInstallationsQuery = {
    status: "unassigned",
    search: search.trim() || undefined,
    tenantType: selectOf(filters.tenantType) as PartnerInstallationsQuery["tenantType"],
    createdFrom: created.from,
    createdTo: created.to,
    sort: "newest",
  };
  const load = (q: PartnerInstallationsQuery) => ({
    queryKey: [
      ...DEVICE_PARTNER_QUERY_KEY.installations(q),
      "all",
    ],
    queryFn: () => allInstallations(q),
    placeholderData: keepPreviousData,
  });
  const toRows = (jobs: SystemInstallationJob[] | undefined) => (jobs ?? []).map(j => toInstallation(
    j,
    modelIds,
  ));
  const waiting = toRows(useQuery(load({
    status: "unassigned", sort: "newest",
  })).data);
  const listed = useQuery(load(query));
  const counts = useQuery(partnerInstallationsQueryOptions({ limit: 1 })).data?.countsByStatus;

  const statusOf = (j: Installation) => waitlistJobStatus(
    j,
    installers,
  );
  const rows = toRows(listed.data).filter(j => matchesFilter(
    filters.wstatus,
    statusOf(j),
  ));
  const pages = Math.max(
    1,
    Math.ceil(rows.length / PAGE_SIZE),
  );
  const current = Math.min(
    page,
    pages,
  );
  const shown = rows.slice(
    (current - 1) * PAGE_SIZE,
    current * PAGE_SIZE,
  );
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          title="Total on Waitlist"
          value={counts?.unassigned ?? 0}
          icon={ClipboardList}
        />
        <KpiTile
          title="Awaiting Assignment"
          value={waiting.filter(j => statusOf(j) === "Awaiting Assignment").length}
          icon={Hourglass}
          variant="warning"
        />
        <KpiTile
          title="Requires Attention"
          value={waiting.filter(j => statusOf(j) === "Requires Attention").length}
          icon={TriangleAlert}
          variant="danger"
        />
        <KpiTile
          title="Scheduled Within 7 Days"
          value={waiting.filter(scheduledWithinWeek).length}
          icon={Clock}
        />
      </div>
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>Installation Waitlist</CardTitle>
              <CardDescription>Installations no installer holds yet, flagged when none of your active installers covers the state.</CardDescription>
            </div>
            <ExportButton
              rows={rows}
              filename="installation-waitlist"
              columns={[
                {
                  header: "Job Number",
                  accessor: j => j.jobNumber,
                },
                {
                  header: "Tenant",
                  accessor: j => j.customer,
                },
                {
                  header: "Tenant Type",
                  accessor: j => j.tenantType,
                },
                {
                  header: "Vehicles",
                  accessor: j => String(j.vehicleCount),
                },
                {
                  header: "Devices",
                  accessor: j => String(j.deviceCount),
                },
                {
                  header: "Status",
                  accessor: statusOf,
                },
                ...DATE_COLUMNS.map(c => ({
                  header: c.header,
                  accessor: c.value,
                })),
              ]}
            />
          </div>
          <TableToolbar
            search={search}
            onSearchChange={resetPage(setSearch)}
            searchPlaceholder="Search job number, customer or location…"
            filterEntity="installations"
            filterFields={[
              {
                key: "tenantType",
                label: "Tenant type",
                type: "select",
                options: [
                  {
                    value: "enterprise" as const,
                    label: "Enterprise",
                  },
                  {
                    value: "owner_operator" as const,
                    label: "Owner-Operator",
                  },
                ].filter(o => accountTypes?.[o.value] !== false),
              },
              {
                key: "wstatus",
                label: "Status",
                type: "select",
                options: WAIT_STATUSES.map(s => ({
                  value: s,
                  label: s,
                })),
              },
              {
                key: "createdDate",
                label: "Date created",
                type: "daterange",
              },
            ]}
            filterValues={filters}
            onFiltersApply={resetPage(setFilters)}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          <InstallationsTable
            jobs={shown}
            dateColumns={DATE_COLUMNS}
            showInstaller={false}
            statusLabel={statusOf}
            minWidth="min-w-[960px]"
            tenantWidth="max-w-[200px]"
            onView={setViewing}
            emptyText={listed.isLoading
              ? "Loading the waitlist…"
              : waiting.length ? "No waitlisted installations match your search or filters." : "No installations are waiting for assignment."}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <span>{`${rows.length} installation${rows.length === 1 ? "" : "s"} on the waitlist`}</span>
            {pages > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={current === 1}
                  onClick={() => setPage(current - 1)}
                >
                  Previous
                </Button>
                <span>{`Page ${current} of ${pages}`}</span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={current >= pages}
                  onClick={() => setPage(current + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
      <InstallationDetailsDialog
        job={viewing}
        onOpenChange={o => !o && setViewing(null)}
      />
    </>
  );
}
