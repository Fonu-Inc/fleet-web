import type { ColumnDef } from "@tanstack/react-table";
import type { SystemTenant } from "@truckmoov/api/auth";
import type {
  FilterDraft,
  FilterField,
} from "@/components/shadcn/platform-filter-popover";
import { useQuery } from "@tanstack/react-query";
import {
  getSystemTenantGrowthQueryOptions,
  getSystemTenantsQueryOptions,
  getSystemTenantsSummaryQueryOptions,
  useUpdateTenantStatus,
} from "@truckmoov/api/auth";
import { formatWithPattern } from "@truckmoov/app-core/utils/time-utils";
import {
  AlertTriangle,
  Ban,
  Building2,
  CheckCircle,
  Clock,
  Cpu,
  Eye,
  MoreHorizontal,
  Search,
  Truck,
  Users,
  XCircle,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { ExportButton } from "@/components/shadcn/export-button";
import { Input } from "@/components/shadcn/input";
import {
  buildEmptyDraft,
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/shadcn/tabs";
import { AssignSupportPartnerDialog } from "@/features/tenants/components/ui/AssignSupportPartnerDialog";
import { SuspendAccessDialog } from "@/features/tenants/components/ui/SuspendAccessDialog";
import { TenantDetailsSheet } from "@/features/tenants/components/ui/TenantDetailsSheet";
import { TenantOnboardingPanel } from "@/features/tenants/components/ui/TenantOnboardingPanel";
import { TerminateTenantDialog } from "@/features/tenants/components/ui/TerminateTenantDialog";
import {
  getBillingModel,
  inDateWindow,
  normalizeStatus,
  tenantOrgTypes,
  tenantTypeOf,
  toTime,
} from "@/features/tenants/utils/tenants";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { useBackOfficeTenants } from "@/shared/hooks/useBackOfficeScope";
import { useSupportPartnerStore } from "@/shared/stores/supportPartnerStore";
import { statusToneClass } from "@/shared/utils/statusTone";

const tenantFilterFields: FilterField[] = [
  {
    key: "orgType",
    label: "Organization Type",
    type: "select",
    options: [
      {
        value: "ENTERPRISE",
        label: "Enterprise",
      },
      {
        value: "OWNER_OPERATOR",
        label: "Owner-Operator",
      },
    ],
  },
  {
    key: "billingModel",
    label: "Billing Model",
    type: "select",
    options: [
      {
        value: "prepaid",
        label: "Prepaid",
      },
      {
        value: "postpaid",
        label: "Postpaid",
      },
    ],
  },
  {
    key: "plan",
    label: "Plan",
    type: "select",
    options: [
      {
        value: "starter",
        label: "Starter",
      },
      {
        value: "professional",
        label: "Professional",
      },
      {
        value: "enterprise",
        label: "Enterprise",
      },
    ],
  },
  {
    key: "status",
    label: "Status",
    type: "select",
    options: [
      {
        value: "active",
        label: "Active",
      },
      {
        value: "suspended",
        label: "Suspended",
      },
      {
        value: "terminated",
        label: "Terminated",
      },
      {
        value: "inactive",
        label: "Inactive",
      },
    ],
  },
  {
    key: "lastActive",
    label: "Last Active",
    type: "date",
  },
];

// Fleetflow renders these with `new Date(x).toLocaleString()` — the en-US shape, pinned.
const LOCALE_DATE_TIME = "M/d/yyyy, h:mm:ss a";

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  suspended: "Suspended",
  terminated: "Terminated",
  inactive: "Inactive",
};

function StatusBadge({ status: rawStatus }: { status: string }) {
  const status = normalizeStatus(rawStatus);
  const label = STATUS_LABEL[status] ?? status;
  return (
    <Badge
      variant="outline"
      className={statusToneClass(label)}
    >
      {label}
    </Badge>
  );
}

const BILLING_MODEL_LABEL = {
  prepaid: "Prepaid",
  postpaid: "Postpaid",
} as const;

const BILLING_CYCLE_LABEL = {
  monthly: "Monthly",
  annual: "Annual",
} as const;

/** Fleetflow's PlatformTenants (Tenants → All Tenants / Onboarding). */
export default function TenantsPage() {
  const [
    searchParams,
    setSearchParams,
  ] = useSearchParams();
  // Back-office personas: a narrower list, title and row menu (design `xrs`, PDF pages 8 and 10).
  const {
    access, tenants: scopedTenants,
  } = useBackOfficeTenants();
  const assignments = useSupportPartnerStore(s => s.assignments);
  const [
    partnerTarget,
    setPartnerTarget,
  ] = useState<SystemTenant | null>(null);
  const activeTab = access.canReviewApplications && searchParams.get("tab") === "kyc-review" ? "kyc-review" : "all-tenants";
  const updateTenantStatusMutation = useUpdateTenantStatus();

  const [
    searchQuery,
    setSearchQuery,
  ] = useState("");
  const [
    statusFilter,
    setStatusFilter,
  ] = useState("all");
  const [
    advancedFilters,
    setAdvancedFilters,
  ] = useState<FilterDraft>(() => buildEmptyDraft(tenantFilterFields));

  // The list endpoint returns every tenant, so search, filters and sorting run
  // client-side over it, as the reference does.
  const tenantsQuery = useQuery(getSystemTenantsQueryOptions());
  const summaryQuery = useQuery(getSystemTenantsSummaryQueryOptions());
  // Month-on-month growth for the Total Tenants card: cumulative count at the
  // end of this month vs last.
  const growthQuery = useQuery(getSystemTenantGrowthQueryOptions(2));
  const tenantGrowthPercent = useMemo(
    () => {
      const months = growthQuery.data?.data.months ?? [];
      if (months.length < 2)
        return undefined;
      const previous = months[months.length - 2].tenants;
      const current = months[months.length - 1].tenants;
      return previous > 0 ? Math.round(((current - previous) / previous) * 100) : undefined;
    },
    [growthQuery.data],
  );

  const allTenants: SystemTenant[] = useMemo(
    () => (access.restricted ? scopedTenants : tenantsQuery.data?.data?.tenants ?? []),
    [
      access.restricted,
      scopedTenants,
      tenantsQuery.data,
    ],
  );
  const isLoadingDbTenants = tenantsQuery.isLoading;
  const refetchDbTenants = tenantsQuery.refetch;

  const [
    selectedDbTenant,
    setSelectedDbTenant,
  ] = useState<SystemTenant | null>(null);
  const [
    isDbDetailsSheetOpen,
    setIsDbDetailsSheetOpen,
  ] = useState(false);
  const [
    suspendDbTenant,
    setSuspendDbTenant,
  ] = useState<SystemTenant | null>(null);
  const [
    deleteConfirmDbTenant,
    setDeleteConfirmDbTenant,
  ] = useState<SystemTenant | null>(null);

  // Overdue invoices per tenant, counted by the tenants endpoint.
  const overdueByTenant = useMemo<Record<string, number>>(
    () => {
      const map: Record<string, number> = {};
      for (const tenant of allTenants) {
        if (tenant.overdueInvoices && tenant.overdueInvoices > 0)
          map[tenant.id] = tenant.overdueInvoices;
      }
      return map;
    },
    [allTenants],
  );

  // Auto-refresh every 60 seconds
  useEffect(
    () => {
      const id = setInterval(
        () => {
          refetchDbTenants();
        },
        60000,
      );
      return () => clearInterval(id);
    },
    [refetchDbTenants],
  );

  const filteredTenants = useMemo(
    () => {
      const q = searchQuery.toLowerCase();
      const filtered = allTenants.filter((tenant) => {
        const matchesSearch
          = tenant.name.toLowerCase().includes(q)
            || tenant.email.toLowerCase().includes(q);
        const matchesStatus = statusFilter === "all" || normalizeStatus(tenant.status) === statusFilter;

        const orgTypeF = advancedFilters.orgType;
        const matchesOrgType = !orgTypeF?.enabled || !orgTypeF.value || tenantOrgTypes(tenant).includes(orgTypeF.value);

        const planF = advancedFilters.plan;
        const matchesPlan = !planF?.enabled || !planF.value || tenant.plan === planF.value;

        const billingF = advancedFilters.billingModel;
        const matchesBilling = !billingF?.enabled || !billingF.value || getBillingModel(tenant) === billingF.value;

        const statusF = advancedFilters.status;
        const matchesAdvStatus = !statusF?.enabled || !statusF.value || normalizeStatus(tenant.status) === statusF.value;

        const lastF = advancedFilters.lastActive;
        const matchesLast = !lastF?.enabled || inDateWindow(
          tenant.lastActiveAt,
          lastF.from,
          lastF.to,
        );

        return matchesSearch && matchesStatus && matchesOrgType && matchesPlan && matchesBilling && matchesAdvStatus && matchesLast;
      });

      return filtered;
    },
    [
      allTenants,
      searchQuery,
      statusFilter,
      advancedFilters,
    ],
  );

  // Stats — live from the summary endpoint; a persona counts its own tenants.
  const summaryPayload = summaryQuery.data?.data;
  const countStatus = (status: string) => (tenantsQuery.data ? allTenants.filter(t => normalizeStatus(t.status) === status).length : "-");
  const totalTenants = access.restricted ? (tenantsQuery.data ? allTenants.length : "-") : summaryPayload?.totalTenants ?? "-";
  const activeTenants = access.restricted ? countStatus("active") : summaryPayload?.activeTenants ?? "-";
  const suspendedTenants = access.restricted ? countStatus("suspended") : summaryPayload?.suspendedTenants ?? "-";
  const terminatedTenants = access.restricted ? countStatus("terminated") : summaryPayload?.terminatedTenants ?? "-";
  const inactiveTenants = access.restricted ? countStatus("inactive") : summaryPayload?.inactiveTenants ?? "-";

  const handleReinstate = async (tenant: SystemTenant) => {
    try {
      await updateTenantStatusMutation.mutateAsync({
        id: tenant.id,
        data: { status: "active" },
      });
      toast.success(`${tenant.name} reinstated`);
    }
    catch {
      toast.error(`Could not reinstate ${tenant.name}`);
    }
  };

  const columns: ColumnDef<SystemTenant>[] = [
    {
      id: "name",
      header: "Tenant",
      accessorFn: t => t.name?.toLowerCase() || "",
      cell: ({ row: { original: tenant } }) => (
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">
            {tenant.name.charAt(0)}
          </div>
          <div>
            <p className="font-medium">{tenant.name}</p>
            <p className="text-xs text-muted-foreground">{tenant.email}</p>
          </div>
        </div>
      ),
    },
    {
      id: "orgType",
      header: "Tenant Type",
      accessorFn: t => tenantOrgTypes(t).join(","),
      cell: ({ row: { original: tenant } }) => {
        const orgTypes = tenantOrgTypes(tenant);
        return (
          <div className="flex flex-wrap gap-1">
            {orgTypes.length > 0
              ? orgTypes.map(ot => (
                  <Badge
                    key={ot}
                    variant="outline"
                    className="text-xs whitespace-nowrap"
                  >
                    {ot === "OWNER_OPERATOR" ? "Owner-Operator" : "Enterprise"}
                  </Badge>
                ))
              : <span className="text-xs text-muted-foreground">-</span>}
          </div>
        );
      },
    },
    {
      id: "billingModel",
      header: "Billing Model",
      accessorFn: t => getBillingModel(t) ?? "",
      cell: ({ row: { original: tenant } }) => {
        const model = getBillingModel(tenant);
        const cycle = tenant.billingCycle ? BILLING_CYCLE_LABEL[tenant.billingCycle] : null;
        if (!model && !cycle)
          return <span className="text-muted-foreground">-</span>;
        return (
          <>
            <p className="text-sm font-medium">{model ? BILLING_MODEL_LABEL[model] : cycle}</p>
            {model && cycle && <p className="text-xs text-muted-foreground">{cycle}</p>}
          </>
        );
      },
    },
    {
      id: "status",
      header: "Status",
      accessorFn: t => t.status || "",
      cell: ({ row: { original: tenant } }) => (
        <div className="flex items-center gap-1.5">
          <StatusBadge status={tenant.status} />
        </div>
      ),
    },
    {
      id: "vehicleCount",
      header: "Vehicles",
      accessorFn: t => t.vehicleCount || 0,
      cell: ({ row: { original: tenant } }) => (
        <div className="flex items-center gap-1">
          <Truck className="h-4 w-4 text-muted-foreground" />
          <span>{tenant.vehicleCount}</span>
        </div>
      ),
    },
    {
      id: "deviceCount",
      header: "Devices",
      enableSorting: false,
      cell: ({ row: { original: tenant } }) => (
        <div className="flex items-center gap-1">
          <Cpu className="h-4 w-4 text-muted-foreground" />
          <span>{tenant.deviceCount}</span>
        </div>
      ),
    },
    {
      id: "lastActiveAt",
      header: "Last Active",
      accessorFn: t => toTime(t.lastActiveAt),
      meta: { className: "text-sm text-muted-foreground" },
      cell: ({ row: { original: tenant } }) => formatWithPattern(
        tenant.lastActiveAt,
        LOCALE_DATE_TIME,
        "Never",
      ),
    },
    {
      id: "createdAt",
      header: "Date Added",
      enableSorting: false,
      meta: { className: "text-sm text-muted-foreground" },
      cell: ({ row: { original: tenant } }) => formatWithPattern(
        tenant.createdAt,
        LOCALE_DATE_TIME,
      ),
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      meta: { className: "w-[50px]" },
      cell: ({ row: { original: tenant } }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label={`Actions for ${tenant.name}`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => {
              setSelectedDbTenant(tenant);
              setIsDbDetailsSheetOpen(true);
            }}
            >
              <Eye className="h-4 w-4 mr-2" />
              View Details
            </DropdownMenuItem>
            {/* Inactive tenants show View Details only; suspended ones
                have no support-partner item (PDF page 10, design `xrs`). */}
            {normalizeStatus(tenant.status) !== "inactive" && (
              <>
                <DropdownMenuSeparator />
                {access.canAssignPartners && normalizeStatus(tenant.status) !== "suspended" && tenantTypeOf(tenant) !== "OWNER_OPERATOR" && (
                  <DropdownMenuItem onClick={() => setPartnerTarget(tenant)}>
                    <Users className="h-4 w-4 mr-2" />
                    {assignments[tenant.id] ? "Change support partner" : "Assign support partner"}
                  </DropdownMenuItem>
                )}
                {access.canManageAccounts && (normalizeStatus(tenant.status) === "suspended"
                  ? (
                      <DropdownMenuItem
                        onClick={() => handleReinstate(tenant)}
                        className="text-success"
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Reinstate
                      </DropdownMenuItem>
                    )
                  : (
                      // The API needs a reason to suspend, so this opens
                      // the reason dialog rather than suspending outright.
                      <DropdownMenuItem
                        onClick={() => setSuspendDbTenant(tenant)}
                        className="text-warning"
                      >
                        <XCircle className="h-4 w-4 mr-2" />
                        Suspend
                      </DropdownMenuItem>
                    ))}
                {access.canTerminate && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => setDeleteConfirmDbTenant(tenant)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Ban className="h-4 w-4 mr-2" />
                      Terminate
                    </DropdownMenuItem>
                  </>
                )}
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <>
      <Tabs
        value={activeTab}
        onValueChange={v => setSearchParams(v === "all-tenants" ? {} : { tab: v })}
        className="space-y-4"
      >
        {/* The Customer Support Partner has My Tenants only, without a tab bar (PDF page 8). */}
        {!access.isCsp && (
          <TabsList className="flex w-fit mx-auto h-auto max-w-full flex-wrap gap-1">
            <TabsTrigger value="all-tenants">All Tenants</TabsTrigger>
            {access.canReviewApplications && <TabsTrigger value="kyc-review">Onboarding</TabsTrigger>}
          </TabsList>
        )}

        <PageTitle
          title={activeTab === "kyc-review" ? "Tenants Onboarding" : "Tenants"}
          description={activeTab === "kyc-review"
            ? "Review tenant applications and manage their approval and onboarding progress."
            : access.isCsp
              ? "Your assigned enterprise tenants, service details, and support requests."
              : access.restricted
                ? "Enterprise tenants, account status, onboarding, and support partner assignments."
                : "View and manage all tenants, their account status, and subscription details."}
        />

        <TabsContent
          value="all-tenants"
          className="space-y-4"
        >
          {/* Stats */}
          <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
            <KpiTile
              label="Total Tenants"
              value={totalTenants}
              icon={Building2}
              change={tenantGrowthPercent}
              changeLabel="this month"
              loading={summaryQuery.isPending}
            />
            <KpiTile
              label="Active Tenants"
              value={activeTenants}
              icon={CheckCircle}
              tone="success"
              loading={summaryQuery.isPending}
            />
            <KpiTile
              label="Suspended Tenants"
              value={suspendedTenants}
              icon={Ban}
              tone="warning"
              loading={summaryQuery.isPending}
            />
            <KpiTile
              label="Terminated Tenants"
              value={terminatedTenants}
              icon={AlertTriangle}
              tone="warning"
              loading={summaryQuery.isPending}
            />
            <KpiTile
              label="Inactive Tenants"
              value={inactiveTenants}
              icon={Clock}
              loading={summaryQuery.isPending}
            />
          </div>
          <div className="rounded-2xl surface-sleek text-card-foreground">
            <div className="flex flex-col space-y-1.5 p-6 pb-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-primary" />
                    {access.isCsp ? "My Tenants" : "All Tenants"}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {access.isCsp
                      ? "Assigned enterprise customers and their current service status."
                      : access.restricted
                        ? "Enterprise customers and their current account and service status."
                        : "Complete directory of tenant organizations with plan, lifecycle status, and quota usage."}
                  </p>
                </div>
                <ExportButton
                  filename="tenants"
                  rows={filteredTenants}
                  columns={[
                    {
                      header: "Name", accessor: t => t.name,
                    },
                    {
                      header: "Primary Contact", accessor: t => t.primaryContactName || "",
                    },
                    {
                      header: "Email", accessor: t => t.email,
                    },
                    {
                      header: "Plan", accessor: t => t.plan,
                    },
                    {
                      header: "Status", accessor: t => normalizeStatus(t.status),
                    },
                    {
                      header: "Vehicles", accessor: t => t.vehicleCount,
                    },
                    {
                      header: "Drivers", accessor: t => t.driverCount,
                    },
                    {
                      header: "Devices", accessor: t => t.deviceCount,
                    },
                    {
                      header: "Last Active", accessor: t => t.lastActiveAt || "",
                    },
                    {
                      header: "Date Added", accessor: t => t.createdAt || "",
                    },
                  ]}
                />
              </div>
            </div>
            <div className="p-6 pt-0">
              <div className="flex flex-col gap-4 md:flex-row md:items-center mb-6">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search by name or email..."
                    className="pl-10"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
                <Select
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                >
                  <SelectTrigger className="w-[160px]">
                    <SelectValue placeholder="All Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                    <SelectItem value="terminated">Terminated</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
                <PlatformFilterPopover
                  entity="tenants"
                  fields={tenantFilterFields}
                  value={advancedFilters}
                  onApply={setAdvancedFilters}
                  onReset={() => setAdvancedFilters(buildEmptyDraft(tenantFilterFields))}
                />
              </div>

              <div className="rounded-lg border overflow-x-auto">
                <DataTable
                  columns={columns}
                  data={filteredTenants}
                  className="[&_th]:px-6 [&_td]:px-6 [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap"
                  initialSorting={[
                    {
                      id: "name", desc: false,
                    },
                  ]}
                  isLoading={isLoadingDbTenants}
                  isError={tenantsQuery.isError}
                  errorMessage="Unable to load tenants."
                  onRetry={() => refetchDbTenants()}
                  emptyState="No tenants found"
                  filteredEmptyState="No tenants found"
                  hasActiveFilters={!!searchQuery || statusFilter !== "all"}
                  rowClassName={t => (overdueByTenant[t.id] ? "bg-warning/5 hover:bg-warning/10" : "")}
                />
              </div>
            </div>
          </div>
        </TabsContent>

        {access.canReviewApplications && (
          <TabsContent value="kyc-review">
            <TenantOnboardingPanel />
          </TabsContent>
        )}
      </Tabs>

      {/* Tenant Details */}
      <TenantDetailsSheet
        tenant={selectedDbTenant}
        tenantType={selectedDbTenant ? tenantTypeOf(selectedDbTenant) : "ENTERPRISE"}
        open={isDbDetailsSheetOpen}
        onOpenChange={setIsDbDetailsSheetOpen}
      />

      <AssignSupportPartnerDialog
        customer={partnerTarget}
        open={!!partnerTarget}
        onOpenChange={(o) => {
          if (!o)
            setPartnerTarget(null);
        }}
      />

      <SuspendAccessDialog
        tenant={suspendDbTenant}
        onClose={() => setSuspendDbTenant(null)}
      />

      {/* Terminate Tenant Confirmation */}
      {deleteConfirmDbTenant && (
        <TerminateTenantDialog
          tenant={deleteConfirmDbTenant}
          open={!!deleteConfirmDbTenant}
          onOpenChange={(o) => {
            if (!o)
              setDeleteConfirmDbTenant(null);
          }}
          onTerminated={() => {
            setDeleteConfirmDbTenant(null);
            refetchDbTenants();
          }}
        />
      )}
    </>
  );
}
