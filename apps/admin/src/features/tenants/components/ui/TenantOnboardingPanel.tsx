import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import { useQuery } from "@tanstack/react-query";
import {
  getSystemOnboardingApplicationsQueryOptions,
  getSystemOnboardingApplicationsSummaryQueryOptions,
} from "@truckmoov/api/auth";
import { formatWithPattern } from "@truckmoov/app-core/utils/time-utils";
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  Download,
  Eye,
  FileText,
  XCircle,
} from "lucide-react";
import {
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router";
import { StatCard } from "@/components/dashboard/StatCard";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { TableSkeleton } from "@/components/ui/skeletons";
import {
  decisionLabel,
  DECISIONS,
  organizationTypeOf,
  toDecision,
} from "@/features/tenants/utils/onboarding";
import { inDateWindow } from "@/features/tenants/utils/tenants";
import { useAccountTypes } from "@/shared/hooks/useAccountTypes";
import { useBackOfficePersona } from "@/shared/hooks/useBackOfficePersona";
import { backOfficeAccess } from "@/shared/utils/backOffice";

// ponytail: the list pages server-side and its max limit isn't documented. The reference
// renders every application in one unpaged table with client-side filters, so this loads
// the first 100 and filters those; a note shows when there are more.
const APPLICATIONS_LIMIT = 100;

/** Fleetflow's KYCReviewPanel — Tenants → Onboarding. Decisions happen on the application review page. */
export function TenantOnboardingPanel() {
  const navigate = useNavigate();
  const { withoutHiddenTypes } = useAccountTypes();
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    statusFilter,
    setStatusFilter,
  ] = useState("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});

  const access = backOfficeAccess(useBackOfficePersona());
  const summaryQuery = useQuery(getSystemOnboardingApplicationsSummaryQueryOptions());
  const listQuery = useQuery(getSystemOnboardingApplicationsQueryOptions({
    params: {
      page: 1,
      limit: APPLICATIONS_LIMIT,
    },
  }));
  // A back-office persona only reviews enterprise applications (the reference hides
  // Owner-Operator ones from it), so its tiles are counted from the loaded list.
  const applications = useMemo(
    () => (listQuery.data?.data.items ?? []).filter(a => !access.restricted || a.applicantType !== "owner_operator"),
    [
      listQuery.data,
      access.restricted,
    ],
  );
  const total = access.restricted ? applications.length : listQuery.data?.data.total ?? applications.length;
  const summary = useMemo(
    () => {
      if (!access.restricted)
        return summaryQuery.data?.data;
      if (!listQuery.data)
        return undefined;
      const count = (decision: string) => applications.filter(a => toDecision(a.status) === decision).length;
      return {
        total: applications.length,
        notSubmitted: count("not_submitted"),
        pendingReview: count("pending"),
        approved: count("approved"),
        changesRequested: count("more_info"),
        rejected: count("rejected"),
      };
    },
    [
      access.restricted,
      applications,
      listQuery.data,
      summaryQuery.data,
    ],
  );
  const summaryLoading = access.restricted ? listQuery.isPending : summaryQuery.isPending;

  const filtered = useMemo(
    () => {
      const q = search.toLowerCase();
      const inRange = (value: number, filter?: FilterValues[string]) =>
        !filter?.enabled
        || ((!filter.from || value >= Number(filter.from)) && (!filter.to || value <= Number(filter.to)));
      return applications
        .map(application => ({
          application,
          decision: toDecision(application.status),
        }))
        .filter((record) => {
          const a = record.application;
          const matchesSearch
            = !q
              || a.organizationName.toLowerCase().includes(q)
              || a.businessEmail.toLowerCase().includes(q)
              || a.contactFullName.toLowerCase().includes(q);
          const organization = filters.organization;
          const date = filters.date;
          return (
            matchesSearch
            && (statusFilter === "all" || record.decision === statusFilter)
            && (!organization?.enabled || organizationTypeOf(a.applicantType) === organization.value)
            && (!date?.enabled || inDateWindow(
              a.submittedAt ?? a.createdAt,
              date.dateFrom,
              date.dateTo,
            ))
            && inRange(
              a.vehicleCount,
              filters.vehicles,
            )
            && inRange(
              a.deviceCount,
              filters.devices,
            )
          );
        });
    },
    [
      applications,
      filters,
      search,
      statusFilter,
    ],
  );

  const renderTable = (records: typeof filtered) => (
    <div className="min-w-0 max-w-full space-y-2">
      <div className="w-full max-w-full overflow-x-auto rounded-xl border border-border/60">
        <Table className="w-full min-w-[960px] [&_td]:py-3 [&_td]:align-middle">
          <TableHeader>
            <TableRow className="[&>th]:whitespace-nowrap">
              <TableHead>Tenant</TableHead>
              <TableHead>Contact Person</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Vehicles</TableHead>
              <TableHead className="text-right">Devices</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {listQuery.isLoading
              ? (
                  <TableSkeleton
                    rows={8}
                    columns={8}
                  />
                )
              : listQuery.isError
                ? (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        Unable to load onboarding applications.
                        <Button
                          variant="link"
                          onClick={() => listQuery.refetch()}
                        >
                          Retry
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                : records.length === 0
                  ? (
                      <TableRow>
                        <TableCell
                          colSpan={8}
                          className="py-10 text-center text-sm text-muted-foreground"
                        >
                          No onboarding tenants found.
                        </TableCell>
                      </TableRow>
                    )
                  : (
                      records.map((record) => {
                        const a = record.application;
                        const submitted = a.submittedAt ?? a.createdAt;
                        return (
                          <TableRow key={a.id}>
                            <TableCell className="max-w-[260px]">
                              <p
                                className="truncate font-medium"
                                title={a.organizationName}
                              >
                                {a.organizationName}
                              </p>
                              <p
                                className="truncate text-xs text-muted-foreground"
                                title={a.businessEmail}
                              >
                                {a.businessEmail}
                              </p>
                            </TableCell>
                            <TableCell
                              className="max-w-[200px] truncate text-sm"
                              title={a.contactFullName}
                            >
                              {a.contactFullName || "-"}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className="whitespace-nowrap rounded-full"
                              >
                                {a.applicantType === "owner_operator" ? "Owner Operator" : "Enterprise"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{a.vehicleCount}</TableCell>
                            <TableCell className="text-right tabular-nums">{a.deviceCount}</TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className="whitespace-nowrap rounded-full"
                              >
                                {decisionLabel(record.decision)}
                              </Badge>
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                              <span className="block">
                                {a.submittedAt ? "" : "Started "}
                                {formatWithPattern(
                                  submitted,
                                  "dd MMM yyyy",
                                )}
                              </span>
                              <span className="block text-xs">
                                {formatWithPattern(
                                  submitted,
                                  "HH:mm",
                                )}
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="outline"
                                size="sm"
                                className="whitespace-nowrap"
                                onClick={() => navigate(`/tenants/onboarding/${a.id}`)}
                              >
                                <Eye className="mr-2 h-4 w-4" />
                                View Application
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
          </TableBody>
        </Table>
      </div>
      {total > applications.length && (
        <p className="text-xs text-muted-foreground">
          {`Showing the latest ${applications.length} of ${total} applications.`}
        </p>
      )}
    </div>
  );

  const exportData = () => {
    const rows = filtered.map(record => [
      record.application.organizationName,
      record.application.businessEmail,
      record.application.contactFullName,
      organizationTypeOf(record.application.applicantType),
      decisionLabel(record.decision),
      formatWithPattern(
        record.application.submittedAt ?? record.application.createdAt,
        "dd MMM yyyy, HH:mm",
      ),
    ]);
    const csv = [
      [
        "Organization Name",
        "Email",
        "Contact Person",
        "Tenant Type",
        "Status",
        "Date Submitted",
      ],
      ...rows,
    ].map(row => row.map(cell => `"${String(cell).replace(
      /"/g,
      "\"\"",
    )}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob(
      [csv],
      { type: "text/csv;charset=utf-8" },
    ));
    const link = document.createElement("a");
    link.href = url;
    link.download = "tenant-onboarding.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          title="Total Applications"
          value={summary?.total ?? "-"}
          icon={FileText}
          loading={summaryLoading}
        />
        <StatCard
          title="Not Submitted"
          value={summary?.notSubmitted ?? "-"}
          icon={FileText}
          loading={summaryLoading}
        />
        <StatCard
          title="Pending Review"
          value={summary?.pendingReview ?? "-"}
          icon={Clock}
          loading={summaryLoading}
        />
        <StatCard
          title="Approved"
          value={summary?.approved ?? "-"}
          icon={CheckCircle}
          variant="success"
          loading={summaryLoading}
        />
        <StatCard
          title="More Information Needed"
          value={summary?.changesRequested ?? "-"}
          icon={AlertTriangle}
          variant="warning"
          loading={summaryLoading}
        />
        <StatCard
          title="Rejected"
          value={summary?.rejected ?? "-"}
          icon={XCircle}
          variant="danger"
          loading={summaryLoading}
        />
      </div>
      <Card className="min-w-0 max-w-full">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle>Applications by Tenants</CardTitle>
              <CardDescription>Review submitted applications and approve tenants before allocating devices and SIMs.</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={exportData}
            >
              <Download className="mr-2 h-4 w-4" />
              Export Data
            </Button>
          </div>
          <TableToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search tenants…"
            status={statusFilter}
            onStatusChange={setStatusFilter}
            statusOptions={DECISIONS.map(value => ({
              value,
              label: decisionLabel(value),
            }))}
            filterEntity="tenants"
            filterValues={filters}
            onFiltersApply={setFilters}
            filterFields={withoutHiddenTypes<FilterField>([
              {
                type: "select",
                key: "organization",
                label: "Organization Type",
                options: [
                  {
                    value: "Enterprise",
                    label: "Enterprise",
                  },
                  {
                    value: "Owner Operator",
                    label: "Owner Operator / Individual",
                  },
                ],
              },
              {
                type: "daterange",
                key: "date",
                label: "Date Applied",
              },
              {
                type: "range",
                key: "devices",
                label: "Device Quantity",
              },
              {
                type: "range",
                key: "vehicles",
                label: "Vehicle Quantity",
              },
            ])}
          />
        </CardHeader>
        <CardContent className="min-w-0">
          {renderTable(filtered)}
        </CardContent>
      </Card>
    </div>
  );
}
