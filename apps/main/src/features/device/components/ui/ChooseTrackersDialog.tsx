import type { DeviceOrder } from "@truckmoov/api/auth/device-orders";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import { useQuery } from "@tanstack/react-query";
import {
  deviceOrderStockQueryOptions, useChooseDeviceOrderTrackers,
} from "@truckmoov/api/auth/device-orders";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { units } from "@/features/device/utils/deviceOrders";
import { cn } from "@/lib/utils";

/** A paid order whose trackers had run out: pick any model in stock for the same quantity. Nothing more to pay. */
export function ChooseTrackersDialog({
  order, onClose,
}: {
  order: DeviceOrder | null;
  onClose: () => void;
}) {
  const quantity = order?.missingQuantity ?? order?.quantity ?? 0;
  const stock = useQuery({
    ...deviceOrderStockQueryOptions(order?.pickup.id ?? ""),
    enabled: !!order,
  });
  const choose = useChooseDeviceOrderTrackers();
  const [
    modelId,
    setModelId,
  ] = useState("");
  const [
    ranOut,
    setRanOut,
  ] = useState<string | null>(null);
  const models = stock.data?.models ?? [];

  const close = () => {
    setModelId("");
    setRanOut(null);
    onClose();
  };
  const confirm = () => {
    if (!order || !modelId)
      return;
    const picked = models.find(m => m.modelId === modelId);
    choose.mutate(
      {
        orderId: order.id, modelId,
      },
      {
        onSuccess: () => {
          toast.success(`${units(quantity)} of ${picked ? `${picked.manufacturer} ${picked.model}` : "your new model"} are allocated to ${order.id}.`);
          close();
        },
        onError: (raw) => {
          const error = raw as unknown as ServerErrorResponse;
          if (error.code === "NOT_ENOUGH_STOCK") {
            setRanOut(picked ? `${picked.manufacturer} ${picked.model} has just run out. Choose another model.` : error.message);
            setModelId("");
            void stock.refetch();
            return;
          }
          toast.error(error.message);
          if (error.code === "NOTHING_TO_CHOOSE")
            close();
        },
      },
    );
  };

  return (
    <Dialog
      open={!!order}
      onOpenChange={o => !o && close()}
    >
      <DialogContent className="sm:max-w-lg">
        {order && (
          <>
            <DialogHeader>
              <DialogTitle>Choose your trackers</DialogTitle>
              <DialogDescription>
                {`You've already paid for ${order.id}. The ${order.manufacturer} ${order.model} trackers had run out by then, so choose any model in stock for the same ${units(quantity)}. There's nothing more to pay.`}
              </DialogDescription>
            </DialogHeader>
            {ranOut && (
              <p
                role="alert"
                className="rounded-lg border border-warning/50 bg-warning/5 p-3 text-sm"
              >
                {ranOut}
              </p>
            )}
            {stock.isLoading && <p className="text-sm text-muted-foreground">Loading models…</p>}
            {stock.isSuccess && !models.length && <p className="text-sm text-muted-foreground">No models are in stock at this pickup point right now.</p>}
            <div
              role="radiogroup"
              aria-label="Model"
              className="space-y-2"
            >
              {models.map((m) => {
                const enough = m.available >= quantity;
                return (
                  <button
                    key={m.modelId}
                    type="button"
                    role="radio"
                    aria-checked={modelId === m.modelId}
                    disabled={!enough}
                    onClick={() => {
                      setModelId(m.modelId);
                      setRanOut(null);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl border p-3 text-left text-sm transition-colors disabled:opacity-50",
                      modelId === m.modelId ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "border-border/70 hover:border-primary/40",
                    )}
                  >
                    <span className="font-medium">{`${m.manufacturer} ${m.model}`}</span>
                    <span className="text-xs text-muted-foreground">{enough ? `${m.available} available` : `Only ${m.available} available`}</span>
                  </button>
                );
              })}
            </div>
            <DialogFooter className="gap-2">
              <Button
                variant="outline"
                onClick={close}
              >
                Cancel
              </Button>
              <Button
                disabled={!modelId || choose.isPending}
                onClick={confirm}
              >
                {choose.isPending ? "Allocating…" : "Use this model"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
