import type { InstallerJobListItem } from "@truckmoov/api/auth";
import type { FilterValues } from "@/components/shadcn/table-toolbar";
import { useAcceptInstallerJob } from "@truckmoov/api/auth";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import { HardHat } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import { ExportButton } from "@/components/shadcn/export-button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { RejectOfferForm } from "@/features/jobs/components/forms/RejectOfferForm";
import { InstallerJobStatusBadge } from "@/features/jobs/components/ui/InstallerJobStatusBadge";
import {
  MessageRow, TABLE_CLASS,
} from "@/features/jobs/components/ui/JobsTableCard";
import {
  filterJobs, jobAddress,
} from "@/features/jobs/utils/jobRows";
import { IconCell } from "@/shared/components/ui/IconCell";
import { useConfirmAction } from "@/shared/hooks/useConfirmAction";

/** Installations → Installation Offers: the offers waiting for Accept or Reject. */
export function OffersTableCard({
  offers, loading, error, zone,
}: {
  offers: InstallerJobListItem[];
  loading: boolean;
  error?: string;
  zone: string;
}) {
  const navigate = useNavigate();
  const accept = useAcceptInstallerJob();
  const {
    confirm, confirmDialog,
  } = useConfirmAction();
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const [
    rejecting,
    setRejecting,
  ] = useState<InstallerJobListItem | null>(null);
  const rows = filterJobs(
    offers,
    {
      search,
      filters,
    },
  );
  const scheduled = (j: InstallerJobListItem) => formatDayMonthYearTimeInTimezone(
    j.scheduledAt,
    zone,
  );

  const confirmAccept = (j: InstallerJobListItem) => confirm({
    title: "Accept installation offer?",
    description: `${j.jobNumber} will become a scheduled installation.`,
    confirmLabel: "Accept Offer",
    destructive: false,
    onConfirm: () => new Promise<void>((resolve) => {
      accept.mutate(
        { jobId: j.id },
        {
          onSuccess: () => toast.success("Offer accepted and scheduled."),
          onError: error => toast.error(error.statusCode === 409
            ? "This job changed. The list has been refreshed."
            : error.message),
          onSettled: () => resolve(),
        },
      );
    }),
  });

  return (
    <Card className="rounded-2xl">
      <CardHeader className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle>Installation Offers</CardTitle>
            <CardDescription>Offers waiting for your decision. Open one to see the full job before you accept or reject it.</CardDescription>
          </div>
          <ExportButton
            rows={rows}
            filename="installer-offers"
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
                header: "Installation Address",
                accessor: jobAddress,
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
                accessor: () => "Offered",
              },
              {
                header: "Date Scheduled",
                accessor: scheduled,
              },
            ]}
          />
        </div>
        <TableToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search offers by company, job or location"
          filterEntity="offers"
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
          <Table className={TABLE_CLASS.replace(
            "min-w-[1300px]",
            "min-w-[1500px]",
          )}
          >
            <TableHeader>
              <TableRow>
                <TableHead>Company Name</TableHead>
                <TableHead>Site Contact Name</TableHead>
                <TableHead>Site Contact Phone No.</TableHead>
                <TableHead>Installation Address</TableHead>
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
                    icon={HardHat}
                    className="font-medium"
                  >
                    {j.companyName || "—"}
                  </IconCell>
                  <TableCell>{j.siteContactName || "—"}</TableCell>
                  <TableCell>{j.siteContactPhone || "—"}</TableCell>
                  <TableCell>{jobAddress(j)}</TableCell>
                  <TableCell>{j.vehicleCount}</TableCell>
                  <TableCell>{j.deviceCount}</TableCell>
                  <TableCell><InstallerJobStatusBadge status={j.status} /></TableCell>
                  <TableCell>{scheduled(j)}</TableCell>
                  {/* ponytail: the jobs list has no creation date yet; fill once the API sends `createdAt`. */}
                  <TableCell className="text-muted-foreground">—</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(
                          `/jobs/${j.id}`,
                          { state: { from: "offers" } },
                        )}
                      >
                        View Details
                      </Button>
                      <Button
                        size="sm"
                        disabled={accept.isPending}
                        onClick={() => confirmAccept(j)}
                      >
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={accept.isPending}
                        onClick={() => setRejecting(j)}
                      >
                        Reject
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!rows.length && (
                <MessageRow colSpan={10}>
                  {loading
                    ? "Loading offers…"
                    : error ?? (offers.length ? "No offers match your search or filters." : "No offers awaiting your decision.")}
                </MessageRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      <RejectOfferForm
        offer={rejecting && {
          jobId: rejecting.id,
          jobNumber: rejecting.jobNumber,
        }}
        onClose={() => setRejecting(null)}
      />
      {confirmDialog}
    </Card>
  );
}
