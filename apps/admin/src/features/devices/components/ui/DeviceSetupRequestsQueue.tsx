import type {
  SystemDeviceSetupRequest,
  SystemDeviceSetupRequestsQuery,
} from "@truckmoov/api/auth";
import type { FilterDraft } from "@/components/shadcn/platform-filter-popover";
import {
  useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  getOnboardingM2mPlansQueryOptions,
  getSystemDeviceSetupRequestQueryOptions,
  getSystemDeviceSetupRequestsExportQueryOptions,
  getSystemDeviceSetupRequestsQueryOptions,
  getSystemInstallersQueryOptions,
  useApproveSystemDeviceSetupRequest,
  useAssignSystemDeviceSetupRequest,
  useRejectSystemDeviceSetupRequest,
  useSystemDeviceSetupSummary,
  useVerifySystemDeviceSetupPayment,
} from "@truckmoov/api/auth";
import {
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  Loader2,
  Search,
  XCircle,
} from "lucide-react";
import {
  useEffect, useMemo, useState,
} from "react";
import { toast } from "sonner";
import { StatCard } from "@/components/dashboard/StatCard";
import { Button } from "@/components/shadcn/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { PlatformFilterPopover } from "@/components/shadcn/platform-filter-popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  downloadBlob,
  getStatusBucket,
  PRIORITY_OPTIONS,
  REQUEST_PRIORITY,
  STATUS_OPTIONS,
} from "./requests/deviceSetupConfig";
import { DeviceSetupRequestDetailsDialog } from "./requests/DeviceSetupRequestDetailsDialog";
import { DeviceSetupRequestsTable } from "./requests/DeviceSetupRequestsTable";
import { RejectDeviceSetupRequestDialog } from "./requests/RejectDeviceSetupRequestDialog";

const EMPTY_FILTERS: FilterDraft = {
  priority: { enabled: false },
  organisation: { enabled: false },
};

const ALL_STATUSES = "all";

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [
    debounced,
    setDebounced,
  ] = useState(value);

  useEffect(
    () => {
      const timeout = window.setTimeout(
        setDebounced,
        delayMs,
        value,
      );
      return () => window.clearTimeout(timeout);
    },
    [
      delayMs,
      value,
    ],
  );

  return debounced;
}

function buildQueryPayload(search: string): SystemDeviceSetupRequestsQuery {
  return { params: search ? { search } : {} };
}

export function DeviceSetupRequestsQueue() {
  const queryClient = useQueryClient();
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    statusFilter,
    setStatusFilter,
  ] = useState(ALL_STATUSES);
  const [
    filters,
    setFilters,
  ] = useState<FilterDraft>(EMPTY_FILTERS);
  const [
    selectedRequest,
    setSelectedRequest,
  ] = useState<SystemDeviceSetupRequest | null>(null);
  const [
    rejectTarget,
    setRejectTarget,
  ] = useState<SystemDeviceSetupRequest | null>(null);
  const [
    approvingId,
    setApprovingId,
  ] = useState<string | null>(null);
  const [
    assigningId,
    setAssigningId,
  ] = useState<string | null>(null);
  const [
    isExporting,
    setIsExporting,
  ] = useState(false);
  const debouncedSearch = useDebouncedValue(
    search.trim(),
    350,
  );

  const [
    installerTarget,
    setInstallerTarget,
  ] = useState<SystemDeviceSetupRequest | null>(null);
  const [
    installerId,
    setInstallerId,
  ] = useState("");
  const installerQuery = useQuery({
    ...getSystemInstallersQueryOptions({
      status: "active", page: 1, limit: 100,
    }),
    enabled: !!installerTarget,
  });
  const [
    firstPlanTarget,
    setFirstPlanTarget,
  ] = useState<{
    request: SystemDeviceSetupRequest; note?: string;
  } | null>(null);
  const [
    firstPlanCode,
    setFirstPlanCode,
  ] = useState("");
  const firstPlans = useQuery({
    ...getOnboardingM2mPlansQueryOptions(),
    enabled: !!firstPlanTarget,
  });
  const paymentVerification = useVerifySystemDeviceSetupPayment();
  const approveRequest = useApproveSystemDeviceSetupRequest();
  const assignRequest = useAssignSystemDeviceSetupRequest();
  const rejectRequest = useRejectSystemDeviceSetupRequest();
  const summaryQuery = useSystemDeviceSetupSummary();
  const summary = summaryQuery.data?.data;

  const queryPayload = useMemo(
    () => buildQueryPayload(debouncedSearch),
    [debouncedSearch],
  );
  const requestsQuery = useQuery(getSystemDeviceSetupRequestsQueryOptions(queryPayload));
  const detailQuery = useQuery({
    ...getSystemDeviceSetupRequestQueryOptions(selectedRequest?.id ?? ""),
    enabled: Boolean(selectedRequest?.id),
  });

  const allRequests = requestsQuery.data?.data?.requests;
  const organisations = useMemo(
    () => [...new Set((allRequests ?? []).map(r => r.organisationName).filter((n): n is string => Boolean(n)))].sort(),
    [allRequests],
  );
  const requests = useMemo(
    () => {
      const {
        organisation, priority,
      } = filters;
      return (allRequests ?? []).filter((r) => {
        if (statusFilter !== ALL_STATUSES && getStatusBucket(r.status) !== statusFilter)
          return false;
        if (priority?.enabled && priority.value && priority.value !== REQUEST_PRIORITY)
          return false;
        return !(organisation?.enabled && organisation.value && r.organisationName !== organisation.value);
      });
    },
    [
      allRequests,
      filters,
      statusFilter,
    ],
  );
  const detailRequest = detailQuery.data?.data ?? selectedRequest;
  const isMutating = approveRequest.isPending || assignRequest.isPending || rejectRequest.isPending || paymentVerification.isPending;

  function handleApprove(request: SystemDeviceSetupRequest, note?: string, m2mPlanCode?: string) {
    setApprovingId(request.id);
    approveRequest.mutate(
      {
        id: request.id, data: {
          note: note?.trim() || undefined, m2mPlanCode,
        },
      },
      {
        onSuccess: () => {
          toast.success("Request approved");
          setFirstPlanTarget(null);
          setSelectedRequest(null);
        },
        onError: (error) => {
          if ("code" in error && error.code === "FIRST_M2M_PLAN_REQUIRED") {
            setFirstPlanCode("");
            setFirstPlanTarget({
              request, note,
            });
          }
          else {
            toast.error(error.message);
          }
        },
        onSettled: () => setApprovingId(null),
      },
    );
  }

  function handleVerify(request: SystemDeviceSetupRequest) {
    paymentVerification.mutate(
      { id: request.id },
      {
        onSuccess: (result) => {
          if (result.data.verified)
            toast.success("Payment is confirmed.");
          else
            toast.info("No successful payment has been verified yet.");
        },
        onError: error => toast.error(error.message),
      },
    );
  }
  function handleAssign(request: SystemDeviceSetupRequest) {
    if (!installerId)
      return;
    setAssigningId(request.id);
    assignRequest.mutate(
      {
        id: request.id, installerId,
      },
      {
        onSuccess: () => {
          setInstallerTarget(null);
          toast.success("Device setup request assigned to installer");
        },
        onError: error => toast.error(error.message),
        onSettled: () => setAssigningId(null),
      },
    );
  }

  function handleReject(reason: string) {
    if (!rejectTarget)
      return;
    rejectRequest.mutate(
      {
        id: rejectTarget.id, data: { reason },
      },
      {
        onSuccess: () => {
          toast.success("Request rejected");
          setRejectTarget(null);
        },
        onError: error => toast.error(error.message),
      },
    );
  }

  function openReject(request: SystemDeviceSetupRequest) {
    setSelectedRequest(null);
    setRejectTarget(request);
  }

  async function handleExport() {
    setIsExporting(true);
    try {
      const blob = await queryClient.fetchQuery(getSystemDeviceSetupRequestsExportQueryOptions(queryPayload));
      downloadBlob(
        blob,
        "device-setup-requests.csv",
      );
      toast.success("Device setup requests exported");
    }
    catch {
      toast.error("Export failed");
    }
    finally {
      setIsExporting(false);
    }
  }

  let body;
  if (requestsQuery.isLoading) {
    body = (
      <div className="space-y-2">
        {Array.from(
          { length: 4 },
          (_, i) => (
            <Skeleton

              key={i}
              className="h-12 w-full"
            />
          ),
        )}
      </div>
    );
  }
  else if (requestsQuery.isError) {
    body = (
      <div className="py-12 text-center text-sm">
        <p className="text-destructive">Unable to load setup requests.</p>
        <Button
          variant="link"
          className="mt-1"
          onClick={() => requestsQuery.refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }
  else if (requests.length === 0) {
    body = (
      <div className="text-center py-12 text-muted-foreground text-sm">
        <Cpu className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p>No device provisioning requests found</p>
        <p className="text-xs">Adjust filters or wait for tenants to request devices</p>
      </div>
    );
  }
  else {
    body = (
      <DeviceSetupRequestsTable
        requests={requests}
        isMutating={isMutating}
        approvingId={approvingId}
        assigningId={assigningId}
        onView={setSelectedRequest}
        onApprove={request => handleApprove(request)}
        onReject={openReject}
        onVerify={handleVerify}
        onAssign={(request) => {
          setInstallerId("");
          setInstallerTarget(request);
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Devices Requested"
          icon={Cpu}
          value={summary?.devicesRequested ?? 0}
          loading={summaryQuery.isLoading}
        />
        <StatCard
          title="Pending Review"
          icon={Clock}
          variant="warning"
          value={summary?.pendingApproval ?? 0}
          loading={summaryQuery.isLoading}
        />
        <StatCard
          title="Approved Requests"
          icon={CheckCircle2}
          variant="success"
          value={summary?.approved ?? 0}
          loading={summaryQuery.isLoading}
        />
        <StatCard
          title="Rejected Requests"
          icon={XCircle}
          variant="danger"
          value={summary?.rejected ?? 0}
          loading={summaryQuery.isLoading}
        />
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Cpu className="h-5 w-5" />
                Device Requests
              </CardTitle>
              <CardDescription>
                Tenant-submitted device provisioning requests awaiting platform review and fulfilment
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              disabled={requestsQuery.isLoading || isExporting}
              className="bg-transparent border-input"
            >
              {isExporting
                ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                : <Download className="mr-2 h-4 w-4" />}
              Export Data
            </Button>
          </div>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search organisation, email, use case or notes…"
                value={search}
                onChange={event => setSearch(event.target.value)}
                className="pl-10"
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={setStatusFilter}
            >
              <SelectTrigger className="w-full md:w-[170px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_STATUSES}>All statuses</SelectItem>
                {STATUS_OPTIONS.map(option => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <PlatformFilterPopover
              entity="Requests"
              fields={[
                {
                  key: "priority",
                  label: "Priority",
                  type: "select",
                  options: PRIORITY_OPTIONS,
                },
                {
                  key: "organisation",
                  label: "Organisation",
                  type: "select",
                  options: organisations.map(o => ({
                    value: o, label: o,
                  })),
                },
              ]}
              value={filters}
              onApply={setFilters}
              onReset={() => setFilters(EMPTY_FILTERS)}
            />
          </div>
        </CardHeader>
        <CardContent>{body}</CardContent>
      </Card>

      <Dialog
        open={!!installerTarget}
        onOpenChange={(open) => {
          if (!open && !assignRequest.isPending)
            setInstallerTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Installer</DialogTitle>
            <DialogDescription>Choose who will handle installation for this paid request.</DialogDescription>
          </DialogHeader>
          {installerQuery.isError && <p role="alert">Could not load active installers.</p>}
          {installerQuery.isSuccess && !installerQuery.data?.data.items.length && <p>No active installers found.</p>}
          <Select
            value={installerId}
            onValueChange={setInstallerId}
            disabled={installerQuery.isLoading || assignRequest.isPending}
          >
            <SelectTrigger aria-label="Installer"><SelectValue placeholder="Select an active installer" /></SelectTrigger>
            <SelectContent>
              {installerQuery.data?.data.items.map(installer => (
                <SelectItem
                  key={installer.id}
                  value={installer.id}
                >
                  {installer.fullName}
                  {" "}
                  (
                  {installer.code}
                  )
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button
              disabled={!installerId || assignRequest.isPending}
              onClick={() => installerTarget && handleAssign(installerTarget)}
            >
              Assign Installer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RejectDeviceSetupRequestDialog
        open={!!rejectTarget}
        organisation={rejectTarget?.organisationName ?? undefined}
        isPending={rejectRequest.isPending}
        onClose={() => setRejectTarget(null)}
        onSubmit={handleReject}
      />

      <Dialog
        open={!!firstPlanTarget}
        onOpenChange={(open) => {
          if (!open && !approveRequest.isPending)
            setFirstPlanTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm first M2M plan</DialogTitle>
            <DialogDescription>
              This tenant onboarded without an M2M plan. Select only the plan the customer confirmed.
              Approval prices the available devices. The licence becomes active after payment.
            </DialogDescription>
          </DialogHeader>
          {firstPlans.isError && <p role="alert">Could not load M2M plans. Close and try again.</p>}
          {firstPlans.isSuccess && !firstPlans.data?.data.plans.length && <p>No M2M plans are available.</p>}
          <Select
            value={firstPlanCode}
            onValueChange={setFirstPlanCode}
            disabled={!firstPlans.data?.data.plans.length || approveRequest.isPending}
          >
            <SelectTrigger aria-label="Customer’s confirmed M2M plan">
              <SelectValue placeholder="Select a confirmed plan" />
            </SelectTrigger>
            <SelectContent>
              {firstPlans.data?.data.plans.map(plan => (
                <SelectItem
                  key={plan.code}
                  value={plan.code}
                >
                  {plan.name}
                  : ₦
                  {plan.perDeviceYear1Ngn.toLocaleString("en-NG")}
                  {" per device (year one)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button
              disabled={!firstPlanCode || approveRequest.isPending}
              onClick={() => firstPlanTarget && handleApprove(
                firstPlanTarget.request,
                firstPlanTarget.note,
                firstPlanCode,
              )}
            >
              Save plan and approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeviceSetupRequestDetailsDialog
        request={firstPlanTarget ? null : detailRequest}
        isLoading={detailQuery.isLoading}
        isError={detailQuery.isError}
        isBusy={isMutating}
        onRetry={() => detailQuery.refetch()}
        onClose={() => setSelectedRequest(null)}
        onApprove={handleApprove}
        onReject={openReject}
      />
    </div>
  );
}
