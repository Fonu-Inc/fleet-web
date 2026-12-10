import type { ColumnDef } from "@tanstack/react-table";
import type { DevicePartner } from "@truckmoov/api/auth/device-partner";
import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import { useQuery } from "@tanstack/react-query";
import {
  adminDevicePartnersQueryOptions, useReactivateDevicePartner, useSuspendDevicePartner,
} from "@truckmoov/api/auth/device-partner";
import {
  formatDayMonthYearTimeInTimezone, toDateParam,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Ban, CircleX, Cpu, Eye, Mail, MoreHorizontal, Pencil, Plus, RotateCcw, ShieldOff, UserCheck, Users,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
import { InviteDevicePartnerDialog } from "@/features/partners/components/ui/InviteDevicePartnerDialog";
import { PartnerDetailsDialog } from "@/features/partners/components/ui/PartnerDetailsDialog";
import { PartnerStatusBadge } from "@/features/partners/components/ui/PartnerStatusBadge";
import { PARTNER_STATUS_LABEL } from "@/features/partners/utils/partnerStatus";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { statusToneClass } from "@/shared/utils/statusTone";

// shortcut: one server page at the API's 100-row cap, filtered here like fleetflow; page through the API once partners outgrow it.
const LIST_QUERY = { limit: 100 };

const FILTER_FIELDS: FilterField[] = [
  {
    key: "kyc", label: "KYC status", type: "select", options: [
      {
        value: "Complete", label: "Complete",
      },
      {
        value: "Incomplete", label: "Incomplete",
      },
    ],
  },
  {
    key: "dateAdded", label: "Date added", type: "daterange",
  },
];

/** KYC verifies itself on submit, so anything short of verified is still incomplete. */
const kycLabel = (p: DevicePartner) => (p.kycStatus === "verified" ? "Complete" : "Incomplete");

/**
 * Fleetflow's Platform Partners page, Device Partners tab. The Channel Partners
 * tab is not built: the product team has not marked it ready.
 */
export default function PartnersPage() {
  const { timezone } = usePreferences();
  const suspend = useSuspendDevicePartner();
  const reactivate = useReactivateDevicePartner();
  const query = useQuery(adminDevicePartnersQueryOptions(LIST_QUERY));
  const rows = query.data?.items ?? [];
  const summary = query.data?.summary;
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
  const [
    inviteOpen,
    setInviteOpen,
  ] = useState(false);
  const [
    viewId,
    setViewId,
  ] = useState<string | null>(null);

  const kyc = filters.kyc?.enabled ? filters.kyc.value : undefined;
  const range = filters.dateAdded?.enabled ? filters.dateAdded : undefined;
  const stamp = (iso: string) => formatDayMonthYearTimeInTimezone(
    iso,
    timezone,
  );
  const shown = rows.filter((r) => {
    const day = toDateParam(r.createdAt);
    return (status === "all" || r.status === status)
      && (!kyc || kycLabel(r) === kyc)
      && (!range?.dateFrom || day >= range.dateFrom)
      && (!range?.dateTo || day <= range.dateTo)
      && `${r.companyName} ${r.contactName} ${r.email}`.toLowerCase().includes(q.toLowerCase());
  });
  const view = rows.find(r => r.id === viewId) ?? null;
  const changeStatus = (r: DevicePartner, next: "active" | "suspended") => (next === "suspended" ? suspend : reactivate).mutate(
    r.id,
    {
      onSuccess: () => toast.success(next === "suspended" ? "Partner suspended." : "Partner reactivated."),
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
            {/* ponytail: no admin endpoint to edit a device partner's details (PATCH /auth/system/device-partners/:id). */}
            <DropdownMenuItem disabled>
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
            {/* ponytail: no endpoint to terminate a device partner (POST /auth/system/device-partners/:id/terminate). */}
            <DropdownMenuItem
              disabled
              className="text-destructive"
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
        primaryActions={(
          <Button onClick={() => setInviteOpen(true)}>
            <Plus className="mr-1 h-4 w-4" />
            Invite Device Partner
          </Button>
        )}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
            onSearchChange={setQ}
            searchPlaceholder="Search by company, contact or email…"
            status={status}
            onStatusChange={setStatus}
            // ponytail: the API has no "terminated" partner status yet, so that option matches no rows.
            statusOptions={[
              ...([
                "invited",
                "active",
                "suspended",
              ] as const).map(v => ({
                value: v, label: PARTNER_STATUS_LABEL[v],
              })),
              {
                value: "terminated", label: "Terminated",
              },
            ]}
            filterEntity="device partners"
            filterFields={FILTER_FIELDS}
            filterValues={filters}
            onFiltersApply={setFilters}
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
            emptyState="No device partners yet. Invite one to get started."
            filteredEmptyState="No device partners match these filters."
          />
        </CardContent>
      </Card>
      <InviteDevicePartnerDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
      />
      <PartnerDetailsDialog
        partner={view}
        onOpenChange={o => !o && setViewId(null)}
      />
    </div>
  );
}
