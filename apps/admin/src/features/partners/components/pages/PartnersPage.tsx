import type { DevicePartner } from "@truckmoov/api/auth/device-partner";
import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import { useQuery } from "@tanstack/react-query";
import { adminDevicePartnersQueryOptions } from "@truckmoov/api/auth/device-partner";
import {
  formatDayMonthYearTimeInTimezone, toDateParam,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Mail, Plus, ShieldOff, UserCheck, Users,
} from "lucide-react";
import { useState } from "react";
import { StatCard } from "@/components/dashboard/StatCard";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import { ExportButton } from "@/components/shadcn/export-button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { usePreferences } from "@/contexts/PreferencesContext";
import { InviteDevicePartnerDialog } from "@/features/partners/components/ui/InviteDevicePartnerDialog";
import { PartnerDetailsDialog } from "@/features/partners/components/ui/PartnerDetailsDialog";
import { PartnerStatusBadge } from "@/features/partners/components/ui/PartnerStatusBadge";
import { PARTNER_STATUS_LABEL } from "@/features/partners/utils/partnerStatus";
import { PageTitle } from "@/shared/components/layout/PageTitle";

// shortcut: one server page at the API's 100-row cap, filtered here like fleetflow; page through the API once partners outgrow it.
const LIST_QUERY = { limit: 100 };

const FILTER_FIELDS: FilterField[] = [
  {
    key: "kyc", label: "KYC status", type: "select", options: [
      {
        value: "Completed", label: "Completed",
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
const kycLabel = (p: DevicePartner) => (p.kycStatus === "verified" ? "Completed" : "Incomplete");

/** Fleetflow's Platform Partners page, Device Partners tab (the only tab here). */
export default function PartnersPage() {
  const { timezone } = usePreferences();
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
        <StatCard
          title="Total Device Partners"
          value={summary?.total ?? 0}
          icon={Users}
          loading={!summary}
        />
        <StatCard
          title="Active Partners"
          value={summary?.active ?? 0}
          icon={UserCheck}
          variant="success"
          loading={!summary}
        />
        <StatCard
          title="Invited Partners"
          value={summary?.invited ?? 0}
          icon={Mail}
          loading={!summary}
        />
        <StatCard
          title="Suspended Partners"
          value={summary?.suspended ?? 0}
          icon={ShieldOff}
          variant="warning"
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
            statusOptions={([
              "invited",
              "active",
              "suspended",
            ] as const).map(v => ({
              value: v, label: PARTNER_STATUS_LABEL[v],
            }))}
            filterEntity="device partners"
            filterFields={FILTER_FIELDS}
            filterValues={filters}
            onFiltersApply={setFilters}
          />
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {query.isLoading
            ? <p className="py-8 text-center text-sm text-muted-foreground">Loading device partners…</p>
            : query.isError
              ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    {query.error.message}
                    {" "}
                    <Button
                      variant="link"
                      className="h-auto p-0"
                      onClick={() => void query.refetch()}
                    >
                      Try again
                    </Button>
                  </p>
                )
              : shown.length
                ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Company Name</TableHead>
                          <TableHead>Contact Person</TableHead>
                          <TableHead>Email Address</TableHead>
                          <TableHead>Phone Number</TableHead>
                          <TableHead>KYC STATUS</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Date Added</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {shown.map(r => (
                          <TableRow key={r.id}>
                            <TableCell className="whitespace-nowrap font-medium">{r.companyName}</TableCell>
                            <TableCell className="whitespace-nowrap">{r.contactName}</TableCell>
                            <TableCell>{r.email}</TableCell>
                            <TableCell className="whitespace-nowrap">{r.phoneNumber}</TableCell>
                            <TableCell><Badge className="whitespace-nowrap rounded-full">{kycLabel(r)}</Badge></TableCell>
                            <TableCell><PartnerStatusBadge value={r.status} /></TableCell>
                            <TableCell className="whitespace-nowrap text-muted-foreground">{stamp(r.createdAt)}</TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setViewId(r.id)}
                              >
                                View
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )
                : (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      {rows.length ? "No device partners match these filters." : "No device partners yet. Invite one to get started."}
                    </p>
                  )}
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
