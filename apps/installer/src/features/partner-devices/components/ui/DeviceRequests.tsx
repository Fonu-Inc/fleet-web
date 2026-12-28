import type { PartnerDeviceRequest } from "@truckmoov/api/auth/device-partner";
import {
  useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  partnerDeviceRequestsQueryOptions, useApprovePartnerDeviceRequest,
} from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import { Inbox } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Label } from "@/components/shadcn/label";
import { Textarea } from "@/components/shadcn/textarea";
import {
  assignRestSummary, planAssignRest,
} from "@/features/partner-devices/utils/requestApproval";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

const STATUS: Record<string, string> = {
  under_review: "Waiting for you",
  awaiting_payment: "Awaiting payment",
  ready_for_installation: "Ready to book",
  installation_in_progress: "Installation",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Rejected",
};

function deviceOf(r: PartnerDeviceRequest) {
  return [
    r.manufacturer,
    r.model,
  ].filter(Boolean).join(" ") || "Any model";
}
const customerOf = (r: PartnerDeviceRequest) => r.organisation ?? r.requestingEmail ?? "Customer";
function placeOf(r: PartnerDeviceRequest) {
  return r.pickupLocationName ?? ([
    r.city,
    r.state,
  ].filter(Boolean).join(", ") || "-");
}

function Detail({
  label, value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="truncate text-sm font-medium">{value}</p>
    </div>
  );
}

/** One request: who asked, for what, and either the units to pick or the units already held. */
function RequestDialog({
  request, onClose,
}: {
  request: PartnerDeviceRequest | null;
  onClose: () => void;
}) {
  const approve = useApprovePartnerDeviceRequest();
  const queryClient = useQueryClient();
  const [
    ticked,
    setPicked,
  ] = useState<string[]>([]);
  const [
    confirming,
    setConfirming,
  ] = useState(false);
  const [
    note,
    setNote,
  ] = useState("");
  const waiting = request?.status === "under_review";
  const needed = request?.quantity ?? 0;
  const available = request?.availableImeis ?? [];
  // A ticked unit another request just took drops out once the list refreshes.
  const picked = ticked.filter(imei => available.includes(imei));
  const plan = planAssignRest({
    needed, available: available.length, picked: picked.length, waitForRemainder: !!request?.waitForRemainder,
  });
  const enough = picked.length === needed || (!!request?.waitForRemainder && picked.length > 0 && picked.length <= needed);

  const close = () => {
    setPicked([]);
    setNote("");
    setConfirming(false);
    onClose();
  };
  const toggle = (imei: string) => setPicked(picked.includes(imei)
    ? picked.filter(x => x !== imei)
    : [
        ...picked,
        imei,
      ].slice(
        0,
        needed,
      ));
  const submit = (fillRest: boolean) => {
    if (!request)
      return;
    approve.mutate(
      {
        id: request.id, imeis: picked, note: note.trim() || undefined, ...(fillRest ? { fillRest } : {}),
      },
      {
        onSuccess: () => {
          toast.success(`${request.referenceNumber} approved. ${customerOf(request)} can now book installation.`);
          close();
        },
        onError: (error) => {
          toast.error(error.message);
          setConfirming(false);
          void queryClient.invalidateQueries({ queryKey: partnerDeviceRequestsQueryOptions().queryKey });
        },
      },
    );
  };

  return (
    <Dialog
      open={!!request}
      onOpenChange={open => !open && close()}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {request && (
          <>
            <DialogHeader>
              <DialogTitle>{request.referenceNumber}</DialogTitle>
              <DialogDescription>
                {waiting ? "Tick the units you will send, or let the system pick some or all of them. They are held for this customer until they pay." : STATUS[request.status] ?? request.status}
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3 rounded-xl border p-3">
              <Detail
                label="Customer"
                value={customerOf(request)}
              />
              <Detail
                label="Device"
                value={`${request.quantity} × ${deviceOf(request)}`}
              />
              <Detail
                label="Pickup"
                value={placeOf(request)}
              />
              <Detail
                label="Requested"
                value={formatDayMonthYearTime(request.createdAt)}
              />
            </div>
            {waiting
              ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label>Units</Label>
                      <span className="text-xs text-muted-foreground">
                        {picked.length}
                        {" of "}
                        {needed}
                        {" picked"}
                      </span>
                    </div>
                    {request.availableImeis.length
                      ? (
                          <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border p-2">
                            {request.availableImeis.map(imei => (
                              <label
                                key={imei}
                                className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 font-mono text-sm hover:bg-muted"
                              >
                                <Checkbox
                                  checked={picked.includes(imei)}
                                  disabled={confirming}
                                  onCheckedChange={() => toggle(imei)}
                                />
                                {imei}
                              </label>
                            ))}
                          </div>
                        )
                      : <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">No units of this model in stock.</p>}
                    {request.waitForRemainder && (
                      <p className="text-xs text-muted-foreground">This customer agreed to wait for any units you can't send now.</p>
                    )}
                    {plan.moreNeeded > 0 && (
                      <p className="text-xs text-destructive">
                        {`You need ${plan.moreNeeded} more unit${plan.moreNeeded === 1 ? "" : "s"} of this model in stock to approve this request.`}
                      </p>
                    )}
                    <div className="space-y-1.5">
                      <Label htmlFor="request-note">Note (optional)</Label>
                      <Textarea
                        id="request-note"
                        rows={2}
                        maxLength={500}
                        value={note}
                        onChange={e => setNote(e.target.value)}
                      />
                    </div>
                  </div>
                )
              : (
                  <div className="space-y-1.5">
                    <Label>Units held for this customer</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {request.heldImeis.map(imei => (
                        <span
                          key={imei}
                          className="rounded-md bg-muted px-2 py-1 font-mono text-xs"
                        >
                          {imei}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
            {waiting && confirming && (
              <div
                role="alert"
                className="space-y-1 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm"
              >
                <p className="font-medium">Approve this request?</p>
                <p className="text-muted-foreground">{assignRestSummary(plan)}</p>
                <p className="text-xs text-muted-foreground">Approval can't be undone.</p>
              </div>
            )}
            {waiting && (
              <DialogFooter className="gap-2">
                {confirming
                  ? (
                      <>
                        <Button
                          variant="outline"
                          disabled={approve.isPending}
                          onClick={() => setConfirming(false)}
                        >
                          Go back
                        </Button>
                        <Button
                          disabled={approve.isPending}
                          onClick={() => submit(true)}
                        >
                          {approve.isPending ? "Approving…" : "Approve"}
                        </Button>
                      </>
                    )
                  : (
                      <>
                        <Button
                          variant="outline"
                          onClick={close}
                        >
                          Cancel
                        </Button>
                        {plan.show && (
                          <Button
                            variant="outline"
                            disabled={!plan.enabled || approve.isPending}
                            onClick={() => setConfirming(true)}
                          >
                            {plan.label}
                          </Button>
                        )}
                        <Button
                          disabled={!enough || approve.isPending}
                          onClick={() => submit(false)}
                        >
                          {approve.isPending ? "Approving…" : "Approve"}
                        </Button>
                      </>
                    )}
              </DialogFooter>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Customer device requests for this partner's models: approve the waiting ones, follow the ones it took. */
export function DeviceRequests() {
  const list = useQuery(partnerDeviceRequestsQueryOptions());
  const requests = list.data?.requests ?? [];
  const [
    openId,
    setOpenId,
  ] = useState<string | null>(null);
  const open = requests.find(r => r.id === openId) ?? null;

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle>Device Requests</CardTitle>
        <CardDescription>Customers asking for a model you stock. The first partner to approve takes the request.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {list.isLoading && <p className="text-sm text-muted-foreground">Loading requests…</p>}
        {!list.isLoading && !requests.length && (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            <Inbox className="h-6 w-6" />
            No device requests for your models right now.
          </div>
        )}
        {requests.map(r => (
          <button
            key={r.id}
            type="button"
            onClick={() => setOpenId(r.id)}
            className="flex w-full flex-col gap-2 rounded-xl border p-3 text-left transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {customerOf(r)}
                <span className="ml-2 font-mono text-xs text-muted-foreground">{r.referenceNumber}</span>
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {`${r.quantity} × ${deviceOf(r)} · ${placeOf(r)} · ${formatDayMonthYearTime(r.createdAt)}`}
              </p>
            </div>
            <ToneBadge className="shrink-0 self-start whitespace-nowrap sm:self-center">{STATUS[r.status] ?? r.status}</ToneBadge>
          </button>
        ))}
      </CardContent>
      <RequestDialog
        request={open}
        onClose={() => setOpenId(null)}
      />
    </Card>
  );
}
