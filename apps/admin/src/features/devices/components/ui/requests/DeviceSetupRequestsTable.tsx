import type { SystemDeviceSetupRequest } from "@truckmoov/api/auth";
import {
  formatRelative, formatWithPattern,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Eye,
  Loader2,
  ThumbsDown,
  ThumbsUp,
  UserPlus,
} from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shadcn/table";
import {
  getApprovedStage, getQueueStatusConfig, isPendingReview,
} from "./deviceSetupConfig";

type Props = {
  requests: SystemDeviceSetupRequest[];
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
  return (
    <div className="overflow-x-auto rounded-md border">
      <Table className="w-max min-w-full table-auto [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap">
        <TableHeader>
          <TableRow>
            <TableHead>TENANT</TableHead>
            <TableHead>Request Email</TableHead>
            <TableHead>Quantity</TableHead>
            <TableHead className="whitespace-nowrap">Manufacturer/Model</TableHead>
            <TableHead>Use Case</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Date Requested</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.map((request) => {
            const status = getQueueStatusConfig(request.status);
            const stage = getApprovedStage(request.status);
            const isPending = !readOnly && isPendingReview(request.status);
            const ready = request.status === "ready_for_installation" && !request.stockManaged;
            return (
              <TableRow key={request.id}>
                <TableCell>
                  <div className="font-medium">
                    {request.organisationName ?? request.tenantId.slice(
                      0,
                      8,
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{request.requestingEmail || "-"}</TableCell>
                <TableCell>{request.quantity ?? 1}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {[
                    request.manufacturer,
                    request.model,
                  ].filter(Boolean).join(" / ") || "-"}
                </TableCell>
                <TableCell>{request.useCase || "-"}</TableCell>
                <TableCell>
                  <Badge
                    variant="outline"
                    className={status.className}
                  >
                    {status.label}
                  </Badge>
                  {stage && <p className="mt-1 text-xs text-muted-foreground whitespace-nowrap">{stage}</p>}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                  <div>
                    {formatWithPattern(
                      request.createdAt,
                      "MMM d, yyyy",
                    )}
                  </div>
                  <div className="text-xs opacity-70">{formatRelative(request.createdAt)}</div>
                </TableCell>
                <TableCell className="text-right">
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
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
