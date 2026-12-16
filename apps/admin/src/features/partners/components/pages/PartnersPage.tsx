import type { ColumnDef } from "@tanstack/react-table";
import type {
  AdminDevicePartnersQuery, DevicePartner, DevicePartnerStatus, KycStatus,
} from "@truckmoov/api/auth/device-partner";
import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import { useQuery } from "@tanstack/react-query";
import {
  adminDevicePartnersQueryOptions, adminPartnerRequests, useReactivateDevicePartner, useSuspendDevicePartner, useTerminateDevicePartner,
} from "@truckmoov/api/auth/device-partner";
import {
  endOfDay, formatDayMonthYearTimeInTimezone, startOfDay,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Ban, CircleX, Cpu, Eye, Mail, MoreHorizontal, Pencil, Plus, RotateCcw, ShieldOff, UserCheck, Users,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/shadcn/alert-dialog";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import { DataTable } from "@/components/shadcn/data-table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { ExportButton } from "@/components/shadcn/export-button";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { usePreferences } from "@/contexts/PreferencesContext";
import { useDebouncedValue } from "@/features/communications/useDebouncedValue";
import { InviteDevicePartnerDialog } from "@/features/partners/components/ui/InviteDevicePartnerDialog";
import { PartnerDetailsDialog } from "@/features/partners/components/ui/PartnerDetailsDialog";
import { PartnerStatusBadge } from "@/features/partners/components/ui/PartnerStatusBadge";
import {
  PARTNER_KYC_LABEL, PARTNER_STATUS_LABEL,
} from "@/features/partners/utils/partnerStatus";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { usePlatformInvites } from "@/shared/hooks/usePlatformInvites";
import { statusToneClass } from "@/shared/utils/statusTone";

const PAGE_SIZE = 10;
const EXPORT_PAGE = 100;
const STATUSES: DevicePartnerStatus[] = [
  "invited",
  "active",
  "suspended",
  "terminated",
];

const FILTER_FIELDS: FilterField[] = [
  {
    key: "kyc", label: "KYC status", type: "select", options: (Object.keys(PARTNER_KYC_LABEL) as KycStatus[]).map(v => ({
      value: v, label: PARTNER_KYC_LABEL[v],
    })),
  },
  {
    key: "dateAdded", label: "Date added", type: "daterange",
  },
];

const kycLabel = (p: DevicePartner) => PARTNER_KYC_LABEL[p.kycStatus] ?? "-";

/**
 * Fleetflow's Platform Partners page, Device Partners tab. The Channel Partners
 * tab is not built: the product team has not marked it ready.
 */
export default function PartnersPage() {
  const { timezone } = usePreferences();
  const suspend = useSuspendDevicePartner();
  const reactivate = useReactivateDevicePartner();
  const terminate = useTerminateDevicePartner();
  const [
    q,
    setQ,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const invitesOn = usePlatformInvites("invites_partners");
  const [
    inviteOpen,
    setInviteOpen,
  ] = useState(false);
  const [
    viewId,
    setViewId,
  ] = useState<string | null>(null);
  const [
    editing,
    setEditing,
  ] = useState<DevicePartner | null>(null);
  const [
    terminating,
    setTerminating,
  ] = useState<DevicePartner | null>(null);
  const [
    page,
    setPage,
  ] = useState(1);

  const search = useDebouncedValue(
    q.trim(),
    300,
  );
  const kyc = filters.kyc?.enabled ? filters.kyc.value as KycStatus : undefined;
  const range = filters.dateAdded?.enabled ? filters.dateAdded : undefined;
  const listQuery: AdminDevicePartnersQuery = {
    search: search || undefined,
    status: status === "all" ? undefined : status as DevicePartnerStatus,
    kycStatus: kyc,
    dateFrom: range?.dateFrom ? startOfDay(`${range.dateFrom}T12:00:00`)?.toISOString() : undefined,
    dateTo: range?.dateTo ? endOfDay(`${range.dateTo}T12:00:00`)?.toISOString() : undefined,
  };
  const query = useQuery(adminDevicePartnersQueryOptions({
    ...listQuery, page, limit: PAGE_SIZE,
  }));
  const shown = query.data?.items ?? [];
  const summary = query.data?.summary;
  const loadAll = async () => {
    const all: DevicePartner[] = [];
    for (let p = 1; ; p++) {
      const res = await adminPartnerRequests.list({
        ...listQuery, page: p, limit: EXPORT_PAGE,
      });
      all.push(...res.items);
      if (!res.items.length || all.length >= res.total)
        return all;
    }
  };
  const stamp = (iso: string) => formatDayMonthYearTimeInTimezone(
    iso,
    timezone,
  );
  const view = shown.find(r => r.id === viewId) ?? null;
  const changeStatus = (r: DevicePartner, next: "active" | "suspended") => (next === "suspended" ? suspend : reactivate).mutate(
    r.id,
    {
      onSuccess: () => toast.success(next === "suspended" ? "Partner suspended." : "Partner reactivated."),
      onError: error => toast.error(error.message),
    },
  );
  const confirmTerminate = () => terminating && terminate.mutate(
    terminating.id,
    {
      onSuccess: () => {
        toast.success("Partner terminated.");
        setTerminating(null);
      },
      onError: error => toast.error(error.message),
    },
  );

  const columns: ColumnDef<DevicePartner>[] = [
    {
      id: "company",
      header: "Company Name",
      meta: { className: "whitespace-nowrap font-medium" },
      cell: ({ row: { original: r } }) => (
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <Cpu className="h-5 w-5" />
          </span>
          {r.companyName}
        </div>
      ),
    },
    {
      id: "contact",
      header: "Contact Person",
      meta: { className: "whitespace-nowrap" },
      cell: ({ row: { original: r } }) => r.contactName || "-",
    },
    {
      id: "email",
      header: "Email Address",
      cell: ({ row: { original: r } }) => r.email,
    },
    {
      id: "phone",
      header: "Phone Number",
      meta: { className: "whitespace-nowrap" },
      cell: ({ row: { original: r } }) => r.phoneNumber || "-",
    },
    {
      id: "kyc",
      header: "KYC STATUS",
      cell: ({ row: { original: r } }) => (
        <Badge
          variant="outline"
          className={`whitespace-nowrap rounded-full ${statusToneClass(kycLabel(r))}`}
        >
          {kycLabel(r)}
        </Badge>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row: { original: r } }) => <PartnerStatusBadge value={r.status} />,
    },
    {
      id: "createdAt",
      header: "Date Added",
      meta: { className: "whitespace-nowrap text-muted-foreground" },
      cell: ({ row: { original: r } }) => stamp(r.createdAt),
    },
    {
      id: "actions",
      header: "Actions",
      meta: { className: "text-right" },
      cell: ({ row: { original: r } }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-xl"
              aria-label={`Actions for ${r.companyName}`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setViewId(r.id)}>
              <Eye className="mr-2 h-4 w-4" />
              {" "}
              View Details
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={r.status === "terminated"}
              onClick={() => setEditing(r)}
            >
              <Pencil className="mr-2 h-4 w-4" />
              {" "}
              Edit Details
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {r.status === "suspended" && (
              <DropdownMenuItem onClick={() => changeStatus(
                r,
                "active",
              )}
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                {" "}
                Reinstate Device Partner
              </DropdownMenuItem>
            )}
            {r.status === "active" && (
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => changeStatus(
                  r,
                  "suspended",
                )}
              >
                <Ban className="mr-2 h-4 w-4" />
                {" "}
                Suspend Device Partner
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              disabled={r.status === "terminated"}
              className="text-destructive"
              onClick={() => setTerminating(r)}
            >
              <CircleX className="mr-2 h-4 w-4" />
              {" "}
              Terminate Device Partner
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageTitle
        title="Device Partners"
        description="Device suppliers invited to provide devices and installers on FleetPro."
        primaryActions={invitesOn
          ? (
              <Button onClick={() => setInviteOpen(true)}>
                <Plus className="mr-1 h-4 w-4" />
                Invite Device Partner
              </Button>
            )
          : undefined}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <KpiTile
          label="Total Device Partners"
          value={summary?.total ?? 0}
          icon={Users}
          loading={!summary}
        />
        <KpiTile
          label="Active Partners"
          value={summary?.active ?? 0}
          icon={UserCheck}
          tone="success"
          loading={!summary}
        />
        <KpiTile
          label="Invited Partners"
          value={summary?.invited ?? 0}
          icon={Mail}
          loading={!summary}
        />
        <KpiTile
          label="Suspended Partners"
          value={summary?.suspended ?? 0}
          icon={ShieldOff}
          tone="warning"
          loading={!summary}
        />
        <KpiTile
          label="Terminated Partners"
          value={summary?.terminated ?? 0}
          icon={CircleX}
          loading={!summary}
        />
      </div>
      <Card className="rounded-2xl">
        <CardHeader className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>All Device Partners</CardTitle>
              <CardDescription>Device suppliers onboarded on FleetPro</CardDescription>
            </div>
            <ExportButton
              rows={shown}
              loadRows={loadAll}
              filename="device-partners"
              label="Export"
              columns={[
                {
                  header: "Company Name", accessor: (r: DevicePartner) => r.companyName,
                },
                {
                  header: "Contact Person", accessor: (r: DevicePartner) => r.contactName,
                },
                {
                  header: "Email", accessor: (r: DevicePartner) => r.email,
                },
                {
                  header: "Phone", accessor: (r: DevicePartner) => r.phoneNumber,
                },
                {
                  header: "KYC STATUS", accessor: kycLabel,
                },
                {
                  header: "Status", accessor: (r: DevicePartner) => PARTNER_STATUS_LABEL[r.status],
                },
                {
                  header: "Date Added", accessor: (r: DevicePartner) => stamp(r.createdAt),
                },
              ]}
            />
          </div>
          <TableToolbar
            search={q}
            onSearchChange={(v) => {
              setQ(v);
              setPage(1);
            }}
            searchPlaceholder="Search by company, contact or email…"
            status={status}
            onStatusChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            statusOptions={STATUSES.map(v => ({
              value: v, label: PARTNER_STATUS_LABEL[v],
            }))}
            filterEntity="device partners"
            filterFields={FILTER_FIELDS}
            filterValues={filters}
            onFiltersApply={(v) => {
              setFilters(v);
              setPage(1);
            }}
          />
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <DataTable
            columns={columns}
            data={shown}
            isLoading={query.isLoading}
            isError={query.isError}
            errorMessage="Couldn't load device partners."
            onRetry={() => void query.refetch()}
            hasActiveFilters={!!q || status !== "all" || !!kyc || !!range}
            pagination={{
              page,
              pageSize: PAGE_SIZE,
              total: query.data?.total ?? 0,
              onPageChange: setPage,
            }}
            emptyState="No device partners yet. Invite one to get started."
            filteredEmptyState="No device partners match these filters."
          />
        </CardContent>
      </Card>
      <InviteDevicePartnerDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
      />
      <InviteDevicePartnerDialog
        open={!!editing}
        partner={editing ?? undefined}
        onOpenChange={o => !o && setEditing(null)}
      />
      <PartnerDetailsDialog
        partner={view}
        onOpenChange={o => !o && setViewId(null)}
      />
      <AlertDialog
        open={!!terminating}
        onOpenChange={o => !o && setTerminating(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Terminate Device Partner</AlertDialogTitle>
            <AlertDialogDescription>
              {terminating?.companyName}
              {" "}
              will be signed out and can no longer sign in, supply devices or receive installation jobs for its installers. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                confirmTerminate();
              }}
              disabled={terminate.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Terminate Partner
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
