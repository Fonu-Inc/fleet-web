import type {
  InstallerJobListItem, InstallerJobsQuery, InstallerJobStatus,
} from "@truckmoov/api/auth";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { FilterValues } from "@/components/shadcn/table-toolbar";
import type { ExportColumn } from "@/lib/exportTable";
import {
  exportInstallerJobs, getInstallerJobs, useInstallerJobs,
} from "@truckmoov/api/auth";
import {
  debounce, downloadBlob,
} from "@truckmoov/app-core/utils/general-utils";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  Download, Eye, HardHat,
} from "lucide-react";
import {
  useEffect, useMemo, useState,
} from "react";
import {
  useNavigate, useSearchParams,
} from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { PaginationBar } from "@/components/shadcn/data-table";
import { ExportButton } from "@/components/shadcn/export-button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { InstallerJobStatusBadge } from "@/features/jobs/components/ui/InstallerJobStatusBadge";
import { jobPlace } from "@/features/jobs/utils/jobRows";
import { installerJobStatusLabel } from "@/features/jobs/utils/jobStatus";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { IconCell } from "@/shared/components/ui/IconCell";

const EXPORT_PAGE = 100;

type ListQuery = InstallerJobsQuery;

/** A full-width message row for loading, errors and empty lists. */
export function MessageRow({
  colSpan, children,
}: {
  colSpan: number;
  children: ReactNode;
}) {
  return (
    <TableRow>
      <TableCell
        colSpan={colSpan}
        className="py-12 text-center text-sm text-muted-foreground"
      >
        <div className="sticky left-0 max-w-[calc(100vw-5rem)] whitespace-normal">{children}</div>
      </TableCell>
    </TableRow>
  );
}

/** Every page of a job list, for Export Data. */
async function loadAllJobs(query: ListQuery) {
  const rows: InstallerJobListItem[] = [];
  for (let page = 1; ; page++) {
    const res = await getInstallerJobs({
      ...query,
      page,
      limit: EXPORT_PAGE,
    });
    rows.push(...res.data.items);
    if (rows.length >= res.data.total || !res.data.items.length)
      return rows;
  }
}

/**
 * One Installations list (Installations List, Issues Reported, Installation History), paged and
 * filtered on the server. `history` lists by completion date and exports the server CSV.
 */
export function JobsTableCard({
  title, description, filename, scope, statuses, searchPlaceholder, empty, zone, history = false, rowIcon = HardHat,
}: {
  title: string;
  description: string;
  filename: string;
  scope: NonNullable<InstallerJobsQuery["scope"]>;
  /** The statuses this list holds; also the status filter's options. */
  statuses: {
    value: InstallerJobStatus;
    label: string;
  }[];
  searchPlaceholder: string;
  empty: string;
  zone: string;
  history?: boolean;
  rowIcon?: LucideIcon;
}) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // The header search hands its query over in `?search=`.
  const [
    searchInput,
    setSearchInput,
  ] = useState(() => params.get("search") ?? "");
  const [
    search,
    setSearch,
  ] = useState(() => (params.get("search") ?? "").trim());
  const [
    status,
    setStatus,
  ] = useState("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const [
    exporting,
    setExporting,
  ] = useState(false);
  const applySearch = useMemo(
    () => debounce(
      (v: string) => setSearch(v.trim()),
      400,
    ),
    [],
  );
  useEffect(
    () => () => applySearch.cancel(),
    [applySearch],
  );

  const {
    page, pageSize, pagination,
  } = useServerPagination([
    status,
    search,
    filters,
  ]);
  const range = filters.dateRange?.enabled ? filters.dateRange : undefined;
  const from = range?.dateFrom || undefined;
  const to = range?.dateTo || undefined;
  const query: ListQuery = {
    scope,
    status: status === "all" ? statuses.map(s => s.value).join(",") : status,
    ...(search && { search }),
    ...(history
      ? {
          completedFrom: from,
          completedTo: to,
        }
      : {
          scheduledFrom: from,
          scheduledTo: to,
        }),
  };
  const list = useInstallerJobs({
    ...query,
    page,
    limit: pageSize,
  });
  const rows = list.data?.data.items ?? [];
  const total = list.data?.data.total ?? 0;

  const when = (iso: string | null) => iso
    ? formatDayMonthYearTimeInTimezone(
        iso,
        zone,
      )
    : "-";
  const columns: ExportColumn<InstallerJobListItem>[] = [
    {
      header: "Job ID",
      accessor: j => j.jobNumber,
    },
    {
      header: "Company Name",
      accessor: j => j.companyName,
    },
    {
      header: "Site Contact Name",
      accessor: j => j.siteContactName,
    },
    {
      header: "Site Contact Phone No.",
      accessor: j => j.siteContactPhone,
    },
    {
      header: "Installation Location",
      accessor: jobPlace,
    },
    {
      header: "Vehicles",
      accessor: j => j.vehicleCount,
    },
    {
      header: "Devices",
      accessor: j => j.deviceCount,
    },
    {
      header: "Status",
      accessor: j => installerJobStatusLabel(j.status),
    },
    {
      header: "Date Scheduled",
      accessor: j => when(j.scheduledAt),
    },
    {
      header: "Date Created",
      accessor: j => when(j.createdAt),
    },
  ];

  const exportCompleted = async () => {
    setExporting(true);
    try {
      const blob = await exportInstallerJobs({
        ...(search && { search }),
        completedFrom: from,
        completedTo: to,
        timezone: zone,
      });
      downloadBlob(
        blob,
        `${filename}.csv`,
      );
    }
    catch {
      toast.error("Export failed. Try again.");
    }
    finally {
      setExporting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          {history
            ? (
                <Button
                  variant="outline"
                  size="sm"
                  loading={exporting}
                  onClick={() => void exportCompleted()}
                  className="border-input bg-transparent"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Export Completed
                </Button>
              )
            : (
                <ExportButton
                  rows={rows}
                  loadRows={() => loadAllJobs(query)}
                  filename={filename}
                  columns={columns}
                />
              )}
        </div>
        <TableToolbar
          search={searchInput}
          onSearchChange={(v) => {
            setSearchInput(v);
            applySearch(v);
          }}
          searchPlaceholder={searchPlaceholder}
          status={status}
          onStatusChange={setStatus}
          statusOptions={statuses}
          filterEntity="installations"
          filterFields={[
            {
              type: "daterange",
              key: "dateRange",
              label: history ? "Date completed / cancelled" : "Scheduled date",
            },
          ]}
          filterValues={filters}
          onFiltersApply={setFilters}
        />
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded-2xl border">
          <Table className="min-w-[1300px] [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap [&_td]:px-5 [&_th]:px-5">
            <TableHeader>
              <TableRow>
                <TableHead>Company Name</TableHead>
                <TableHead>Site Contact Name</TableHead>
                <TableHead>Site Contact Phone No.</TableHead>
                <TableHead>Installation Location</TableHead>
                <TableHead>Vehicles</TableHead>
                <TableHead>Devices</TableHead>
                <TableHead>Status</TableHead>
                {history && <TableHead>Date Completed / Cancelled</TableHead>}
                <TableHead>Date Scheduled</TableHead>
                <TableHead>Date Created</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(j => (
                <TableRow key={j.id}>
                  <IconCell
                    icon={rowIcon}
                    className="font-medium"
                  >
                    {j.companyName || "-"}
                  </IconCell>
                  <TableCell>{j.siteContactName || "-"}</TableCell>
                  <TableCell>{j.siteContactPhone || "-"}</TableCell>
                  <TableCell>{jobPlace(j)}</TableCell>
                  <TableCell>{j.vehicleCount}</TableCell>
                  <TableCell>{j.deviceCount}</TableCell>
                  <TableCell><InstallerJobStatusBadge status={j.status} /></TableCell>
                  {history && <TableCell>{when(j.completedAt)}</TableCell>}
                  <TableCell>{when(j.scheduledAt)}</TableCell>
                  <TableCell>{when(j.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(`/jobs/${j.id}`)}
                    >
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {!rows.length && (
                <MessageRow colSpan={history ? 11 : 10}>
                  {list.isLoading
                    ? "Loading installations…"
                    : list.isError
                      ? list.error?.message || "Unable to load your installations."
                      : search || status !== "all" || range
                        ? "No installations match your filters."
                        : empty}
                </MessageRow>
              )}
            </TableBody>
          </Table>
        </div>
        {total > 0 && <PaginationBar pagination={pagination(total)} />}
      </CardContent>
    </Card>
  );
}
