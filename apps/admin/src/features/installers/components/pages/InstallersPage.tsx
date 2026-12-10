import type { ColumnDef } from "@tanstack/react-table";
import type {
  SystemInstaller,
  SystemInstallerAvailability,
  SystemInstallerKycStatus,
  SystemInstallersQuery,
  SystemInstallerStatus,
} from "@truckmoov/api/auth";
import type {
  FilterDraft, FilterField,
} from "@/components/shadcn/platform-filter-popover";
import {
  useQuery, useQueryClient,
} from "@tanstack/react-query";
import { getSystemInstallersQueryOptions } from "@truckmoov/api/auth";
import { adminDevicePartnersQueryOptions } from "@truckmoov/api/auth/device-partner";
import {
  endOfDay,
  formatDayMonthYear24h,
  startOfDay,
} from "@truckmoov/app-core/utils/time-utils";
import {
  CheckCircle2,
  Clock,
  Eye,
  Flag,
  HardHat,
  MoreHorizontal,
  PauseCircle,
  Search,
} from "lucide-react";
import {
  useEffect,
  useState,
} from "react";
import { useSearchParams } from "react-router";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { ExportButton } from "@/components/shadcn/export-button";
import { Input } from "@/components/shadcn/input";
import {
  buildEmptyDraft,
  countActiveFilters,
  PlatformFilterPopover,
} from "@/components/shadcn/platform-filter-popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { InstallerAvatar } from "@/features/installers/components/ui/InstallerAvatar";
import { InstallerProfileSheet } from "@/features/installers/components/ui/InstallerProfileSheet";
import {
  InstallerKycBadge, InstallerStatusBadge,
} from "@/features/installers/components/ui/InstallerStatusBadge";
import { PlatformInstallationsTab } from "@/features/installers/components/ui/PlatformInstallationsTab";
import { PlatformWaitlistTab } from "@/features/installers/components/ui/PlatformWaitlistTab";
import { ReportInstallerDialog } from "@/features/installers/components/ui/ReportInstallerDialog";
import { INSTALLATIONS_FETCH_LIMIT } from "@/features/installers/hooks/usePlatformInstallations";
import {
  fromApiState,
  installerName,
  KYC_STATUS_LABEL,
  ratingLabel,
  STATUS_LABEL,
} from "@/features/installers/installerOptions";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import { KpiTile } from "@/shared/components/ui/KpiTile";

/** The design's installer filter. Device partner options come from the partners list. */
function installerFilterFields(partners: {
  value: string; label: string;
}[]): FilterField[] {
  return [
    {
      key: "partner",
      label: "Device partner",
      type: "select",
      options: partners,
    },
    {
      key: "availability",
      label: "Availability",
      type: "select",
      options: [
        {
          value: "available", label: "Available",
        },
        {
          value: "at_capacity", label: "At capacity",
        },
        {
          value: "unavailable", label: "Unavailable",
        },
        {
          value: "not_onboarded", label: "Not onboarded",
        },
      ],
    },
    {
      key: "kycStatus",
      label: "KYC status",
      type: "select",
      options: Object.entries(KYC_STATUS_LABEL).map(([
        value,
        label,
      ]) => ({
        value, label,
      })),
    },
    {
      key: "dateAdded", label: "Date added", type: "date",
    },
    {
      key: "lastActivity", label: "Last activity", type: "date",
    },
  ];
}
// The popover's days are the viewer's local days.
const dayStart = (day?: string) => (day ? startOfDay(`${day}T00:00:00`)?.toISOString() : undefined);
const dayEnd = (day?: string) => (day ? endOfDay(`${day}T00:00:00`)?.toISOString() : undefined);

/** The popover's filters as server params, so they cover every installer. */
function installerFilterParams(filters: FilterDraft): Omit<SystemInstallersQuery, "search" | "status" | "page" | "limit"> {
  const on = (key: string) => (filters[key]?.enabled ? filters[key] : undefined);
  return {
    partnerId: on("partner")?.value || undefined,
    kycStatus: (on("kycStatus")?.value || undefined) as SystemInstallerKycStatus | undefined,
    availability: (on("availability")?.value || undefined) as SystemInstallerAvailability | undefined,
    createdFrom: dayStart(on("dateAdded")?.from),
    createdTo: dayEnd(on("dateAdded")?.to),
    lastActivityFrom: dayStart(on("lastActivity")?.from),
    lastActivityTo: dayEnd(on("lastActivity")?.to),
  };
}

const PAGE_SIZE = 8;
const SEARCH_PAUSE_MS = 350;

export default function InstallersPage() {
  const [
    searchParams,
    setSearchParams,
  ] = useSearchParams();
  const tabParam = searchParams.get("tab");
  // The design opens on Installers; Installations and Waitlist carry ?tab=.
  const activeTab = tabParam === "installations" || tabParam === "waitlist" ? tabParam : "installers";
  const pageTitle = activeTab === "installers" ? "Installers" : activeTab === "waitlist" ? "Installation Waitlist" : "Installations";
  const pageDescription = activeTab === "installers"
    ? "Monitor installer profiles, service areas, capabilities and availability."
    : activeTab === "waitlist"
      ? "Installations awaiting automatic installer assignment, with locations no installer currently covers flagged for review."
      : "Assign installers and track customer installations from scheduling to completion.";

  const [
    search,
    setSearch,
  ] = useState("");
  const [
    searchTerm,
    setSearchTerm,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState<"all" | SystemInstallerStatus>("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterDraft>(() => buildEmptyDraft(installerFilterFields([])));
  const [
    page,
    setPage,
  ] = useState(1);
  const [
    selectedId,
    setSelectedId,
  ] = useState<string | null>(null);
  const [
    reportId,
    setReportId,
  ] = useState<string | null>(null);

  useEffect(
    () => {
      const timer = setTimeout(
        () => {
          setSearchTerm(search.trim());
          setPage(1);
        },
        SEARCH_PAUSE_MS,
      );
      return () => clearTimeout(timer);
    },
    [search],
  );

  const filtering = countActiveFilters(filters) > 0;
  const listQuery = {
    search: searchTerm || undefined,
    status: status === "all" ? undefined : status,
    ...installerFilterParams(filters),
  };
  const {
    data, isLoading, isError, refetch,
  } = useQuery(getSystemInstallersQueryOptions({
    ...listQuery,
    page,
    limit: PAGE_SIZE,
  }));

  // Same query (and cache entry) as the Partners page.
  const partnersQuery = useQuery(adminDevicePartnersQueryOptions({ limit: 100 }));
  const filterFields = installerFilterFields((partnersQuery.data?.items ?? []).map(p => ({
    value: p.id,
    label: p.companyName,
  })));

  const queryClient = useQueryClient();
  const installers = data?.data.items ?? [];
  // Every matching installer, page by page, for the export.
  const loadAllInstallers = async () => {
    const rows: SystemInstaller[] = [];
    for (let next = 1; ; next++) {
      const { data: pageData } = await queryClient.fetchQuery(getSystemInstallersQueryOptions({
        ...listQuery,
        page: next,
        limit: INSTALLATIONS_FETCH_LIMIT,
      }));
      rows.push(...pageData.items);
      if (rows.length >= pageData.total || pageData.items.length === 0)
        return rows;
    }
  };
  const summary = data?.data.summary;
  const total = data?.data.total ?? 0;
  const selected = installers.find(i => i.id === selectedId) ?? null;
  const reportTarget = installers.find(i => i.id === reportId) ?? null;

  const columns: ColumnDef<SystemInstaller>[] = [
    {
      id: "name",
      header: "Installer Name",
      meta: { className: "font-medium" },
      cell: ({ row: { original: i } }) => (
        <div className="flex items-center gap-3">
          <InstallerAvatar installer={i} />
          <span className="whitespace-nowrap">{installerName(i)}</span>
        </div>
      ),
    },
    {
      id: "company",
      header: "Device Partner",
      meta: { className: "min-w-[180px]" },
      cell: ({ row: { original: i } }) => i.partner?.companyName ?? "-",
    },
    {
      id: "email",
      header: "Email",
      meta: { className: "text-muted-foreground" },
      cell: ({ row: { original: i } }) => i.email,
    },
    {
      id: "phone",
      header: "Phone Number",
      cell: ({ row: { original: i } }) => i.phoneNumber,
    },
    {
      id: "location",
      header: "Location/Coverage",
      cell: ({ row: { original: i } }) => (
        <>
          <div>
            {[
              i.city,
              fromApiState(i.state),
            ].filter(Boolean).join(" · ") || "-"}
          </div>
          {i.serviceAreas.length > 0 && (
            <div className="text-xs text-muted-foreground">{i.serviceAreas.map(fromApiState).join(", ")}</div>
          )}
        </>
      ),
    },
    {
      id: "kyc",
      header: "KYC Status",
      cell: ({ row: { original: i } }) => <InstallerKycBadge status={i.kycStatus} />,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row: { original: i } }) => (
        <div className="flex items-center gap-2 whitespace-nowrap">
          <InstallerStatusBadge status={i.status} />
        </div>
      ),
    },
    {
      id: "activeJobs",
      header: "Active Jobs",
      meta: { className: "tabular-nums" },
      cell: ({ row: { original: i } }) => (
        <div className="whitespace-nowrap">
          {i.activeJobs}
          {i.pendingOffers > 0 && (
            <div className="text-xs text-muted-foreground">{`${i.pendingOffers} awaiting acceptance`}</div>
          )}
        </div>
      ),
    },
    {
      id: "completedJob",
      header: "Completed Job",
      meta: { className: "tabular-nums" },
      cell: ({ row: { original: i } }) => i.jobsCompleted,
    },
    {
      id: "rating",
      header: "Average Rating",
      meta: { className: "tabular-nums" },
      cell: ({ row: { original: i } }) => ratingLabel(i),
    },
    {
      id: "createdAt",
      header: "Date Added",
      cell: ({ row: { original: i } }) => formatDayMonthYear24h(
        i.createdAt,
        "-",
      ),
    },
    {
      id: "actions",
      header: "Action",
      meta: { className: "text-right" },
      cell: ({ row: { original: i } }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              aria-label={`Actions for ${installerName(i)}`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setSelectedId(i.id)}>
              <Eye className="mr-2 h-4 w-4" />
              View Installer Details
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!i.partner}
              onClick={() => setReportId(i.id)}
            >
              <Flag className="mr-2 h-4 w-4" />
              Report to Device Partner
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <>
      <div className="space-y-6">
        <Tabs
          value={activeTab}
          onValueChange={tab => setSearchParams(tab === "installers" ? {} : { tab })}
          className="space-y-4 min-w-0"
        >
          <div className="flex justify-center">
            <TabsList className="h-auto max-w-full flex-wrap gap-1">
              <TabsTrigger value="installers">Installers</TabsTrigger>
              <TabsTrigger value="installations">Installations</TabsTrigger>
              <TabsTrigger value="waitlist">Waitlist</TabsTrigger>
            </TabsList>
          </div>
          <PageTitle
            title={pageTitle}
            description={pageDescription}
          />
          <TabsContent
            value="installers"
            className="space-y-6"
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiTile
                label="Total Installers"
                value={summary?.total ?? 0}
                loading={isLoading}
                icon={HardHat}
              />
              <KpiTile
                label="Active Installers"
                value={summary?.active ?? 0}
                loading={isLoading}
                icon={CheckCircle2}
                tone="success"
              />
              <KpiTile
                label="Invited Installers"
                value={summary?.invited ?? 0}
                loading={isLoading}
                icon={Clock}
                tone="warning"
              />
              <KpiTile
                label="Suspended Installers"
                value={summary?.suspended ?? 0}
                loading={isLoading}
                icon={PauseCircle}
                tone="warning"
              />
            </div>

            <div className="rounded-2xl surface-sleek text-card-foreground min-w-0">
              <div className="flex flex-col space-y-1.5 p-6 pb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display">Installer Pool</h3>
                    <p className="text-sm text-muted-foreground">Every installer onboarded by device partners, with their service areas, KYC and workload.</p>
                  </div>
                  <ExportButton
                    filename="installers"
                    rows={installers}
                    loadRows={loadAllInstallers}
                    columns={[
                      {
                        header: "Installer Name", accessor: i => installerName(i),
                      },
                      {
                        header: "Email", accessor: i => i.email,
                      },
                      {
                        header: "Device Partner", accessor: i => i.partner?.companyName ?? "-",
                      },
                      {
                        header: "Phone Number", accessor: i => i.phoneNumber,
                      },
                      {
                        header: "State", accessor: i => fromApiState(i.state),
                      },
                      {
                        header: "City", accessor: i => i.city,
                      },
                      {
                        header: "KYC Status", accessor: i => KYC_STATUS_LABEL[i.kycStatus] ?? "-",
                      },
                      {
                        header: "Status", accessor: i => STATUS_LABEL[i.status],
                      },
                      {
                        header: "Active Jobs", accessor: i => i.activeJobs,
                      },
                      {
                        header: "Awaiting Acceptance", accessor: i => i.pendingOffers,
                      },
                      {
                        header: "Completed Job", accessor: i => i.jobsCompleted,
                      },
                      {
                        header: "Average Rating", accessor: i => ratingLabel(i),
                      },
                      {
                        header: "Date Added", accessor: i => formatDayMonthYear24h(
                          i.createdAt,
                          "-",
                        ),
                      },
                    ]}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full px-1">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      placeholder="Search installers, ID, email or area"
                      className="pl-9 h-9 w-full border-border bg-transparent font-semibold placeholder:font-normal hover:bg-secondary"
                    />
                  </div>
                  <Select
                    value={status}
                    onValueChange={(v) => {
                      setStatus(v as "all" | SystemInstallerStatus);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="h-9 w-[150px] shrink-0 border-border bg-transparent font-semibold hover:bg-secondary">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="invited">Invited</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                    </SelectContent>
                  </Select>
                  <PlatformFilterPopover
                    entity="installers"
                    fields={filterFields}
                    value={filters}
                    onApply={(next) => {
                      setFilters(next);
                      setPage(1);
                    }}
                    onReset={() => {
                      setFilters(buildEmptyDraft(filterFields));
                      setPage(1);
                    }}
                  />
                </div>
              </div>
              <div className="p-6 pt-0 space-y-4">
                <div className="overflow-x-auto rounded-2xl border">
                  <DataTable
                    columns={columns}
                    data={installers}
                    className="min-w-[1400px]"
                    isLoading={isLoading}
                    isError={isError}
                    errorMessage="Couldn't load installers."
                    onRetry={() => void refetch()}
                    hasActiveFilters={filtering || !!searchTerm || status !== "all"}
                    emptyState="No installers found"
                    filteredEmptyState="No installers match your search or filters."
                    pagination={{
                      page,
                      pageSize: PAGE_SIZE,
                      total,
                      onPageChange: setPage,
                    }}
                  />
                </div>
              </div>
            </div>
          </TabsContent>
          <TabsContent
            value="installations"
            className="space-y-6"
          >
            <PlatformInstallationsTab />
          </TabsContent>
          <TabsContent
            value="waitlist"
            className="space-y-6"
          >
            <PlatformWaitlistTab />
          </TabsContent>
        </Tabs>
      </div>

      <InstallerProfileSheet
        installer={selected}
        open={selectedId !== null}
        onOpenChange={v => !v && setSelectedId(null)}
      />
      <ReportInstallerDialog
        installer={reportTarget}
        onOpenChange={v => !v && setReportId(null)}
      />
    </>
  );
}
