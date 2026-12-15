import type { ColumnDef } from "@tanstack/react-table";
import type { SystemDeviceSetupRequest } from "@truckmoov/api/auth";
import type { ReactNode } from "react";
import {
  formatRelative, formatWithPattern,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Cpu,
  Eye,
  Loader2,
  ThumbsDown,
  ThumbsUp,
  UserPlus,
} from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import {
  getApprovedStage, getQueueStatusConfig, isPendingReview,
} from "./deviceSetupConfig";

type Props = {
  requests: SystemDeviceSetupRequest[];
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  emptyState?: ReactNode;
  hasActiveFilters?: boolean;
  isMutating: boolean;
  approvingId: string | null;
  assigningId: string | null;
  onView: (request: SystemDeviceSetupRequest) => void;
  onApprove: (request: SystemDeviceSetupRequest) => void;
  onReject: (request: SystemDeviceSetupRequest) => void;
  onVerify: (request: SystemDeviceSetupRequest) => void;
  onAssign: (request: SystemDeviceSetupRequest) => void;
  /** Order Management monitors requests without deciding them: View details only. */
  readOnly?: boolean;
};

/** The design app's Device Requests table. */
export function DeviceSetupRequestsTable({
  requests,
  isLoading,
  isError,
  onRetry,
  emptyState,
  hasActiveFilters,
  isMutating,
  approvingId,
  assigningId,
  onView,
  onApprove,
  onReject,
  onVerify,
  onAssign,
  readOnly = false,
}: Props) {
  const columns: ColumnDef<SystemDeviceSetupRequest>[] = [
    {
      id: "tenant",
      header: "TENANT",
      cell: ({ row: { original: request } }) => (
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <Cpu className="h-5 w-5" />
          </span>
          <div className="font-medium">
            {request.organisationName ?? request.tenantId.slice(
              0,
              8,
            )}
          </div>
        </div>
      ),
    },
    {
      id: "email",
      header: "Request Email",
      meta: { className: "text-sm text-muted-foreground" },
      cell: ({ row: { original: request } }) => request.requestingEmail || "-",
    },
    {
      id: "quantity",
      header: "Quantity",
      cell: ({ row: { original: request } }) => request.quantity ?? 1,
    },
    {
      id: "model",
      header: "Manufacturer/Model",
      cell: ({ row: { original: request } }) => [
        request.manufacturer,
        request.model,
      ].filter(Boolean).join(" / ") || "-",
    },
    {
      id: "useCase",
      header: "Use Case",
      cell: ({ row: { original: request } }) => request.useCase || "-",
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row: { original: request } }) => {
        const status = getQueueStatusConfig(request.status);
        const stage = getApprovedStage(request.status);
        return (
          <>
            <Badge
              variant="outline"
              className={status.className}
            >
              {status.label}
            </Badge>
            {stage && <p className="mt-1 text-xs text-muted-foreground whitespace-nowrap">{stage}</p>}
          </>
        );
      },
    },
    {
      id: "createdAt",
      header: "Date Requested",
      meta: { className: "text-sm text-muted-foreground" },
      cell: ({ row: { original: request } }) => (
        <>
          <div>
            {formatWithPattern(
              request.createdAt,
              "MMM d, yyyy",
            )}
          </div>
          <div className="text-xs opacity-70">{formatRelative(request.createdAt)}</div>
        </>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      meta: { className: "text-right" },
      cell: ({ row: { original: request } }) => {
        const isPending = !readOnly && isPendingReview(request.status) && !!request.needsPlatform;
        const ready = request.status === "ready_for_installation" && !request.stockManaged;
        return (
          <div className="flex items-center justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              className="h-8"
              onClick={() => onView(request)}
            >
              <Eye className="h-3.5 w-3.5 mr-1.5" />
              View details
            </Button>
            {isPending && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8"
                  disabled={isMutating}
                  onClick={() => onApprove(request)}
                >
                  {approvingId === request.id
                    ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    : <ThumbsUp className="h-3.5 w-3.5 mr-1.5" />}
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-destructive hover:text-destructive"
                  disabled={isMutating}
                  onClick={() => onReject(request)}
                >
                  <ThumbsDown className="h-3.5 w-3.5 mr-1.5" />
                  Reject
                </Button>
              </>
            )}
            {!readOnly && isPendingReview(request.status) && !request.needsPlatform && (
              <span className="text-xs text-muted-foreground">With device partners</span>
            )}
            {!readOnly && request.status === "awaiting_payment" && (
              <Button
                size="sm"
                variant="outline"
                className="h-8"
                disabled={isMutating}
                onClick={() => onVerify(request)}
              >
                Verify Payment
              </Button>
            )}
            {!readOnly && ready && (
              <Button
                size="sm"
                variant="outline"
                className="h-8"
                disabled={isMutating}
                onClick={() => onAssign(request)}
              >
                {assigningId === request.id
                  ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  : <UserPlus className="h-3.5 w-3.5 mr-1.5" />}
                Assign Installer
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="overflow-x-auto rounded-md border">
      <DataTable
        columns={columns}
        data={requests}
        className="w-max min-w-full table-auto"
        isLoading={isLoading}
        isError={isError}
        errorMessage="Unable to load setup requests."
        onRetry={onRetry}
        emptyState={emptyState}
        filteredEmptyState={emptyState}
        hasActiveFilters={hasActiveFilters}
      />
    </div>
  );
}
