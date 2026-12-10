import type { InstallerJobListItem } from "@truckmoov/api/auth";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { FilterValues } from "@/components/shadcn/table-toolbar";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import {
  Eye, HardHat,
} from "lucide-react";
import { useState } from "react";
import {
  useNavigate, useSearchParams,
} from "react-router";
import { Button } from "@/components/shadcn/button";
import { ExportButton } from "@/components/shadcn/export-button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { InstallerJobStatusBadge } from "@/features/jobs/components/ui/InstallerJobStatusBadge";
import {
  filterJobs, jobPlace,
} from "@/features/jobs/utils/jobRows";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { IconCell } from "@/shared/components/ui/IconCell";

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
        {children}
      </TableCell>
    </TableRow>
  );
}

/**
 * One of the design's Installations lists (Installations List, Issues Reported, Installation
 * History): heading, Export Data, search, status, scheduled-date filter and the job table.
 */
export function JobsTableCard({
  title, description, filename, jobs, loading, error, statusOptions, searchPlaceholder, empty, zone, rowIcon = HardHat,
}: {
  title: string;
  description: string;
  filename: string;
  jobs: InstallerJobListItem[];
  loading: boolean;
  error?: string;
  statusOptions: {
    value: string;
    label: string;
  }[];
  searchPlaceholder: string;
  empty: string;
  zone: string;
  /** The design's first-column icon tile. */
  rowIcon?: LucideIcon;
}) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // The header search hands its query over in `?search=`.
  const [
    search,
    setSearch,
  ] = useState(() => params.get("search") ?? "");
  const [
    status,
    setStatus,
  ] = useState("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const rows = filterJobs(
    jobs,
    {
      search,
      status,
      filters,
    },
  );
  const scheduled = (j: InstallerJobListItem) => formatDayMonthYearTimeInTimezone(
    j.scheduledAt,
    zone,
  );

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <ExportButton
            rows={rows}
            filename={filename}
            columns={[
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
                accessor: j => j.status,
              },
              {
                header: "Date Scheduled",
                accessor: scheduled,
              },
              {
                header: "Date Created",
                // ponytail: the jobs list has no creation date yet; fill once the API sends `createdAt`.
                accessor: () => "",
              },
            ]}
          />
        </div>
        <TableToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={searchPlaceholder}
          status={status}
          onStatusChange={setStatus}
          statusOptions={statusOptions}
          filterEntity="installations"
          filterFields={[
            {
              type: "daterange",
              key: "dateRange",
              label: "Scheduled date",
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
                  <TableCell>{scheduled(j)}</TableCell>
                  {/* ponytail: the jobs list has no creation date yet; fill once the API sends `createdAt`. */}
                  <TableCell>-</TableCell>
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
                <MessageRow colSpan={10}>
                  {loading ? "Loading installations…" : error ?? empty}
                </MessageRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
