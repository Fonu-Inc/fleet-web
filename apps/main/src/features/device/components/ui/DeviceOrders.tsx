import type {
  DeviceOrder, DeviceOrderStockAvailable,
} from "@truckmoov/api/auth/device-orders";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import {
  useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  DEVICE_ORDER_QUERY_KEY, deviceOrdersQueryOptions, deviceOrderWaitlistQueryOptions, useJoinDeviceOrderWaitlist, useLeaveDeviceOrderWaitlist, useVerifyDeviceOrder,
} from "@truckmoov/api/auth/device-orders";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  naira, ORDER_STATE_LABEL, PAYABLE_STATES, PAYING_ORDER_KEY, RESTART_STATES,
} from "@/features/device/utils/deviceOrders";
import { useRealtimeEvent } from "@/features/map/hooks/useRealtime";

function OrderNote({ order }: { order: DeviceOrder }) {
  if (order.state === "allocated")
    return <p className="font-mono text-xs text-muted-foreground">{order.units.map(u => u.imei).join(", ")}</p>;
  if (RESTART_STATES.includes(order.state))
    return <p className="text-xs text-muted-foreground">Nothing more will happen on this order. Start a new order to try again.</p>;
  if (order.state === "credited")
    return <p className="text-xs text-muted-foreground">{`Your payment arrived, but these trackers had sold out by then. Your ${naira(order.creditKobo ?? order.amountKobo)} is safe as credit in your wallet. Choose other trackers, or wait for this model.`}</p>;
  if (order.state === "paid" || order.state === "paid_late")
    return <p className="text-xs text-muted-foreground">We're allocating your trackers.</p>;
  return null;
}

/** The customer's device orders, newest first, each in plain words, plus the models they are waiting for. */
export function DeviceOrders({ onNewOrder }: { onNewOrder: () => void }) {
  const orders = useQuery(deviceOrdersQueryOptions());
  const waitlist = useQuery(deviceOrderWaitlistQueryOptions());
  const verify = useVerifyDeviceOrder();
  const join = useJoinDeviceOrderWaitlist();
  const waitFor = (order: DeviceOrder) => join.mutate(
    {
      modelId: order.modelId, quantity: order.quantity, pickupLocationId: order.pickup.id,
    },
    {
      onSuccess: () => toast.success(`You're on the waiting list for ${order.quantity} × ${order.manufacturer} ${order.model}. Your credit stays in your wallet.`),
      onError: (raw) => {
        const error = raw as unknown as ServerErrorResponse;
        if (error.code === "ALREADY_WAITING") {
          toast.info("You're already on the waiting list for this model. Your credit stays in your wallet.");
        }
        else if (error.code === "STOCK_AVAILABLE") {
          toast.info(
            "This model is available now. Choose it to use your credit.",
            {
              action: {
                label: "Choose trackers", onClick: onNewOrder,
              },
            },
          );
        }
        else {
          toast.error(error.message);
        }
      },
    },
  );
  const queryClient = useQueryClient();
  useRealtimeEvent<DeviceOrderStockAvailable>(
    "device_order.stock_available",
    (event) => {
      void queryClient.invalidateQueries({ queryKey: DEVICE_ORDER_QUERY_KEY.all });
      toast.info(
        `${event.manufacturer} ${event.model} is in stock`,
        {
          description: "You can order it now.", action: {
            label: "Order now", onClick: onNewOrder,
          },
        },
      );
    },
  );
  const leave = useLeaveDeviceOrderWaitlist();
  const [
    params,
    setParams,
  ] = useSearchParams();
  const returned = params.get("payment") === "return";

  useEffect(
    () => {
      if (!returned)
        return;
      const orderId = sessionStorage.getItem(PAYING_ORDER_KEY);
      sessionStorage.removeItem(PAYING_ORDER_KEY);
      setParams(
        (p) => {
          const next = new URLSearchParams(p);
          next.delete("payment");
          next.delete("reference");
          next.delete("trxref");
          return next;
        },
        { replace: true },
      );
      if (orderId)
        verify.mutate(orderId);
    },
    // Runs once per return from the payment page.
    [returned],
  );

  const list = orders.data?.orders ?? [];
  const waiting = waitlist.data ?? [];

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <h3 className="font-display text-base font-semibold">My Device Orders</h3>
        {orders.isLoading && <p className="text-sm text-muted-foreground">Loading orders…</p>}
        {orders.isSuccess && !list.length && <p className="text-sm text-muted-foreground">You haven't ordered any devices yet.</p>}
        {list.map(order => (
          <div
            key={order.id}
            className="flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-medium">
                {`${order.quantity} × ${order.manufacturer} ${order.model}`}
                <span className="ml-2 font-mono text-xs text-muted-foreground">{order.id}</span>
              </p>
              <p className="text-xs text-muted-foreground">{`${naira(order.amountKobo)} · ${order.pickup.name} · ${formatDayMonthYearTime(order.createdAt)}`}</p>
              <OrderNote order={order} />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">{ORDER_STATE_LABEL[order.state] ?? order.state}</span>
              {order.authorizationUrl && PAYABLE_STATES.includes(order.state) && (
                <Button
                  size="sm"
                  onClick={() => {
                    sessionStorage.setItem(
                      PAYING_ORDER_KEY,
                      order.id,
                    );
                    window.location.assign(order.authorizationUrl!);
                  }}
                >
                  Continue to payment
                </Button>
              )}
              {order.state === "credited" && (
                <>
                  <Button
                    size="sm"
                    onClick={onNewOrder}
                  >
                    Choose other trackers
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={join.isPending}
                    onClick={() => waitFor(order)}
                  >
                    Wait for this model
                  </Button>
                </>
              )}
              {RESTART_STATES.includes(order.state) && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onNewOrder}
                >
                  Start a new order
                </Button>
              )}
            </div>
          </div>
        ))}
      </section>

      {!!waiting.length && (
        <section className="space-y-3 rounded-2xl border bg-card p-4">
          <h3 className="font-display text-base font-semibold">Waiting for stock</h3>
          <p className="text-xs text-muted-foreground">We'll email you when you can order these. Nothing is charged until you pay.</p>
          {waiting.map(entry => (
            <div
              key={entry.id}
              className="flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="text-sm font-medium">{`${entry.quantity} × ${entry.manufacturer} ${entry.model}`}</p>
                <p className="text-xs text-muted-foreground">
                  {[
                    entry.pickup?.name,
                    `joined ${formatDayMonthYearTime(entry.joinedAt)}`,
                  ].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex gap-2">
                {entry.notifiedAt && (
                  <Button
                    size="sm"
                    onClick={onNewOrder}
                  >
                    In stock · Order now
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={leave.isPending}
                  onClick={() => leave.mutate(
                    entry.id,
                    { onError: error => toast.error((error as unknown as ServerErrorResponse).message) },
                  )}
                >
                  Leave waiting list
                </Button>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
