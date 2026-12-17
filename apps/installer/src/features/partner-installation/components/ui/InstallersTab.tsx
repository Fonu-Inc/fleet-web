import type { FilterValues } from "@/components/shadcn/table-toolbar";
import type { Installer } from "@/shared/utils/partnerDemoSeed";
import { useQuery } from "@tanstack/react-query";
import { partnerInstallerReportsQueryOptions } from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYear } from "@truckmoov/app-core/utils/time-utils";
import {
  Ban, CircleCheck, CirclePause, Clock, Ellipsis, Eye, Flag, HardHat, RotateCcw,
} from "lucide-react";
import {
  useEffect, useState,
} from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/shadcn/alert-dialog";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { ExportButton } from "@/components/shadcn/export-button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { AddInstallerDialog } from "@/features/partner-installation/components/ui/AddInstallerDialog";
import { InstallerAvatar } from "@/features/partner-installation/components/ui/InstallerAvatar";
import { InstallerDetailsDialog } from "@/features/partner-installation/components/ui/InstallerDetailsDialog";
import {
  ACKNOWLEDGED_TAG_MS, coverageLabel, currentJobCount, INSTALLER_COLUMNS, installerReportState, kycDone, kycStatus, ratingLabel,
} from "@/features/partner-installation/utils/installers";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { usePartnerStore } from "@/shared/stores/partnerStore";
import {
  inDateFilter, matchesFilter,
} from "@/shared/utils/filters";

const PAGE_SIZE = 8;

type Confirm = {
  installer: Installer;
  action: "suspend" | "reactivate";
};

/** Installation → Installers: the partner's installer pool with KYC and workload. */
export function InstallersTab({
  addOpen, onAddOpenChange,
}: {
  addOpen: boolean;
  onAddOpenChange: (open: boolean) => void;
}) {
  const all = usePartnerStore(s => s.installers);
  const jobs = usePartnerStore(s => s.installations);
  const setInstallerStatus = usePartnerStore(s => s.setInstallerStatus);
  const installers = all.filter(i => i.status !== "Removed");
  const reports = useQuery(partnerInstallerReportsQueryOptions({ limit: 100 })).data?.items ?? [];
  const [
    now,
    setNow,
  ] = useState(Date.now);
  // Re-check the time while an Acknowledged tag shows, so it goes away five minutes after acknowledgement.
  const tagShowing = reports.some(r => r.acknowledgedAt && now - new Date(r.acknowledgedAt).getTime() < ACKNOWLEDGED_TAG_MS);
  useEffect(
    () => {
      if (!tagShowing)
        return;
      const t = setInterval(
        () => setNow(Date.now()),
        10_000,
      );
      return () => clearInterval(t);
    },
    [tagShowing],
  );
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
    viewingId,
    setViewingId,
  ] = useState<string | null>(null);
  const [
    confirm,
    setConfirm,
  ] = useState<Confirm | null>(null);
  const [
    confirming,
    setConfirming,
  ] = useState(false);

  const q = search.trim().toLowerCase();
  const filtered = installers.filter(i => (!q || `${i.name} ${i.id} ${i.email} ${i.phone} ${i.states.join(" ")} ${i.cities.join(" ")} ${i.serviceAreas.join(" ")}`.toLowerCase().includes(q))
    && (status === "all" || i.status === status)
    && matchesFilter(
      filters.availability,
      currentJobCount(
        i.id,
        jobs,
      ) ? "assigned" : "available",
    )
    && matchesFilter(
      filters.kyc,
      kycStatus(i),
    )
    && inDateFilter(
      filters.dateAdded,
      i.addedAt,
    )
    && inDateFilter(
      filters.lastActivity,
      i.lastActivity,
    ));
  const pages = Math.max(
    1,
    Math.ceil(filtered.length / PAGE_SIZE),
  );
  const current = Math.min(
    page,
    pages,
  );
  const shown = filtered.slice(
    (current - 1) * PAGE_SIZE,
    current * PAGE_SIZE,
  );
  const count = (s: Installer["status"]) => installers.filter(i => i.status === s).length;
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          title="Total Installers"
          value={installers.length}
          icon={HardHat}
        />
        <KpiTile
          title="Active Installers"
          value={count("Active")}
          icon={CircleCheck}
          variant="success"
        />
        <KpiTile
          title="Invited Installers"
          value={count("Invited")}
          icon={Clock}
          variant="warning"
        />
        <KpiTile
          title="Suspended Installers"
          value={count("Suspended")}
          icon={CirclePause}
          variant="danger"
        />
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>Installer Pool</CardTitle>
              <CardDescription>Installers who carry out your installation jobs, with their service areas and workload.</CardDescription>
            </div>
            <ExportButton
              rows={filtered}
              filename="installers"
              columns={[
                {
                  header: "Installer Name",
                  accessor: i => i.name,
                },
                {
                  header: "Email",
                  accessor: i => i.email,
                },
                {
                  header: "Phone Number",
                  accessor: i => i.phone,
                },
                {
                  header: "Location/Coverage",
                  accessor: i => (kycDone(i)
                    ? [
                        coverageLabel(i),
                        i.serviceAreas.join("; "),
                      ].filter(Boolean).join(" | ")
                    : "") || "—",
                },
                {
                  header: "KYC STAUS",
                  accessor: i => kycStatus(i),
                },
                {
                  header: "Status",
                  accessor: i => i.status,
                },
                {
                  header: "Current Job",
                  accessor: i => String(kycDone(i) ? currentJobCount(
                    i.id,
                    jobs,
                  ) : 0),
                },
                {
                  header: "Completed Job",
                  accessor: i => String(kycDone(i) ? i.completedJobs : 0),
                },
                {
                  header: "Average Rating",
                  accessor: ratingLabel,
                },
                {
                  header: "Date Added",
                  accessor: i => formatDayMonthYear(i.addedAt),
                },
              ]}
            />
          </div>
          <TableToolbar
            search={search}
            onSearchChange={resetPage(setSearch)}
            searchPlaceholder="Search installers, ID, email or area"
            status={status}
            onStatusChange={resetPage(setStatus)}
            statusOptions={[
              "Active",
              "Invited",
              "Suspended",
            ].map(s => ({
              value: s,
              label: s,
            }))}
            filterEntity="installers"
            filterFields={[
              {
                key: "availability",
                label: "Availability",
                type: "select",
                options: [
                  {
                    value: "available",
                    label: "Available",
                  },
                  {
                    value: "assigned",
                    label: "Assigned to a job",
                  },
                ],
              },
              {
                key: "kyc",
                label: "KYC status",
                type: "select",
                options: [
                  {
                    value: "Completed",
                    label: "Completed",
                  },
                  {
                    value: "Incomplete",
                    label: "Incomplete",
                  },
                ],
              },
              {
                key: "dateAdded",
                label: "Date added",
                type: "daterange",
              },
              {
                key: "lastActivity",
                label: "Last activity",
                type: "daterange",
              },
            ]}
            filterValues={filters}
            onFiltersApply={resetPage(setFilters)}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto rounded-2xl border">
            <Table className="min-w-[1400px]">
              <TableHeader>
                <TableRow className="whitespace-nowrap">
                  {INSTALLER_COLUMNS.map(c => <TableHead key={c}>{c}</TableHead>)}
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((i) => {
                  const done = kycDone(i);
                  return (
                    <TableRow key={i.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-3">
                          <InstallerAvatar installer={i} />
                          <span className="whitespace-nowrap">{i.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{i.email}</TableCell>
                      <TableCell className="whitespace-nowrap">{i.phone}</TableCell>
                      <TableCell>
                        <div>{(done && coverageLabel(i)) || "—"}</div>
                        {done && !!i.serviceAreas.length && <div className="text-xs text-muted-foreground">{i.serviceAreas.join(", ")}</div>}
                      </TableCell>
                      <TableCell><StatusBadge value={kycStatus(i)} /></TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 whitespace-nowrap">
                          <StatusBadge value={i.status} />
                          {(() => {
                            const state = installerReportState(
                              reports,
                              i.id,
                              now,
                            );
                            return state && (
                              <button
                                type="button"
                                onClick={() => setViewingId(i.id)}
                                aria-label={`View report about ${i.name}`}
                              >
                                <Badge
                                  variant="outline"
                                  className={state === "Reported"
                                    ? "rounded-full border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20"
                                    : "rounded-full border-success/40 bg-success/10 text-success hover:bg-success/20"}
                                >
                                  <Flag className="mr-1 h-3 w-3" />
                                  {state}
                                </Badge>
                              </button>
                            );
                          })()}
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {done ? currentJobCount(
                          i.id,
                          jobs,
                        ) : 0}
                      </TableCell>
                      <TableCell className="tabular-nums">{done ? i.completedJobs : 0}</TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">{ratingLabel(i)}</TableCell>
                      <TableCell className="whitespace-nowrap">{formatDayMonthYear(i.addedAt)}</TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Actions for ${i.name}`}
                            >
                              <Ellipsis className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => setViewingId(i.id)}>
                              <Eye className="mr-2 h-4 w-4" />
                              {" "}
                              View Installer Details
                            </DropdownMenuItem>
                            {i.status !== "Invited" && <DropdownMenuSeparator />}
                            {i.status === "Suspended" && (
                              <DropdownMenuItem onSelect={() => setConfirm({
                                installer: i,
                                action: "reactivate",
                              })}
                              >
                                <RotateCcw className="mr-2 h-4 w-4" />
                                {" "}
                                Reactivate Installer
                              </DropdownMenuItem>
                            )}
                            {i.status === "Active" && (
                              <DropdownMenuItem
                                className="text-destructive"
                                onSelect={() => setConfirm({
                                  installer: i,
                                  action: "suspend",
                                })}
                              >
                                <Ban className="mr-2 h-4 w-4" />
                                {" "}
                                Suspend Installer
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {!shown.length && (
                  <TableRow>
                    <TableCell
                      colSpan={11}
                      className="py-12 text-center"
                    >
                      <p className="text-sm font-medium">No installers found</p>
                      <p className="text-xs text-muted-foreground">{installers.length ? "Adjust your search or filters." : "Add your first installer to get started."}</p>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <span>
              Showing
              {" "}
              {shown.length}
              {" "}
              of
              {" "}
              {filtered.length}
              {" "}
              installers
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
                  Page
                  {" "}
                  {current}
                  {" "}
                  of
                  {" "}
                  {pages}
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

      <AddInstallerDialog
        open={addOpen}
        onOpenChange={onAddOpenChange}
      />
      <InstallerDetailsDialog
        installerId={viewingId}
        onOpenChange={o => !o && setViewingId(null)}
      />
      <AlertDialog
        open={!!confirm}
        onOpenChange={o => !o && !confirming && setConfirm(null)}
      >
        <AlertDialogContent>
          {confirm && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{confirm.action === "suspend" ? "Suspend this installer?" : "Reactivate this installer?"}</AlertDialogTitle>
                <AlertDialogDescription>
                  {confirm.action === "suspend"
                    ? `${confirm.installer.name} will no longer be able to sign in or be assigned new installation jobs.`
                    : `${confirm.installer.name} will be able to sign in and receive new installation jobs again.`}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={confirming}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={confirming}
                  className={confirm.action === "suspend" ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined}
                  onClick={(e) => {
                    // Like the design's confirm dialog: stay open, disabled, until the action settles.
                    e.preventDefault();
                    const {
                      installer, action,
                    } = confirm;
                    setConfirming(true);
                    void setInstallerStatus(
                      installer.id,
                      action === "suspend" ? "Suspended" : "Active",
                    ).then(result => result.ok
                      ? toast.success(`${installer.name} ${action === "suspend" ? "suspended" : "reactivated"}.`)
                      : toast.error(result.error)).finally(() => {
                      setConfirming(false);
                      setConfirm(null);
                    });
                  }}
                >
                  {confirm.action === "suspend" ? "Suspend Installer" : "Reactivate Installer"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
