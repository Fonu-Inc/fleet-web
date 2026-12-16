import type { PartnerInstallationsQuery } from "@truckmoov/api/auth/device-partner";
import type { FilterValues } from "@/components/shadcn/table-toolbar";
import type { DateColumn } from "@/shared/components/ui/InstallationsTable";
import type { Installation } from "@/shared/utils/partnerDemoSeed";
import { useQuery } from "@tanstack/react-query";
import { partnerInstallationsQueryOptions } from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import {
  Ban, Calendar, CircleCheck, ClipboardList, Clock, TriangleAlert,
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
import {
  ACTIVE_JOB_API_STATUSES, JOB_STATUS_LABEL, jobScheduleLabel,
} from "@/shared/utils/installations";

const PAGE_SIZE = 8;
type View = "active" | "history";

const TENANT_TYPES = [
  {
    value: "enterprise",
    label: "Enterprise",
  },
  {
    value: "owner_operator",
    label: "Owner-Operator",
  },
];

/** Status filter options per view, each with the API statuses it selects. */
const STATUS_OPTIONS: Record<View, {
  value: string; label: string;
}[]> = {
  active: [
    {
      value: "assigned,scheduled",
      label: "Scheduled",
    },
    {
      value: "in_progress",
      label: "In Progress",
    },
    {
      value: "overdue",
      label: "Overdue",
    },
    {
      value: "issue_reported",
      label: "Issue Reported",
    },
  ],
  history: [
    {
      value: "completed",
      label: "Completed",
    },
    {
      value: "cancelled",
      label: "Cancelled",
    },
  ],
};

const VIEW_STATUSES: Record<View, string> = {
  active: ACTIVE_JOB_API_STATUSES.join(","),
  history: "completed,cancelled",
};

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
      value: j => formatDayMonthYearTime(j.startedAt),
    },
    {
      header: "Date Completed / Cancelled",
      value: j => formatDayMonthYearTime(j.completedAt),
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
    description: "Customer bookings, installation assignments and field progress, overdue and reported issues included.",
  },
  history: {
    title: "Installation History",
    description: "Completed and cancelled installations.",
  },
};

/** Installation → Installations: Active Installations and Installation History, paged on the server. */
export function InstallationsTab() {
  const modelIds = modelIdsOf(usePartnerStore(s => s.models));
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

  const scheduled = rangeOf(filters.scheduledDate);
  const started = rangeOf(filters.startedDate);
  const completed = rangeOf(filters.completedDate);
  const created = rangeOf(filters.createdDate);
  const query: PartnerInstallationsQuery = {
    status: status === "all" ? VIEW_STATUSES[view] : status,
    search: search.trim() || undefined,
    tenantType: selectOf(filters.tenantType) as PartnerInstallationsQuery["tenantType"],
    scheduledFrom: scheduled.from,
    scheduledTo: scheduled.to,
    startedFrom: started.from,
    startedTo: started.to,
    completedFrom: completed.from,
    completedTo: completed.to,
    createdFrom: created.from,
    createdTo: created.to,
    sort: view === "history" ? "completion" : "newest",
  };
  const list = useQuery(partnerInstallationsQueryOptions({
    ...query, page, limit: PAGE_SIZE,
  }));
  const all = useQuery(partnerInstallationsQueryOptions({ limit: 1 }));

  const rows = (list.data?.items ?? []).map(j => toInstallation(
    j,
    modelIds,
  ));
  const total = list.data?.total ?? 0;
  const pages = Math.max(
    1,
    Math.ceil(total / PAGE_SIZE),
  );
  const current = Math.min(
    page,
    pages,
  );
  const counts = all.data?.countsByStatus;
  const count = (...statuses: (keyof NonNullable<typeof counts>)[]) => statuses.reduce(
    (n, s) => n + (counts?.[s] ?? 0),
    0,
  );
  const filtered = status !== "all" || !!query.search || Object.values(filters).some(f => f?.enabled);
  const dateColumns = DATE_COLUMNS[view];
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <KpiTile
          title="Total Installations"
          value={all.data?.total ?? 0}
          icon={ClipboardList}
        />
        <KpiTile
          title="Scheduled"
          value={count(
            "assigned",
            "scheduled",
          )}
          icon={Calendar}
        />
        <KpiTile
          title="In Progress"
          value={count("in_progress")}
          icon={Clock}
          variant="warning"
        />
        <KpiTile
          title="Overdue / Issue Reported"
          value={count(
            "overdue",
            "issue_reported",
          )}
          icon={TriangleAlert}
          variant="danger"
        />
        <KpiTile
          title="Completed"
          value={count("completed")}
          icon={CircleCheck}
          variant="success"
        />
        <KpiTile
          title="Cancelled"
          value={count("cancelled")}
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
              loadRows={async () => (await allInstallations(query)).map(j => toInstallation(
                j,
                modelIds,
              ))}
              filename="installations"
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
                  header: "Assigned Installer",
                  accessor: j => j.installerName ?? "Not assigned",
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
            searchPlaceholder="Search job number, customer, location or vehicle…"
            status={status}
            onStatusChange={resetPage(setStatus)}
            statusOptions={STATUS_OPTIONS[view]}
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
                      label: "Date completed or cancelled",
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
                    {
                      key: "createdDate",
                      label: "Date created",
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
            jobs={rows}
            dateColumns={dateColumns}
            onView={setViewing}
            emptyText={list.isLoading
              ? "Loading installations…"
              : filtered ? "No installations match your search or filters." : "No recorded installations yet."}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <span>
              {total ? (current - 1) * PAGE_SIZE + 1 : 0}
              –
              {Math.min(
                current * PAGE_SIZE,
                total,
              )}
              {" of "}
              {total}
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
