import type { DeviceOrder } from "@truckmoov/api/auth/device-orders";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import {
  useMutation, useQuery,
} from "@tanstack/react-query";
import {
  applicationDeviceOrderRequests, applicationDeviceOrdersQueryOptions,
} from "@truckmoov/api/auth/device-orders";
import { joinApplicationStock } from "@truckmoov/api/auth/device-stock";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { OrderDevicesDialog } from "@/features/device/components/ui/OrderDevicesDialog";
import {
  naira, ORDER_STATE_LABEL,
} from "@/features/device/utils/deviceOrders";

type ShortLine = {
  modelId: string; available: number; requested: number; name?: string;
};

/** Pay was refused because there aren't enough trackers: only another model, or wait. */
export function PayRefusedCard({
  applicationId, lines, onPickAnother,
}: {
  applicationId: string;
  lines: ShortLine[];
  onPickAnother: () => void;
}) {
  const join = useMutation({ mutationFn: () => joinApplicationStock(applicationId) });
  return (
    <section
      role="alert"
      aria-label="Device availability"
      className="space-y-3 rounded-xl border border-warning/50 bg-warning/5 p-4 text-sm"
    >
      <p className="flex items-center gap-2 font-semibold text-foreground">
        <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
        Some of your devices aren't available
      </p>
      {lines.map(line => (
        <p
          key={line.modelId}
          className="text-foreground/80"
        >
          {line.available > 0
            ? `Only ${line.available} of the ${line.requested} ${line.name ?? "devices"} you picked are available.`
            : `${line.name ?? "This model"} isn't available right now.`}
        </p>
      ))}
      <p className="text-foreground/80">Nothing has been charged. You can pick another model, or wait for this one.</p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={onPickAnother}
        >
          Pick another model
        </Button>
        <Button
          size="sm"
          loading={join.isPending}
          disabled={join.isSuccess}
          onClick={() => join.mutate()}
        >
          Wait for stock
        </Button>
      </div>
      {join.isSuccess && <p role="status">You're on the waiting list. We'll email you when you can order them.</p>}
      {join.isError && <p className="text-destructive">{(join.error as unknown as ServerErrorResponse).message ?? "We couldn't add you to the waiting list. Try again."}</p>}
    </section>
  );
}

/**
 * After the plan is paid: the applicant's tracker orders in plain words. When a payment arrived after
 * the trackers had sold out, the money is wallet credit and they choose other trackers or wait. The plan
 * is never charged again, and neither choice holds up the account.
 */
export function SignupTrackers({ applicationId }: { applicationId: string }) {
  const orders = useQuery(applicationDeviceOrdersQueryOptions(applicationId));
  const [
    choosing,
    setChoosing,
  ] = useState(false);
  const join = useMutation({ mutationFn: applicationDeviceOrderRequests(applicationId).joinWaitlist });
  const list = orders.data?.orders ?? [];
  const credited = list.filter(o => o.state === "credited");
  const credit = credited.reduce(
    (n, o) => n + (o.creditKobo ?? o.amountKobo),
    0,
  );
  const wait = (order: DeviceOrder) => join.mutate(
    {
      modelId: order.modelId, quantity: order.quantity, pickupLocationId: order.pickup.id,
    },
    {
      onSuccess: () => toast.success(`You're on the waiting list for ${order.quantity} × ${order.manufacturer} ${order.model}. Your credit stays in your wallet.`),
      onError: (raw) => {
        const error = raw as unknown as ServerErrorResponse;
        if (error.code === "ALREADY_WAITING")
          toast.info("You're already on the waiting list for this model. Your credit stays in your wallet.");
        else if (error.code === "STOCK_AVAILABLE")
          toast.info("This model is available now. Choose it to use your credit.");
        else
          toast.error(error.message);
      },
    },
  );

  if (!list.length)
    return null;

  return (
    <section className="space-y-3 rounded-xl border p-4 text-sm">
      {!!credited.length && (
        <div
          role="status"
          className="space-y-2 rounded-lg border border-warning/50 bg-warning/5 p-3"
        >
          <p className="font-semibold text-foreground">Your trackers had sold out</p>
          <p className="text-foreground/80">
            {`Your payment arrived, but the trackers had sold out by then. Your plan is paid and your account opens as normal. Your ${naira(credit)} for trackers is safe as credit in your wallet.`}
          </p>
          <p className="text-foreground/80">Choose other trackers and the credit is used first, or wait for the same model and the credit stays.</p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => setChoosing(true)}
            >
              Choose other trackers
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={join.isPending}
              onClick={() => wait(credited[0])}
            >
              Wait for this model
            </Button>
          </div>
        </div>
      )}
      <ul className="space-y-1">
        {list.map(order => (
          <li
            key={order.id}
            className="flex items-center justify-between gap-2"
          >
            <span>{`${order.quantity} × ${order.manufacturer} ${order.model}`}</span>
            <span className="rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">{ORDER_STATE_LABEL[order.state] ?? order.state}</span>
          </li>
        ))}
      </ul>
      <OrderDevicesDialog
        open={choosing}
        onOpenChange={setChoosing}
        applicationId={applicationId}
      />
    </section>
  );
}
