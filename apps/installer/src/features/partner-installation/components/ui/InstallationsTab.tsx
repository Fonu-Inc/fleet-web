import type { FilterValues } from "@/components/shadcn/table-toolbar";
import type { DateColumn } from "@/shared/components/ui/InstallationsTable";
import type {
  Installation, JobStatus,
} from "@/shared/utils/partnerDemoSeed";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import {
  Ban, Calendar, CircleCheck, ClipboardList, Clock,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { ExportButton } from "@/components/shadcn/export-button";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import {
  Tabs, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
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
  isActiveJob, JOB_STATUS_LABEL, jobCompletedAt, jobDeviceCount, jobScheduleLabel, jobStartedAt,
  jobStatusGroup,
} from "@/shared/utils/installations";

const PAGE_SIZE = 8;
type View = "active" | "history";

const TENANT_TYPES = [
  {
    value: "Enterprise",
    label: "Enterprise",
  },
  {
    value: "Owner-Operator",
    label: "Owner-Operator",
  },
];

const HISTORY_STATUSES: JobStatus[] = ["Done"];
const ACTIVE_STATUSES: JobStatus[] = [
  "Offered",
  "Scheduled",
  "In Progress",
];

const DATE_COLUMNS: Record<View, DateColumn[]> = {
  active: [
    {
      header: "Scheduled Date",
      value: jobScheduleLabel,
    },
    {
      header: "Date Created",
      value: j => formatDayMonthYearTime(j.createdAt),
    },
  ],
  history: [
    {
      header: "Date Started",
      value: j => formatDayMonthYearTime(jobStartedAt(j)),
    },
    {
      header: "Date Completed",
      value: j => formatDayMonthYearTime(jobCompletedAt(j)),
    },
    {
      header: "Date Created",
      value: j => formatDayMonthYearTime(j.createdAt),
    },
  ],
};

const CARD_COPY: Record<View, {
  title: string;
  description: string;
}> = {
  active: {
    title: "Active Installations",
    description: "Customer bookings, installation assignments and field progress.",
  },
  history: {
    title: "Installation History",
    description: "Completed and cancelled installations.",
  },
};

/** Installation → Installations: Active Installations and Installation History. */
export function InstallationsTab() {
  const installers = usePartnerStore(s => s.installers).filter(i => i.status !== "Removed");
  const jobs = usePartnerStore(s => s.installations);
  const [
    view,
    setView,
  ] = useState<View>("active");
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState("all");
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

  const installerName = (j: Installation) => installers.find(i => i.id === j.installerId)?.name ?? "Not assigned";
  const inView = (j: Installation) => (view === "history" ? HISTORY_STATUSES.includes(j.status) : isActiveJob(j));
  const q = search.trim().toLowerCase();
  const rows = jobs
    .filter(j => inView(j)
      && (!q || `${j.id} ${j.customer} ${j.address} ${j.city} ${j.state} ${installers.find(i => i.id === j.installerId)?.name ?? ""}`.toLowerCase().includes(q))
      && (status === "all" || jobStatusGroup(j.status) === status)
      && matchesFilter(
        filters.tenantType,
        j.tenantType ?? "",
      )
      && inDateFilter(
        filters.scheduledDate,
        j.date,
      )
      && inDateFilter(
        filters.startedDate,
        jobStartedAt(j),
      )
      && inDateFilter(
        filters.completedDate,
        jobCompletedAt(j),
      )
      && inDateFilter(
        filters.createdDate,
        j.createdAt,
      ))
    .sort((a, b) => (b.createdAt ?? b.date).localeCompare(a.createdAt ?? a.date));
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
  const count = (s: JobStatus) => jobs.filter(j => j.status === s).length;
  const dateColumns = DATE_COLUMNS[view];
  // The design lists every status of the view, whether or not a job has it yet.
  const statusesInView = [...new Set((view === "history" ? HISTORY_STATUSES : ACTIVE_STATUSES).map(jobStatusGroup))];
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <KpiTile
          title="Total Installations"
          value={jobs.length}
          icon={ClipboardList}
        />
        <KpiTile
          title="Scheduled"
          value={count("Scheduled") + count("Offered")}
          icon={Calendar}
        />
        <KpiTile
          title="In Progress"
          value={count("In Progress")}
          icon={Clock}
          variant="warning"
        />
        <KpiTile
          title="Completed"
          value={count("Done")}
          icon={CircleCheck}
          variant="success"
        />
        {/* ponytail: no cancelled status exists yet; the design shows 0 too. */}
        <KpiTile
          title="Cancelled"
          value={0}
          icon={Ban}
          variant="danger"
        />
      </div>
      <Tabs
        value={view}
        onValueChange={(v) => {
          setView(v as View);
          setStatus("all");
          setFilters({});
          setPage(1);
        }}
      >
        <TabsList className="rounded-xl">
          <TabsTrigger
            value="active"
            className="rounded-lg px-3.5"
          >
            Active Installations
          </TabsTrigger>
          <TabsTrigger
            value="history"
            className="rounded-lg px-3.5"
          >
            Installation History
          </TabsTrigger>
        </TabsList>
      </Tabs>
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>{CARD_COPY[view].title}</CardTitle>
              <CardDescription>{CARD_COPY[view].description}</CardDescription>
            </div>
            <ExportButton
              rows={rows}
              filename="installations"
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
                  header: "Assigned Installer",
                  accessor: installerName,
                },
                {
                  header: "Status",
                  accessor: j => JOB_STATUS_LABEL[j.status],
                },
                ...dateColumns.map(c => ({
                  header: c.header,
                  accessor: c.value,
                })),
              ]}
            />
          </div>
          <TableToolbar
            search={search}
            onSearchChange={resetPage(setSearch)}
            searchPlaceholder="Search installation, customer, fleet or installer…"
            status={status}
            onStatusChange={resetPage(setStatus)}
            statusOptions={statusesInView.map(s => ({
              value: s,
              label: JOB_STATUS_LABEL[s],
            }))}
            filterEntity="installations"
            filterFields={[
              {
                key: "tenantType",
                label: "Tenant type",
                type: "select",
                options: TENANT_TYPES,
              },
              ...(view === "history"
                ? [
                    {
                      key: "startedDate",
                      label: "Date started",
                      type: "daterange" as const,
                    },
                    {
                      key: "completedDate",
                      label: "Date completed",
                      type: "daterange" as const,
                    },
                    {
                      key: "createdDate",
                      label: "Date created",
                      type: "daterange" as const,
                    },
                  ]
                : [
                    {
                      key: "scheduledDate",
                      label: "Scheduled date",
                      type: "daterange" as const,
                    },
                  ]),
            ]}
            filterValues={filters}
            onFiltersApply={resetPage(setFilters)}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          <InstallationsTable
            jobs={shown}
            installers={installers}
            dateColumns={dateColumns}
            onView={setViewing}
            emptyText={jobs.some(inView) ? "No installations match your search or filters." : "No recorded installations yet."}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <span>
              {rows.length ? (current - 1) * PAGE_SIZE + 1 : 0}
              –
              {Math.min(
                current * PAGE_SIZE,
                rows.length,
              )}
              {" of "}
              {rows.length}
              {" installations"}
            </span>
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
                <span>
                  {`Page ${current} of ${pages}`}
                </span>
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
