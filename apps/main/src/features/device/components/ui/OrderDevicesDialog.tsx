import type { DeviceOrderStockModel } from "@truckmoov/api/auth/device-orders";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import {
  useMutation, useQuery, useQueryClient,
} from "@tanstack/react-query";
import { getPickupLocationsQueryOptions } from "@truckmoov/api/auth";
import {
  applicationDeviceOrderRequests, DEVICE_ORDER_QUERY_KEY, deviceOrderRequests,
} from "@truckmoov/api/auth/device-orders";
import { MapPin } from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  naira, ORDER_STATE_LABEL, PAYABLE_STATES, PAYING_ORDER_KEY, units,
} from "@/features/device/utils/deviceOrders";
import { cn } from "@/lib/utils";

type Short = {
  available: number; requested: number;
};

function nameOf(m: {
  manufacturer: string; model: string;
}) {
  return `${m.manufacturer} ${m.model}`;
}

function goToPayment(orderId: string, url: string) {
  sessionStorage.setItem(
    PAYING_ORDER_KEY,
    orderId,
  );
  window.location.assign(url);
}

/**
 * "Order Devices": pickup point, model and quantity, then straight to payment. When there aren't
 * enough units the customer can only pick another model or wait; nothing is set aside for anyone.
 */
export function OrderDevicesDialog({
  open, onOpenChange, applicationId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** During sign-up: order under the application, where the plan is already paid. */
  applicationId?: string;
}) {
  const api = useMemo(
    () => (applicationId ? applicationDeviceOrderRequests(applicationId) : deviceOrderRequests),
    [applicationId],
  );
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: DEVICE_ORDER_QUERY_KEY.all });
  const locations = useQuery({
    ...getPickupLocationsQueryOptions(),
    enabled: open,
  });
  const [
    pickupId,
    setPickupId,
  ] = useState("");
  const [
    modelId,
    setModelId,
  ] = useState("");
  const [
    quantity,
    setQuantity,
  ] = useState("1");
  const [
    short,
    setShort,
  ] = useState<Short | null>(null);
  const [
    waiting,
    setWaiting,
  ] = useState(false);
  const stock = useQuery({
    queryKey: [
      ...(applicationId ? DEVICE_ORDER_QUERY_KEY.application(applicationId) : DEVICE_ORDER_QUERY_KEY.all),
      "stock",
      pickupId,
    ],
    queryFn: () => api.stock(pickupId),
    enabled: open && !!pickupId,
  });
  const create = useMutation({
    mutationFn: api.create, onSuccess: refresh,
  });
  const verify = useMutation({
    mutationFn: deviceOrderRequests.verify, onSuccess: refresh,
  });
  const join = useMutation({
    mutationFn: api.joinWaitlist, onSuccess: refresh,
  });

  const models = stock.data?.models ?? [];
  const model: DeviceOrderStockModel | undefined = models.find(m => m.modelId === modelId);
  const count = Number(quantity);
  const validCount = Number.isInteger(count) && count >= 1 && count <= 500;
  const total = model && validCount ? model.unitPriceKobo * count : 0;
  const credit = Math.min(
    stock.data?.creditKobo ?? 0,
    total,
  );
  const due = total - credit;
  const notEnough = !!model && validCount && count > model.available;

  const reset = () => {
    setPickupId("");
    setModelId("");
    setQuantity("1");
    setShort(null);
    setWaiting(false);
  };
  const close = () => {
    reset();
    onOpenChange(false);
  };
  const pickAnother = () => {
    setShort(null);
    setModelId("");
  };

  const openExisting = async (orderId: string, message: string) => {
    const existing = applicationId ? null : await deviceOrderRequests.get(orderId).catch(() => null);
    if (existing?.authorizationUrl && PAYABLE_STATES.includes(existing.state)) {
      goToPayment(
        existing.id,
        existing.authorizationUrl,
      );
      return;
    }
    toast.info(message);
    close();
  };

  const pay = () => {
    if (!model || !validCount)
      return;
    if (notEnough) {
      setShort({
        available: model.available, requested: count,
      });
      return;
    }
    create.mutate(
      {
        modelId: model.modelId,
        quantity: count,
        pickupLocationId: pickupId,
        expectedAmountKobo: total,
        redirectUrl: applicationId ? `${window.location.origin}/apply` : `${window.location.origin}/devices/requests?payment=return`,
      },
      {
        onSuccess: ({
          order, authorizationUrl,
        }) => {
          if (authorizationUrl) {
            goToPayment(
              order.id,
              authorizationUrl,
            );
            return;
          }
          if (applicationId) {
            toast.success(`${order.id}: ${ORDER_STATE_LABEL[order.state]}.`);
            close();
            return;
          }
          verify.mutate(
            order.id,
            {
              onSuccess: checked => toast.success(`${checked.id}: ${ORDER_STATE_LABEL[checked.state]}.`),
              onError: error => toast.error((error as unknown as ServerErrorResponse).message),
            },
          );
          close();
        },
        onError: (raw) => {
          const error = raw as unknown as ServerErrorResponse;
          if (error.code === "NOT_ENOUGH_STOCK") {
            void stock.refetch();
            setShort({
              available: error.available ?? 0, requested: error.requested ?? count,
            });
            return;
          }
          if (error.code === "PRICE_CHANGED") {
            void stock.refetch();
            toast.error(error.amountKobo === undefined ? error.message : `The price has changed. The new total is ${naira(error.amountKobo)}.`);
            return;
          }
          if (error.code === "ORDER_IN_PROGRESS" && error.orderId) {
            void openExisting(
              error.orderId,
              error.message,
            );
            return;
          }
          toast.error(error.message);
        },
      },
    );
  };

  const wait = () => {
    if (!model || !short)
      return;
    join.mutate(
      {
        modelId: model.modelId, quantity: short.requested, pickupLocationId: pickupId,
      },
      {
        onSuccess: () => setWaiting(true),
        onError: (raw) => {
          const error = raw as unknown as ServerErrorResponse;
          if (error.code === "ALREADY_WAITING") {
            setWaiting(true);
            return;
          }
          if (error.code === "STOCK_AVAILABLE") {
            void stock.refetch();
            setShort(null);
          }
          toast.error(error.message);
        },
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={o => !o && close()}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Order Devices</DialogTitle>
          <DialogDescription>Choose where you'll collect them, the model and how many. You pay straight away, then we allocate your trackers.</DialogDescription>
        </DialogHeader>

        {waiting && model && short && (
          <div
            role="status"
            className="space-y-1 rounded-xl border p-3 text-sm"
          >
            <p className="font-medium">{`You're on the waiting list for ${short.requested} × ${nameOf(model)}.`}</p>
            <p className="text-muted-foreground">We'll email you when you can order them. Nothing is charged until you pay.</p>
          </div>
        )}

        {!waiting && short && model && (
          <div
            role="alert"
            className="space-y-2 rounded-xl border border-warning/40 bg-warning/5 p-3 text-sm"
          >
            <p className="font-medium">
              {short.available > 0
                ? `Only ${units(short.available)} of ${nameOf(model)} available, and you asked for ${short.requested}.`
                : `${nameOf(model)} isn't available right now.`}
            </p>
            <p className="text-muted-foreground">You can pick another model, or wait for this one.</p>
          </div>
        )}

        {!waiting && !short && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Pickup point</Label>
              {locations.isSuccess && !locations.data.data.length && (
                <p className="text-sm text-muted-foreground">No pickup points are available yet.</p>
              )}
              <div
                role="radiogroup"
                aria-label="Pickup point"
                className="max-h-48 space-y-2 overflow-y-auto"
              >
                {(locations.data?.data ?? []).map(location => (
                  <button
                    key={location.id}
                    type="button"
                    role="radio"
                    aria-checked={pickupId === location.id}
                    onClick={() => {
                      setPickupId(location.id);
                      setModelId("");
                    }}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                      pickupId === location.id ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "border-border/70 hover:border-primary/40",
                    )}
                  >
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      <span className="block text-sm font-semibold">{location.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {[
                          location.address,
                          location.area,
                          location.state,
                        ].filter(Boolean).join(", ")}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {pickupId && (
              <div className="space-y-1.5">
                <Label>Model</Label>
                {stock.isLoading && <p className="text-sm text-muted-foreground">Checking what's available…</p>}
                {stock.isError && <p className="text-sm text-destructive">We couldn't check what's available. Try again.</p>}
                {stock.isSuccess && !models.length && <p className="text-sm text-muted-foreground">No models can be ordered at this pickup point yet.</p>}
                <div
                  role="radiogroup"
                  aria-label="Model"
                  className="space-y-2"
                >
                  {models.map(m => (
                    <button
                      key={m.modelId}
                      type="button"
                      role="radio"
                      aria-checked={modelId === m.modelId}
                      onClick={() => setModelId(m.modelId)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left text-sm transition-colors",
                        modelId === m.modelId ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "border-border/70 hover:border-primary/40",
                      )}
                    >
                      <span className="font-semibold">{nameOf(m)}</span>
                      <span className="text-xs text-muted-foreground">{`${m.available > 0 ? `${m.available} available` : "Not available"} · ${naira(m.unitPriceKobo)} each`}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {model && (
              <div className="space-y-1.5">
                <Label htmlFor="order-quantity">Quantity</Label>
                <Input
                  id="order-quantity"
                  inputMode="numeric"
                  value={quantity}
                  onChange={e => setQuantity(e.target.value.replace(
                    /\D/g,
                    "",
                  ))}
                />
                {!validCount && <p className="text-xs text-destructive">Enter a quantity from 1 to 500.</p>}
                {validCount && !notEnough && (
                  <div className="space-y-0.5 text-sm">
                    <p className="font-medium">{`Total: ${naira(total)}`}</p>
                    {credit > 0 && (
                      <>
                        <p className="text-muted-foreground">{`Wallet credit: −${naira(credit)}`}</p>
                        <p className="font-medium">{due > 0 ? `Left to pay: ${naira(due)}` : "Nothing left to pay"}</p>
                        {(stock.data?.creditKobo ?? 0) > credit && <p className="text-muted-foreground">{`${naira((stock.data?.creditKobo ?? 0) - credit)} stays in your wallet.`}</p>}
                      </>
                    )}
                  </div>
                )}
                {notEnough && <p className="text-xs text-muted-foreground">{`${units(model.available)} available. You can pay for up to ${model.available}.`}</p>}
              </div>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          {waiting && <Button onClick={close}>Done</Button>}
          {!waiting && short && (
            <>
              <Button
                variant="outline"
                onClick={pickAnother}
              >
                Pick another model
              </Button>
              <Button
                disabled={join.isPending}
                onClick={wait}
              >
                {model ? `Wait for ${nameOf(model)}` : "Wait"}
              </Button>
            </>
          )}
          {!waiting && !short && (
            <>
              <Button
                variant="outline"
                onClick={close}
              >
                Cancel
              </Button>
              <Button
                disabled={!model || !validCount || create.isPending}
                onClick={pay}
              >
                {create.isPending ? "Starting payment…" : notEnough ? "Continue" : total && !due ? "Order with credit" : `Pay ${due ? naira(due) : ""}`.trim()}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
