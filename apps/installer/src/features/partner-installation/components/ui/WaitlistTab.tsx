import type { FilterValues } from "@/components/shadcn/table-toolbar";
import type { DateColumn } from "@/shared/components/ui/InstallationsTable";
import type { WaitlistJobStatus } from "@/shared/utils/installations";
import type { Installation } from "@/shared/utils/partnerDemoSeed";
import {
  daysUntil, formatDayMonthYearTime,
} from "@truckmoov/app-core/utils/time-utils";
import {
  ClipboardList, Clock, Hourglass, TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import { ExportButton } from "@/components/shadcn/export-button";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { InstallationDetailsDialog } from "@/features/partner-installation/components/ui/InstallationDetailsDialog";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { InstallationsTable } from "@/shared/components/ui/InstallationsTable";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { usePartnerStore } from "@/shared/stores/partnerStore";
import {
  inDateFilter, matchesFilter,
} from "@/shared/utils/filters";
import {
  isWaitlistedJob, jobDeviceCount, jobScheduleLabel, waitlistJobStatus,
} from "@/shared/utils/installations";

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

/** Installation → Waitlist: jobs with no installer yet, and jobs that need the partner's attention. */
export function WaitlistTab() {
  const installers = usePartnerStore(s => s.installers).filter(i => i.status !== "Removed");
  const jobs = usePartnerStore(s => s.installations);
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const [
    viewing,
    setViewing,
  ] = useState<Installation | null>(null);

  const statusOf = (j: Installation) => waitlistJobStatus(
    j,
    installers,
  );
  const waiting = jobs.filter(isWaitlistedJob);
  const q = search.trim().toLowerCase();
  const rows = waiting
    .filter(j => (!q || `${j.id} ${j.customer} ${j.address} ${j.city} ${j.state}`.toLowerCase().includes(q))
      && matchesFilter(
        filters.tenantType,
        j.tenantType ?? "",
      )
      && matchesFilter(
        filters.wstatus,
        statusOf(j),
      )
      && inDateFilter(
        filters.createdDate,
        j.createdAt,
      ))
    .sort((a, b) => (b.createdAt ?? b.date).localeCompare(a.createdAt ?? a.date));
  const soon = waiting.filter((j) => {
    const days = daysUntil(j.date);
    return days !== null && days <= 7;
  }).length;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          title="Total on Waitlist"
          value={waiting.length}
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
          value={soon}
          icon={Clock}
        />
      </div>
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>Installation Waitlist</CardTitle>
              <CardDescription>Installations awaiting assignment or requiring attention, including coverage and installation issues.</CardDescription>
            </div>
            <ExportButton
              rows={rows}
              filename="installation-waitlist"
              columns={[
                {
                  header: "Tenant",
                  accessor: j => j.customer,
                },
                {
                  header: "Tenant Type",
                  accessor: j => j.tenantType || "Not recorded",
                },
                {
                  header: "Vehicles",
                  accessor: j => String(j.vehicles.length),
                },
                {
                  header: "Devices",
                  accessor: j => String(jobDeviceCount(j)),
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
            onSearchChange={setSearch}
            searchPlaceholder="Search tenant or installation…"
            filterEntity="installations"
            filterFields={[
              {
                key: "tenantType",
                label: "Tenant type",
                type: "select",
                options: [
                  {
                    value: "Enterprise",
                    label: "Enterprise",
                  },
                  {
                    value: "Owner-Operator",
                    label: "Owner-Operator",
                  },
                ],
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
            onFiltersApply={setFilters}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          <InstallationsTable
            jobs={rows}
            installers={installers}
            dateColumns={DATE_COLUMNS}
            showInstaller={false}
            statusLabel={statusOf}
            minWidth="min-w-[960px]"
            tenantWidth="max-w-[200px]"
            onView={setViewing}
            emptyText={waiting.length ? "No waitlisted installations match your search or filters." : "No installations are waiting for assignment."}
          />
          <div className="text-sm text-muted-foreground">
            {`${rows.length} installation${rows.length === 1 ? "" : "s"} on the waitlist`}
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
