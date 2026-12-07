import type {
  Installation, Installer,
} from "@/shared/utils/partnerDemoSeed";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import {
  Eye, HardHat,
} from "lucide-react";
import { Button } from "@/components/shadcn/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { IconCell } from "@/shared/components/ui/IconCell";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import {
  JOB_STATUS_LABEL, jobDeviceCount, jobScheduleLabel,
} from "@/shared/utils/installations";

export type DateColumn = {
  header: string;
  value: (job: Installation) => string;
};

/** "Scheduled Date" + "Date Created", the Active Installations date columns. */
const ACTIVE_DATE_COLUMNS: DateColumn[] = [
  {
    header: "Scheduled Date",
    value: jobScheduleLabel,
  },
  {
    header: "Date Created",
    value: job => formatDayMonthYearTime(job.createdAt),
  },
];

/**
 * The design app's installations table (Tenant … Status + date columns). The dashboard shows
 * it without actions; the Installation page passes `onView`.
 */
export function InstallationsTable({
  jobs, installers, dateColumns = ACTIVE_DATE_COLUMNS, onView, emptyText, showInstaller = true,
  statusLabel = job => JOB_STATUS_LABEL[job.status], minWidth = "min-w-[1000px]", tenantWidth = "max-w-[220px]",
}: {
  jobs: Installation[];
  installers: Installer[];
  dateColumns?: DateColumn[];
  onView?: (job: Installation) => void;
  emptyText: string;
  /** The waitlist leaves out Assigned Installer. */
  showInstaller?: boolean;
  statusLabel?: (job: Installation) => string;
  minWidth?: string;
  /** The waitlist's Tenant column is narrower (`max-w-[200px]`). */
  tenantWidth?: string;
}) {
  const installerName = (job: Installation) => installers.find(i => i.id === job.installerId)?.name ?? "Not assigned";
  const headers = [
    "Tenant",
    "Tenant Type",
    "Vehicles",
    "Devices",
    ...(showInstaller ? ["Assigned Installer"] : []),
    "Status",
    ...dateColumns.map(c => c.header),
  ];

  return (
    <div className="overflow-x-auto rounded-xl border">
      <Table className={minWidth}>
        <TableHeader>
          <TableRow>
            {headers.map(h => <TableHead key={h}>{h}</TableHead>)}
            {onView && <TableHead className="text-right">Actions</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {jobs.map(job => (
            <TableRow key={job.id}>
              <IconCell
                icon={HardHat}
                className={`${tenantWidth} whitespace-normal font-medium`}
              >
                {job.customer}
              </IconCell>
              <TableCell>{job.tenantType || "Not recorded"}</TableCell>
              <TableCell>{job.vehicles.length}</TableCell>
              <TableCell>{jobDeviceCount(job)}</TableCell>
              {showInstaller && <TableCell className="max-w-[190px] whitespace-normal">{installerName(job)}</TableCell>}
              <TableCell><StatusBadge value={statusLabel(job)} /></TableCell>
              {dateColumns.map(c => (
                <TableCell
                  key={c.header}
                  className="whitespace-nowrap text-xs"
                >
                  {c.value(job)}
                </TableCell>
              ))}
              {onView && (
                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onView(job)}
                  >
                    <Eye className="mr-2 h-4 w-4" />
                    View
                  </Button>
                </TableCell>
              )}
            </TableRow>
          ))}
          {!jobs.length && (
            <TableRow>
              <TableCell
                colSpan={headers.length + (onView ? 1 : 0)}
                className="py-12 text-center text-sm text-muted-foreground"
              >
                {emptyText}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
