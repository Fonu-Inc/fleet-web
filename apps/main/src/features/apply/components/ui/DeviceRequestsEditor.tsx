import type {
  OnboardingApplication, OnboardingDeviceRequestShortfall,
} from "@truckmoov/api/auth";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import {
  useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  AUTH_QUERY_KEY,
  getOnboardingApplicationQueryOptions,
  useAddOnboardingDeviceRequest,
  useDeleteOnboardingDeviceRequest,
  useUpdateOnboardingDeviceRequest,
} from "@truckmoov/api/auth";
import {
  getApplicationStockHolds, supportedStockModels,
} from "@truckmoov/api/auth/device-stock";
import { requestedDeviceTotal } from "@truckmoov/app-core/apply/applyTypes";
import {
  Pencil, Plus, Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { RequestDevicesModal } from "@/features/apply/components/forms/ApplyModals";
import { useConfirmDialog } from "@/features/apply/hooks/useConfirmDialog";

type DeviceRequest = OnboardingApplication["deviceRequests"][number];

/** Devices only, at the payment stage: the rest of the approved application stays locked. */
export function DeviceRequestsEditor({
  applicationId,
  open,
  onOpenChange,
}: {
  applicationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const qc = useQueryClient();
  const {
    confirm, dialog,
  } = useConfirmDialog();
  const [
    editing,
    setEditing,
  ] = useState<{ request: DeviceRequest | null } | null>(null);
  const [
    removingId,
    setRemovingId,
  ] = useState<string | null>(null);
  const { data } = useQuery({
    ...getOnboardingApplicationQueryOptions(applicationId), enabled: open,
  });
  const application = data?.data;
  const requests = application?.deviceRequests ?? [];
  const { data: models = [] } = useQuery({
    queryKey: ["supported-device-stock-models"], queryFn: supportedStockModels, enabled: open,
  });
  const {
    data: holds = [], refetch: refetchHolds,
  } = useQuery({
    queryKey: [
      "onboarding-stock-holds",
      applicationId,
    ],
    queryFn: () => getApplicationStockHolds(applicationId),
    enabled: open,
  });
  const add = useAddOnboardingDeviceRequest();
  const update = useUpdateOnboardingDeviceRequest();
  const remove = useDeleteOnboardingDeviceRequest();
  const devicesLeft = Math.max(
    0,
    (application?.vehicles.length ?? 0) - requestedDeviceTotal(application),
  );
  const label = (id?: string | null) => {
    const model = models.find(item => item.id === id);
    return model ? `${model.manufacturer} ${model.model}` : "Device request";
  };

  function refreshOrder() {
    void refetchHolds();
    void qc.invalidateQueries({
      queryKey: [
        "onboarding-stock-review",
        applicationId,
      ],
    });
    void qc.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingOrder(applicationId) });
    void qc.invalidateQueries({
      queryKey: [
        "onboarding-stock-shortfall",
        applicationId,
      ],
    });
  }

  async function place(body: {
    deviceModelId: string; quantity: number; useCase: string; notes?: string;
  }, requestId?: string) {
    const send = (payload: typeof body & { confirmAvailableQuantity?: boolean }) => requestId
      ? update.mutateAsync({
          id: applicationId, requestId, data: payload,
        })
      : add.mutateAsync({
          id: applicationId, data: payload,
        });
    const res = await send(body);
    if (!res.data.requestSaved) {
      const shortfall = res.data as OnboardingDeviceRequestShortfall;
      const accepted = await confirm({
        title: label(body.deviceModelId),
        description: shortfall.availableQuantity === 0
          ? "This model is out of stock. Pick another model, or join the waitlist for it."
          : `Only ${shortfall.availableQuantity} in stock, ${body.quantity} requested. Pick another model or quantity, or join the waitlist for the rest.`,
        confirmLabel: "Join Waitlist",
      });
      if (!accepted)
        return false;
      const confirmed = await send({
        ...body, confirmAvailableQuantity: true,
      });
      if (!confirmed.data.requestSaved) {
        throw Object.assign(
          new Error("The request couldn't be saved. Please try again."),
          { field: "quantity" },
        );
      }
      toast.success("Saved. These devices will wait for stock.");
    }
    else if ((res.data as { stockHeld?: boolean }).stockHeld) {
      toast.success(`${body.quantity} × ${label(body.deviceModelId)} assigned to you, awaiting payment.`);
    }
    else {
      toast.success("Device request saved.");
    }
    refreshOrder();
    return true;
  }

  async function drop(requestId: string) {
    setRemovingId(requestId);
    try {
      await remove.mutateAsync({
        id: applicationId, requestId,
      });
      refreshOrder();
      toast.success("Device request removed.");
    }
    catch (error) {
      toast.error((error as ServerErrorResponse).message || "The request couldn't be removed.");
    }
    finally {
      setRemovingId(null);
    }
  }

  return (
    <>
      <Dialog
        open={open && !editing}
        onOpenChange={onOpenChange}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>Change your devices</DialogTitle>
            <DialogDescription className="text-foreground/80">
              Change the model or quantity, add or remove a line. Your total updates before you pay. Vehicles and other details stay as approved.
            </DialogDescription>
          </DialogHeader>
          <ul className="divide-y divide-border/60 rounded-xl border border-border/60">
            {requests.map((request) => {
              const hold = holds.find(item => item.requestId === request.id);
              return (
                <li
                  key={request.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{`${label(request.deviceModelId)} · ${request.quantity}`}</p>
                    {hold && (
                      <Badge
                        variant="outline"
                        className="mt-1 rounded-full text-[10px]"
                      >
                        {hold.status === "held" ? "Assigned to you · awaiting payment" : hold.status === "reduced" ? `Only ${hold.available} left` : "Waitlist"}
                      </Badge>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Edit device request"
                      onClick={() => setEditing({ request })}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove device request"
                      loading={removingId === request.id}
                      onClick={() => void drop(request.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              );
            })}
            {requests.length === 0 && <li className="px-4 py-3 text-sm text-foreground/80">No devices picked yet.</li>}
          </ul>
          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              variant="outline"
              disabled={devicesLeft === 0}
              onClick={() => setEditing({ request: null })}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add devices
            </Button>
            <Button onClick={() => onOpenChange(false)}>Back to payment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <RequestDevicesModal
        open={open && Boolean(editing)}
        initial={editing?.request
          ? {
              quantity: editing.request.quantity,
              deviceModelId: editing.request.deviceModelId ?? "",
              useCase: editing.request.useCase,
              notes: editing.request.notes ?? "",
            }
          : null}
        maxQuantity={devicesLeft + (editing?.request?.quantity ?? 0)}
        onOpenChange={next => !next && setEditing(null)}
        onSubmit={async values => place(
          {
            quantity: values.quantity,
            useCase: values.useCase.trim(),
            deviceModelId: values.deviceModelId,
            notes: values.notes?.trim() || undefined,
          },
          editing?.request?.id,
        )}
      />
      {dialog}
    </>
  );
}
