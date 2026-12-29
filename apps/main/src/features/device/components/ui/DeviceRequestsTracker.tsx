import type { ColumnDef } from "@tanstack/react-table";
import type { OnboardingApplicationSummary } from "@truckmoov/api/auth";
import type {
  DeviceSetupRequest, DeviceSetupRequestCharges,
} from "@truckmoov/api/fleet";
import type { FilterValues } from "@/components/shadcn/table-toolbar";
import {
  useQuery, useQueryClient,
} from "@tanstack/react-query";
import { getOnboardingStatusQueryOptions } from "@truckmoov/api/auth";
import { deviceOrdersQueryOptions } from "@truckmoov/api/auth/device-orders";
import { getTenantStockPaymentOffers } from "@truckmoov/api/auth/device-stock";
import {
  FLEET_QUERY_KEY,
  getDeviceSetupRequestQueryOptions,
  getDeviceSetupRequestsQueryOptions,
  getSimCarriersQueryOptions,
  useUpdateDeviceSetupRequestStatus,
} from "@truckmoov/api/fleet";
import { formatWithPattern } from "@truckmoov/app-core/utils/time-utils";
import {
  CalendarClock, CircleCheck, ClipboardList, Clock, CreditCard, Eye, Loader2, RefreshCw,
} from "lucide-react";
import {
  useEffect, useRef, useState,
} from "react";
import {
  Link, useSearchParams,
} from "react-router";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/shadcn/alert-dialog";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { ExportButton } from "@/components/shadcn/export-button";
import { Skeleton } from "@/components/shadcn/skeleton";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { StockInstallationBooking } from "./StockInstallationBooking";

// The design app's request badge tones (rounded-full pills, tinted by stage).
const BADGE_BASE = "rounded-full px-2.5 whitespace-nowrap";
const MUTED = "shadow-none border-muted-foreground/20 bg-muted-foreground/10 text-muted-foreground hover:bg-muted-foreground/10 dark:border-muted-foreground/20 dark:bg-muted-foreground/10 dark:text-muted-foreground";
const SCHEDULE = "shadow-none border-installation-scheduled/20 bg-installation-scheduled/10 text-installation-scheduled hover:bg-installation-scheduled/10 dark:border-installation-scheduled/20 dark:bg-installation-scheduled/10 dark:text-installation-scheduled";
const WARNING = "shadow-none border-warning/20 bg-warning/10 text-warning hover:bg-warning/10 dark:border-warning/20 dark:bg-warning/10 dark:text-warning";
const INFO = "shadow-none border-info/20 bg-info/10 text-info hover:bg-info/10 dark:border-info/20 dark:bg-info/10 dark:text-info";
const DESTRUCTIVE = "shadow-none border-destructive/20 bg-destructive/10 text-destructive hover:bg-destructive/10 dark:border-destructive/20 dark:bg-destructive/10 dark:text-destructive";

/** Devices are bought one-time per device, so an approved request waits for payment before scheduling. */
type Stage = "under_review" | "awaiting_payment" | "schedule_installation" | "installation_in_progress" | "rejected" | "cancelled";

const STAGE: Record<Stage, {
  label: string; tone: string;
}> = {
  under_review: {
    label: "Under Review", tone: MUTED,
  },
  awaiting_payment: {
    label: "Awaiting Payment", tone: WARNING,
  },
  schedule_installation: {
    label: "Schedule Installation", tone: SCHEDULE,
  },
  installation_in_progress: {
    label: "Installation In Progress", tone: INFO,
  },
  rejected: {
    label: "Rejected", tone: DESTRUCTIVE,
  },
  cancelled: {
    label: "Cancelled", tone: DESTRUCTIVE,
  },
};

/**
 * Backend statuses (setup requests and the onboarding application) mapped onto stages:
 *   under_review, pending_review, more_info                  -> Under Review
 *   approved, awaiting_payment                               -> Awaiting Payment
 *   payment_completed, ready_for_installation                -> Schedule Installation
 *   assigned, installation_scheduled, installer_assigned,
 *   installation_in_progress, in_progress, awaiting_heartbeat -> Installation In Progress
 *   rejected -> Rejected, cancelled -> Cancelled
 *   completed, provisioned, active -> no stage: as in the design, finished requests leave
 *   this list because their devices are in the Devices list.
 */
const STATUS_STAGE: Record<string, Stage | null> = {
  under_review: "under_review",
  pending_review: "under_review",
  more_info: "under_review",
  approved: "awaiting_payment",
  awaiting_payment: "awaiting_payment",
  payment_completed: "schedule_installation",
  ready_for_installation: "schedule_installation",
  assigned: "installation_in_progress",
  installation_scheduled: "installation_in_progress",
  installer_assigned: "installation_in_progress",
  installation_in_progress: "installation_in_progress",
  in_progress: "installation_in_progress",
  awaiting_heartbeat: "installation_in_progress",
  rejected: "rejected",
  cancelled: "cancelled",
  completed: null,
  provisioned: null,
  active: null,
};

function statusStage(status: string): Stage | null | undefined {
  return STATUS_STAGE[status];
}

function statusInfo(status: string) {
  const stage = statusStage(status);
  return stage
    ? STAGE[stage]
    : {
        label: status.replace(
          /_/g,
          " ",
        ), tone: MUTED,
      };
}

/** Requests the tenant can still withdraw: the platform has not approved them, so no stock is held. */
const CANCELLABLE_STATUSES = ["under_review"];

/** Statuses the stock installation API knows about: the dialog shows the booking step for these. */
const STOCK_INSTALLATION_STATUSES = [
  "payment_completed",
  "ready_for_installation",
  "installation_scheduled",
  "installer_assigned",
  "installation_in_progress",
];

function dateOnly(iso: string) {
  return formatWithPattern(
    iso,
    "MMM d, yyyy",
  );
}

function Detail({
  label, value,
}: {
  label: string; value: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>{value || "-"}</dd>
    </div>
  );
}

function RequestDetailsSection({ children }: { children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border/60 p-3 text-sm">
      <p className="mb-2 font-semibold">Request details</p>
      <dl className="grid gap-2 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

function UnderReviewNote() {
  return (
    <section className="flex items-start gap-3 rounded-xl border border-border/60 bg-muted/40 p-3 text-sm">
      <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <p className="text-muted-foreground">Waiting for approval. Once it is approved you pay for the devices and their installation, then schedule the installation.</p>
    </section>
  );
}

const CHARGE_LABEL: Record<DeviceSetupRequestCharges["lines"][number]["kind"], string> = {
  licence: "Subscription plan",
  device: "Tracking devices",
  installation: "Installation",
};

function PaymentDue({
  requestId, charges,
}: {
  requestId: string; charges: DeviceSetupRequestCharges | null;
}) {
  const offers = useQuery({
    queryKey: [
      "tenant-stock-payment-offers",
      requestId,
    ],
    queryFn: () => getTenantStockPaymentOffers(requestId),
    refetchInterval: 15_000,
  });
  return (
    <section className="space-y-3 rounded-xl border border-warning/40 bg-warning/5 p-3 text-sm">
      <p className="font-semibold">Payment due</p>
      {charges && (
        <dl className="space-y-1">
          {charges.lines.map(line => (
            <div
              key={line.kind}
              className="flex justify-between gap-4"
            >
              <dt className="text-muted-foreground">{`${CHARGE_LABEL[line.kind]}${line.quantity > 1 ? ` (${line.quantity} × ${formatCurrency(line.unitPriceNgn)})` : ""}`}</dt>
              <dd>{formatCurrency(line.amountNgn)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-4 border-t border-border/60 pt-1 font-semibold">
            <dt>Total</dt>
            <dd>{formatCurrency(charges.totalNgn)}</dd>
          </div>
        </dl>
      )}
      <p className="text-muted-foreground">Devices are a one-time purchase and stay yours. Pay to reserve them, then schedule the installation.</p>
      {offers.isError && (
        <p
          role="alert"
          className="text-destructive"
        >
          Could not load the payment link. Reopen the request to try again.
        </p>
      )}
      {offers.data?.length === 0 && <p className="text-muted-foreground">We will email you a payment link as soon as devices are reserved for this request.</p>}
      <div className="flex flex-wrap gap-2">
        {offers.data?.map(offer => (
          <Button
            key={offer.id}
            asChild
          >
            <Link to={offer.path}>
              <CreditCard className="mr-2 h-4 w-4" />
              {`Pay for ${offer.quantity} × ${offer.manufacturer} ${offer.model}`}
            </Link>
          </Button>
        ))}
      </div>
    </section>
  );
}

function RejectedNote({ reason }: { reason: string }) {
  return (
    <section className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm">
      <p className="mb-1 font-semibold">Request rejected</p>
      <p className="text-muted-foreground">{reason}</p>
    </section>
  );
}

const DIALOG_CLASS = "max-h-[85vh] overflow-y-auto sm:max-w-3xl";

function RequestDetailsDialog({
  requestId, onOpenChange, focusBooking,
}: {
  requestId: string | null; onOpenChange: (open: boolean) => void; focusBooking?: boolean;
}) {
  const detailQuery = useQuery({
    ...getDeviceSetupRequestQueryOptions(requestId ?? ""),
    enabled: Boolean(requestId),
  });
  const cancelRequest = useUpdateDeviceSetupRequestStatus();
  const [
    confirmCancel,
    setConfirmCancel,
  ] = useState(false);
  const request = detailQuery.data?.data;
  const info = request ? statusInfo(request.status) : null;
  const stage = request ? statusStage(request.status) : null;
  const carriersQuery = useQuery({
    ...getSimCarriersQueryOptions(),
    enabled: Boolean(request?.carrierId),
  });
  const carrier = carriersQuery.data?.data.find(c => c.id === request?.carrierId);
  const rejectionReason = request?.status === "rejected"
    ? [...request.timeline].reverse().find(item => item.status === "rejected")?.note
    : null;

  const cancel = () => {
    if (!request)
      return;
    cancelRequest.mutate(
      {
        id: request.id, data: { status: "cancelled" },
      },
      {
        onSuccess: () => {
          toast.success("Request cancelled");
          setConfirmCancel(false);
          onOpenChange(false);
        },
        onError: (error) => {
          setConfirmCancel(false);
          toast.error(error.message);
        },
      },
    );
  };

  return (
    <Dialog
      open={Boolean(requestId)}
      onOpenChange={onOpenChange}
    >
      <DialogContent className={DIALOG_CLASS}>
        {!request
          ? (
              <div className="flex justify-center py-10">
                <DialogTitle className="sr-only">Device request</DialogTitle>
                <DialogDescription className="sr-only">Loading the request details</DialogDescription>
                {detailQuery.isError
                  ? <p className="text-sm text-destructive">{detailQuery.error.message}</p>
                  : <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
              </div>
            )
          : (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    {request.quantity}
                    {" "}
                    × devices
                    <Badge className={cn(
                      BADGE_BASE,
                      info?.tone,
                    )}
                    >
                      {info?.label}
                    </Badge>
                  </DialogTitle>
                  <DialogDescription>
                    Reference
                    {" "}
                    {request.referenceNumber}
                    {" "}
                    · submitted
                    {" "}
                    {formatWithPattern(
                      request.createdAt,
                      "MMM d, yyyy 'at' HH:mm",
                    )}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-5">
                  <RequestDetailsSection>
                    <Detail
                      label="Number of Devices Requested"
                      value={request.quantity}
                    />
                    <Detail
                      label="Manufacturer"
                      value={request.manufacturer}
                    />
                    <Detail
                      label="Model"
                      value={request.model}
                    />
                    {/* Requests submitted without a SIM have no carrierId, so SIM Carrier shows "-". */}
                    <Detail
                      label="SIM Carrier"
                      value={carrier?.name}
                    />
                    <Detail
                      label="Use Case"
                      value={request.useCase}
                    />
                    <Detail
                      label="Additional Notes"
                      value={request.notes && <span className="whitespace-pre-line">{request.notes}</span>}
                    />
                  </RequestDetailsSection>
                  {stage === "under_review" && <UnderReviewNote />}
                  {stage === "awaiting_payment" && (
                    <PaymentDue
                      requestId={request.id}
                      charges={request.charges}
                    />
                  )}
                  {STOCK_INSTALLATION_STATUSES.includes(request.status) && (
                    <StockInstallationBooking
                      requestId={request.id}
                      focus={focusBooking}
                      ready={request.status === "ready_for_installation"}
                    />
                  )}
                  {rejectionReason && <RejectedNote reason={rejectionReason} />}
                </div>
                <DialogFooter>
                  {CANCELLABLE_STATUSES.includes(request.status) && (
                    <Button
                      variant="outline"
                      className="text-destructive"
                      onClick={() => setConfirmCancel(true)}
                      disabled={cancelRequest.isPending}
                    >
                      Cancel request
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                  >
                    Close
                  </Button>
                </DialogFooter>
                <AlertDialog
                  open={confirmCancel}
                  onOpenChange={setConfirmCancel}
                >
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Cancel this device request?</AlertDialogTitle>
                      <AlertDialogDescription>
                        {request.referenceNumber}
                        {" "}
                        for
                        {" "}
                        {request.quantity}
                        {" "}
                        {request.quantity === 1 ? "device" : "devices"}
                        {" "}
                        will be withdrawn from review. You can submit a new request at any time.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel disabled={cancelRequest.isPending}>Keep request</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={(e) => {
                          e.preventDefault();
                          cancel();
                        }}
                        disabled={cancelRequest.isPending}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        {cancelRequest.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Cancel request
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}
      </DialogContent>
    </Dialog>
  );
}

const INSTALLATION_STATUS_LABELS: Record<string, string> = {
  unassigned: "Awaiting Installer",
  assigned: "Installer Assigned",
  scheduled: "Scheduled",
  in_progress: "In Progress",
  overdue: "Overdue",
  issue_reported: "Issue Reported",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** Where an onboarding device request has reached, expressed as a request status. */
function onboardingStatusKey(application: OnboardingApplicationSummary): string {
  if (application.status === "rejected")
    return "rejected";
  if (application.status !== "approved")
    return "pending_review";

  switch (application.stage) {
    case "payment":
      return "awaiting_payment";
    case "installation_scheduling":
      return "ready_for_installation";
    case "installation":
      return "in_progress";
    case "connectivity_verification":
    case "fleet_ready":
      return "provisioned";
    default:
      return "approved";
  }
}

function OnboardingRequestDetailsDialog({
  application, onOpenChange,
}: {
  application: OnboardingApplicationSummary | null;
  onOpenChange: (open: boolean) => void;
}) {
  const statusKey = application ? onboardingStatusKey(application) : null;
  const info = statusKey ? statusInfo(statusKey) : null;
  const stage = statusKey ? statusStage(statusKey) : null;
  const useCases = application?.deviceRequests
    .map(request => request.useCase)
    .filter(Boolean)
    .join(" · ");
  const notes = application?.deviceRequests
    .map(request => request.notes)
    .filter(Boolean)
    .join("\n");

  return (
    <Dialog
      open={Boolean(application)}
      onOpenChange={onOpenChange}
    >
      <DialogContent className={DIALOG_CLASS}>
        {application && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {application.requestedDevices}
                {" "}
                × devices
                <Badge className={cn(
                  BADGE_BASE,
                  info?.tone,
                )}
                >
                  {info?.label}
                </Badge>
              </DialogTitle>
              <DialogDescription>
                Reference
                {" "}
                {application.reference}
                {" "}
                · submitted
                {" "}
                {dateOnly(application.submittedAt ?? application.createdAt)}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-5">
              <RequestDetailsSection>
                <Detail
                  label="Number of Devices Requested"
                  value={application.requestedDevices}
                />
                {/* ponytail: the onboarding summary carries no manufacturer, model or SIM carrier. */}
                <Detail
                  label="Manufacturer"
                  value={null}
                />
                <Detail
                  label="Model"
                  value={null}
                />
                <Detail
                  label="SIM Carrier"
                  value={null}
                />
                <Detail
                  label="Use Case"
                  value={useCases}
                />
                <Detail
                  label="Additional Notes"
                  value={notes && <span className="whitespace-pre-line">{notes}</span>}
                />
              </RequestDetailsSection>
              {stage === "under_review" && <UnderReviewNote />}
              {application.installation && (
                <section className="rounded-xl border border-border/60 p-3 text-sm">
                  <p className="mb-2 font-semibold">Installation</p>
                  <dl className="grid gap-2 sm:grid-cols-2">
                    <Detail
                      label="Order"
                      value={application.installation.orderNumber}
                    />
                    <Detail
                      label="Status"
                      value={INSTALLATION_STATUS_LABELS[application.installation.status]
                        ?? application.installation.status.replace(
                          /_/g,
                          " ",
                        )}
                    />
                    <Detail
                      label="Scheduled"
                      value={application.installation.scheduledDate
                        ? dateOnly(application.installation.scheduledDate)
                        : "Not scheduled"}
                    />
                    <Detail
                      label="Time Slot"
                      value={application.installation.timeSlotLabel ?? application.installation.timeSlot}
                    />
                  </dl>
                </section>
              )}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

type RequestRow = {
  id: string;
  kind: "setup" | "onboarding";
  reference: string;
  quantity: number;
  manufacturer: string;
  model: string;
  useCase: string;
  submittedAt: string | null;
  statusKey: string;
};

type OpenRequest
  = | {
    kind: "setup"; id: string;
  }
  | { kind: "onboarding" }
  | null;

/** Finished requests: they leave the list and their devices join the Devices list. */
const COMPLETED_STATUSES = new Set(Object.keys(STATUS_STAGE).filter(status => STATUS_STAGE[status] === null));
const INSTALLATION_STATUSES = new Set(Object.keys(STATUS_STAGE).filter(status => STATUS_STAGE[status] === "installation_in_progress"));
const INSTALLATION_REFRESH_MS = 30_000;

// The design's status filter, one option per stage.
const STATUS_OPTIONS = Object.values(STAGE).map(({ label }) => ({
  value: label, label,
}));

const TABLE_CLASS = "min-w-max table-auto whitespace-nowrap [&_th]:whitespace-nowrap [&_th]:px-5 [&_td]:px-5 [&_td]:py-4";
const ROW_BUTTON_CLASS = "border border-border bg-transparent hover:bg-secondary hover:text-foreground h-8 rounded-lg px-3 text-xs";

function itemLabel(quantity: number) {
  return `${quantity} ${quantity === 1 ? "Device" : "Devices"}`;
}

function submittedLabel(iso: string | null) {
  return iso
    ? formatWithPattern(
        iso,
        "d MMM yyyy, HH:mm",
      )
    : "-";
}

function dayKey(iso: string | null) {
  return iso
    ? formatWithPattern(
        iso,
        "yyyy-MM-dd",
      )
    : "";
}

/**
 * The design app's "My Device Requests" list: setup requests plus the onboarding
 * application's device request. `withKpis` adds the Device Requests tab's KPI row.
 */
export function DeviceRequestsTracker({ withKpis = false }: { withKpis?: boolean }) {
  const queryClient = useQueryClient();
  const requestsQuery = useQuery({
    ...getDeviceSetupRequestsQueryOptions(),
    refetchInterval: query => query.state.data?.data.some(request => INSTALLATION_STATUSES.has(request.status))
      ? INSTALLATION_REFRESH_MS
      : false,
  });
  const [
    params,
    setParams,
  ] = useSearchParams();
  const onboardingQuery = useQuery({
    ...getOnboardingStatusQueryOptions(),
    refetchInterval: query => query.state.data?.data.application?.stage === "installation"
      ? INSTALLATION_REFRESH_MS
      : false,
  });
  // A pay-first order also records a setup request under the order id; it is listed under My Device Orders.
  const deviceOrders = useQuery(deviceOrdersQueryOptions());
  const orderIds = new Set((deviceOrders.data?.orders ?? []).map(order => order.id));
  const requests: DeviceSetupRequest[] = (requestsQuery.data?.data ?? []).filter(request => !orderIds.has(request.id));
  const application = onboardingQuery.data?.data.application ?? null;
  const onboardingStatus = application ? onboardingStatusKey(application) : null;
  const completedRequestsRef = useRef<Set<string> | null>(null);

  // A request reaching a completed status means new devices: refresh the device list.
  useEffect(
    () => {
      if (!requestsQuery.data)
        return;
      const completedIds = [
        ...requestsQuery.data.data
          .filter(request => COMPLETED_STATUSES.has(request.status))
          .map(request => request.id),
        ...(application && onboardingStatus && COMPLETED_STATUSES.has(onboardingStatus) ? [application.id] : []),
      ];
      const previous = completedRequestsRef.current;
      completedRequestsRef.current = new Set(completedIds);
      if (previous && completedIds.some(id => !previous.has(id))) {
        void queryClient.invalidateQueries(
          {
            queryKey: [
              "fleet",
              "devices",
            ],
          },
        );
        void queryClient.invalidateQueries(
          { queryKey: FLEET_QUERY_KEY.devicesSummary },
        );
      }
    },
    [
      application,
      onboardingStatus,
      queryClient,
      requestsQuery.data,
    ],
  );
  const [
    openRequest,
    setOpenRequest,
  ] = useState<OpenRequest>(null);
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
  const linkedRequest = params.get("request");
  const selectedRequest = openRequest?.kind === "setup" ? openRequest.id : linkedRequest;
  const closeRequest = () => {
    setOpenRequest(null);
    if (linkedRequest) {
      const next = new URLSearchParams(params);
      next.delete("request");
      setParams(
        next,
        { replace: true },
      );
    }
  };

  const onboardingRow: RequestRow | null = application
    && application.status !== "draft"
    && onboardingStatus
    && application.requestedDevices > 0
    ? {
        id: application.id,
        kind: "onboarding",
        reference: application.reference,
        quantity: application.requestedDevices,
        // ponytail: the onboarding summary carries no manufacturer or model.
        manufacturer: "-",
        model: "-",
        useCase: application.deviceRequests
          .map(request => request.useCase)
          .filter(Boolean)
          .join(" · ") || "Onboarding request",
        submittedAt: application.submittedAt ?? application.createdAt,
        statusKey: onboardingStatus,
      }
    : null;

  // As in the design, completed requests are not listed: their devices are in the Devices list.
  const allRows: RequestRow[] = [
    ...(onboardingRow ? [onboardingRow] : []),
    ...requests.map(request => ({
      id: request.id,
      kind: "setup" as const,
      reference: request.referenceNumber,
      quantity: request.quantity,
      manufacturer: request.manufacturer || "-",
      model: request.model || "-",
      useCase: request.useCase || "-",
      submittedAt: request.createdAt,
      statusKey: request.status,
    })),
  ];
  const rows = allRows.filter(row => !COMPLETED_STATUSES.has(row.statusKey));

  const term = search.trim().toLowerCase();
  const submitted = filters.submitted?.enabled ? filters.submitted.date : undefined;
  const range = filters.range?.enabled ? filters.range : undefined;
  const shown = rows.filter((row) => {
    const label = statusInfo(row.statusKey).label;
    if (status !== "all" && label !== status)
      return false;
    if (term && ![
      row.reference,
      row.manufacturer,
      row.model,
      row.useCase,
      label,
      String(row.quantity),
    ].some(value => value.toLowerCase().includes(term))) {
      return false;
    }
    const day = dayKey(row.submittedAt);
    if (submitted && day !== submitted)
      return false;
    if (range?.dateFrom && day < range.dateFrom)
      return false;
    if (range?.dateTo && day > range.dateTo)
      return false;
    return true;
  });

  const openRow = (row: RequestRow) => setOpenRequest(
    row.kind === "onboarding"
      ? { kind: "onboarding" }
      : {
          kind: "setup", id: row.id,
        },
  );

  const stageCount = (stage: Stage) => rows.filter(r => statusStage(r.statusKey) === stage).length;
  const kpis = [
    {
      label: "Total Requests", value: rows.length, icon: ClipboardList, tone: "text-primary", bg: "bg-primary/10",
    },
    {
      label: "Under Review", value: stageCount("under_review"), icon: Clock, tone: "text-warning", bg: "bg-warning/10",
    },
    {
      label: "Awaiting Payment", value: stageCount("awaiting_payment"), icon: CreditCard, tone: "text-warning", bg: "bg-warning/10",
    },
    {
      label: "Schedule Installation", value: stageCount("schedule_installation"), icon: CalendarClock, tone: "text-installation-scheduled", bg: "bg-installation-scheduled/10",
    },
    {
      label: "Installation In Progress", value: stageCount("installation_in_progress"), icon: RefreshCw, tone: "text-info", bg: "bg-info/10",
    },
  ];
  const kpiPending = requestsQuery.isLoading || onboardingQuery.isLoading;

  const requestColumns: ColumnDef<RequestRow>[] = [
    {
      id: "reference",
      header: "Reference",
      enableSorting: false,
      meta: { className: "min-w-[170px]" },
      cell: ({ row }) => (
        <Button
          variant="link"
          className="h-auto p-0 font-mono"
          onClick={() => openRow(row.original)}
          aria-label={`View request ${row.original.reference}`}
        >
          {row.original.reference}
        </Button>
      ),
    },
    {
      id: "item",
      header: "Item",
      enableSorting: false,
      cell: ({ row }) => itemLabel(row.original.quantity),
    },
    {
      accessorKey: "manufacturer",
      header: "Manufacturer",
      enableSorting: false,
    },
    {
      accessorKey: "model",
      header: "Model",
      enableSorting: false,
    },
    {
      accessorKey: "useCase",
      header: "Use Case",
      enableSorting: false,
    },
    {
      id: "status",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => {
        const info = statusInfo(row.original.statusKey);
        return (
          <Badge className={cn(
            BADGE_BASE,
            info.tone,
          )}
          >
            {info.label}
          </Badge>
        );
      },
    },
    {
      id: "submittedAt",
      header: "Date Submitted",
      enableSorting: false,
      meta: { className: "text-sm" },
      cell: ({ row }) => submittedLabel(row.original.submittedAt),
    },
    {
      id: "action",
      header: "Action",
      enableSorting: false,
      meta: { className: "text-right" },
      cell: ({ row }) => (
        <Button
          variant="outline"
          size="sm"
          className={ROW_BUTTON_CLASS}
          onClick={() => openRow(row.original)}
        >
          <Eye className="mr-1.5 h-3.5 w-3.5" />
          View Details
        </Button>
      ),
    },
  ];

  return (
    <>
      {withKpis && (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-5">
          {kpis.map(k => (
            <div
              key={k.label}
              className="rounded-2xl surface-sleek text-card-foreground"
            >
              <div className="p-4">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-lg shrink-0",
                    k.bg,
                  )}
                  >
                    <k.icon className={cn(
                      "h-5 w-5",
                      k.tone,
                    )}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-muted-foreground truncate">{k.label}</p>
                    {kpiPending
                      ? <Skeleton className="mt-1 h-7 w-12" />
                      : (
                          <p className={cn(
                            "text-xl font-bold mt-1 truncate",
                            k.tone,
                          )}
                          >
                            {k.value}
                          </p>
                        )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="surface-sleek text-card-foreground rounded-2xl">
        <div className="flex flex-col space-y-1.5 p-6 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex w-full min-w-0 items-start gap-2 sm:w-auto sm:flex-1">
              <ClipboardList className="h-5 w-5 shrink-0 text-primary" />
              <div>
                <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display">My Device Requests</h3>
                <p className="text-sm text-muted-foreground">
                  Track every device request from review through to installation. Once installation is complete, the devices move to your Devices list.
                </p>
              </div>
            </div>
            <ExportButton
              rows={shown}
              filename="device-requests"
              columns={[
                {
                  header: "Reference", accessor: r => r.reference,
                },
                {
                  header: "Item", accessor: r => itemLabel(r.quantity),
                },
                {
                  header: "Manufacturer", accessor: r => r.manufacturer,
                },
                {
                  header: "Model", accessor: r => r.model,
                },
                {
                  header: "Use Case", accessor: r => r.useCase,
                },
                {
                  header: "Status", accessor: r => statusInfo(r.statusKey).label,
                },
                {
                  header: "Date Submitted", accessor: r => submittedLabel(r.submittedAt),
                },
              ]}
            />
          </div>
          <TableToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by manufacturer, model, use case or reference…"
            status={status}
            onStatusChange={setStatus}
            statusOptions={STATUS_OPTIONS}
            filterEntity="device requests"
            filterValues={filters}
            onFiltersApply={setFilters}
            filterFields={[
              {
                type: "date", key: "submitted", label: "Submission date",
              },
              {
                type: "daterange", key: "range", label: "Custom date range",
              },
            ]}
          />
        </div>
        <div className="p-6 pt-0">
          <div className="overflow-x-auto rounded-xl border border-border/60">
            <DataTable
              className={TABLE_CLASS}
              columns={requestColumns}
              data={shown}
              isLoading={requestsQuery.isLoading || onboardingQuery.isLoading}
              isError={requestsQuery.isError}
              errorMessage={requestsQuery.error?.message}
              onRetry={() => void requestsQuery.refetch()}
              hasActiveFilters={rows.length > 0}
              emptyState="No device requests yet. Use “Request Device” to start."
              filteredEmptyState="No requests match your search or filters."
            />
          </div>
        </div>
        <RequestDetailsDialog
          requestId={selectedRequest}
          focusBooking={!openRequest && Boolean(linkedRequest)}
          onOpenChange={open => !open && closeRequest()}
        />
        <OnboardingRequestDetailsDialog
          application={openRequest?.kind === "onboarding" ? application : null}
          onOpenChange={open => !open && setOpenRequest(null)}
        />
      </div>
    </>
  );
}
