import type {
  PartnerOrder, PartnerOrderStatus, PartnerOrderUnit,
} from "@truckmoov/api/auth/device-partner";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import type { Tone } from "@/shared/utils/tone";
import {
  useMutation, useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  DEVICE_PARTNER_QUERY_KEY, partnerOrdersQueryOptions, partnerReplacementsQueryOptions, partnerRequests,
} from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import {
  AlertTriangle, Inbox, Lock,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Textarea } from "@/components/shadcn/textarea";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const deviceOf = (o: PartnerOrder) => `${o.manufacturer} ${o.model}`;

const LOCK_REASON = {
  set_out: "Its installer has set out, so this tracker can't be changed.",
  being_fitted: "It is being fitted, so it can't be changed.",
  fitted: "It has been fitted, so it can't be changed.",
} as const;

function lockReason(unit: PartnerOrderUnit) {
  if (unit.lock && unit.lock !== "none")
    return LOCK_REASON[unit.lock];
  return unit.installationStarted ? LOCK_REASON.being_fitted : LOCK_REASON.set_out;
}

const STATUS: Record<PartnerOrderStatus, {
  label: string; tone: Tone;
}> = {
  new: {
    label: "New", tone: "scheduled",
  },
  in_progress: {
    label: "Being fitted", tone: "progress",
  },
  finished: {
    label: "Finished", tone: "success",
  },
  transfer_failed: {
    label: "Not sent to customer", tone: "danger",
  },
};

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

/** One paid order: the trackers the platform allocated, and swapping them for other free units of the same model. */
function OrderDialog({
  order, onClose,
}: {
  order: PartnerOrder | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [
    changing,
    setChanging,
  ] = useState(false);
  const [
    confirming,
    setConfirming,
  ] = useState(false);
  const [
    chosen,
    setChosen,
  ] = useState<Record<string, string>>({});
  const [
    reason,
    setReason,
  ] = useState("");
  const [
    picked,
    setPicked,
  ] = useState<Record<string, string>>({});
  const [
    search,
    setSearch,
  ] = useState("");
  const swap = useMutation({ mutationFn: partnerRequests.swapUnits });
  const resend = useMutation({ mutationFn: partnerRequests.resendOrder });

  const units = order?.units ?? [];
  const swappable = units.filter(u => u.swappable);
  // Trackers that can still change come first; locked ones follow with their reason.
  const listed = [
    ...swappable,
    ...units.filter(u => !u.swappable),
  ];
  // Every unit in an order is the same model, so one unit's replacement list serves them all.
  const replacements = useQuery({
    ...partnerReplacementsQueryOptions(
      order?.id ?? "",
      swappable[0]?.deviceId ?? "",
      search.trim(),
    ),
    enabled: changing && !!order && !!swappable.length,
  });
  const free = replacements.data?.units ?? [];
  // A choice drops out once its unit left the order or its replacement was taken and the lists refreshed.
  const choices = Object.entries(chosen).filter(([
    deviceId,
    replacementId,
  ]) => swappable.some(u => u.deviceId === deviceId) && (free.some(f => f.deviceId === replacementId) || !!picked[replacementId]));
  const imeiOf = (deviceId: string) => [
    ...units,
    ...free,
  ].find(u => u.deviceId === deviceId)?.imei ?? picked[deviceId] ?? deviceId;

  const close = () => {
    setChanging(false);
    setConfirming(false);
    setChosen({});
    setPicked({});
    setSearch("");
    setReason("");
    onClose();
  };
  const pickOne = (deviceId: string, replacementId: string) => setChosen((c) => {
    const next = { ...c };
    if (replacementId)
      next[deviceId] = replacementId;
    else
      delete next[deviceId];
    return next;
  });
  const choose = (deviceId: string, replacementId: string) => {
    const imei = free.find(f => f.deviceId === replacementId)?.imei;
    if (imei) {
      setPicked(p => ({
        ...p, [replacementId]: imei,
      }));
    }
    pickOne(
      deviceId,
      replacementId,
    );
  };
  const changeAll = () => {
    const next: Record<string, string> = {};
    swappable.forEach((u, i) => {
      if (free[i])
        next[u.deviceId] = free[i].deviceId;
    });
    setChosen(next);
    setPicked(Object.fromEntries(free.map(f => [
      f.deviceId,
      f.imei,
    ])));
    if (free.length < swappable.length) {
      toast.info(`Only ${plural(
        free.length,
        "free unit",
      )} of this model in your stock, so ${swappable.length - free.length} keep their tracker.`);
    }
  };
  // Covers the order list and every replacement list.
  const refresh = () => queryClient.invalidateQueries({ queryKey: DEVICE_PARTNER_QUERY_KEY.orders });

  const submit = () => {
    if (!order)
      return;
    const note = reason.trim() || undefined;
    swap.mutate(
      {
        orderId: order.id, swaps: choices.map(([
          deviceId,
          replacementDeviceId,
        ]) => ({
          deviceId, replacementDeviceId, ...(note ? { reason: note } : {}),
        })),
      },
      {
        onSuccess: () => {
          toast.success(`${plural(
            choices.length,
            "tracker",
          )} changed on ${order.id}.`);
          setChosen({});
          setConfirming(false);
          setChanging(false);
          void refresh();
        },
        onError: (raw) => {
          const error = raw as unknown as ServerErrorResponse;
          toast.error(`Nothing was changed. ${error.message}`);
          if (error.code === "REPLACEMENT_UNAVAILABLE" && error.deviceId) {
            pickOne(
              error.deviceId,
              "",
            );
          }
          setConfirming(false);
          void refresh();
        },
      },
    );
  };
  const sendAgain = () => {
    if (!order)
      return;
    resend.mutate(
      order.id,
      {
        onSuccess: (next) => {
          if (next.transferFailedAt)
            toast.error(next.transferProblem ?? "The trackers still couldn't be sent.");
          else
            toast.success(`The trackers on ${order.id} were sent to the customer.`);
          void refresh();
        },
        onError: (error) => {
          toast.error((error as unknown as ServerErrorResponse).message);
          void refresh();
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
              <DialogTitle>{order.id}</DialogTitle>
              <DialogDescription>Paid. The platform allocated these trackers from your stock.</DialogDescription>
            </DialogHeader>
            {order.transferFailedAt && (
              <div
                role="alert"
                className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm"
              >
                <p className="flex items-center gap-2 font-medium">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
                  These trackers didn't reach the customer
                </p>
                {order.transferProblem && <p className="text-muted-foreground">{order.transferProblem}</p>}
                <Button
                  size="sm"
                  loading={resend.isPending}
                  onClick={sendAgain}
                >
                  Send again
                </Button>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 rounded-xl border p-3">
              <Detail
                label="Customer"
                value={[
                  order.customer.name,
                  order.customer.city,
                ].filter(Boolean).join(" · ")}
              />
              <Detail
                label="Device"
                value={`${order.quantity} × ${deviceOf(order)}`}
              />
              <Detail
                label="Pickup"
                value={order.pickup.name ?? "Pickup point removed"}
              />
              <Detail
                label="Paid"
                value={order.paidAt ? formatDayMonthYearTime(order.paidAt) : "-"}
              />
            </div>
            {!confirming && (
              <div className="space-y-1.5">
                <p className="text-sm font-medium">{`Your trackers in this order (${units.length})`}</p>
                {changing && (
                  <Input
                    aria-label="Find a free unit by the last digits of its IMEI"
                    placeholder="Find a free unit by IMEI ending"
                    inputMode="numeric"
                    value={search}
                    onChange={e => setSearch(e.target.value.replace(
                      /\D/g,
                      "",
                    ))}
                  />
                )}
                <div className="max-h-72 space-y-1 overflow-y-auto rounded-xl border p-2">
                  {listed.map(u => (
                    <div
                      key={u.deviceId}
                      className="flex flex-col gap-1 rounded-md px-2 py-1.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="min-w-0">
                        <span className="block font-mono text-sm">{u.imei}</span>
                        {u.installation && (
                          <span className="block text-xs text-muted-foreground">
                            {[
                              u.installation.vehicle?.registration,
                              u.installation.installerName,
                              u.installation.scheduledAt && formatDayMonthYearTime(u.installation.scheduledAt),
                              u.installation.timeSlot,
                            ].filter(Boolean).join(" · ")}
                          </span>
                        )}
                      </span>
                      {changing && u.swappable && (
                        <select
                          aria-label={`Replacement for ${u.imei}`}
                          className="h-8 rounded-md border bg-background px-2 text-sm"
                          value={chosen[u.deviceId] ?? ""}
                          onChange={e => choose(
                            u.deviceId,
                            e.target.value,
                          )}
                        >
                          <option value="">Keep this tracker</option>
                          {chosen[u.deviceId] && !free.some(f => f.deviceId === chosen[u.deviceId]) && (
                            <option value={chosen[u.deviceId]}>{picked[chosen[u.deviceId]]}</option>
                          )}
                          {free
                            .filter(f => f.deviceId === chosen[u.deviceId] || !Object.values(chosen).includes(f.deviceId))
                            .map(f => (
                              <option
                                key={f.deviceId}
                                value={f.deviceId}
                              >
                                {f.imei}
                              </option>
                            ))}
                        </select>
                      )}
                      {!u.swappable && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Lock
                            className="h-3 w-3 shrink-0"
                            aria-hidden
                          />
                          {lockReason(u)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                {changing && replacements.isSuccess && !free.length && (
                  <p className="text-xs text-muted-foreground">{search ? "No free unit of this model ends with those digits." : "You have no free units of this model to swap in."}</p>
                )}
              </div>
            )}
            {confirming && (
              <div
                role="alert"
                className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm"
              >
                <p className="font-medium">
                  {`Change ${plural(
                    choices.length,
                    "tracker",
                  )}?`}
                </p>
                <ul className="space-y-1 font-mono text-xs">
                  {choices.map(([
                    deviceId,
                    replacementId,
                  ]) => (
                    <li key={deviceId}>{`${imeiOf(deviceId)} → ${imeiOf(replacementId)}`}</li>
                  ))}
                </ul>
                <p className="text-xs text-muted-foreground">The trackers you swap out go back to your stock. The order keeps its quantity.</p>
                <div className="space-y-1.5">
                  <Label htmlFor="swap-reason">Reason (optional)</Label>
                  <Textarea
                    id="swap-reason"
                    rows={2}
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                  />
                </div>
              </div>
            )}
            <DialogFooter className="gap-2">
              {!changing && (
                <>
                  <Button
                    variant="outline"
                    onClick={close}
                  >
                    Close
                  </Button>
                  {!!swappable.length && <Button onClick={() => setChanging(true)}>Change trackers</Button>}
                  {!swappable.length && !!units.length && <p className="text-xs text-muted-foreground">None of these trackers can be changed: their installers have set out or fitting has started.</p>}
                </>
              )}
              {changing && !confirming && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setChanging(false);
                      setChosen({});
                      setSearch("");
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="outline"
                    disabled={!free.length}
                    onClick={changeAll}
                  >
                    Change all
                  </Button>
                  <Button
                    disabled={!choices.length}
                    onClick={() => setConfirming(true)}
                  >
                    Review changes
                  </Button>
                </>
              )}
              {confirming && (
                <>
                  <Button
                    variant="outline"
                    disabled={swap.isPending}
                    onClick={() => setConfirming(false)}
                  >
                    Go back
                  </Button>
                  <Button
                    disabled={swap.isPending || !choices.length}
                    onClick={submit}
                  >
                    {swap.isPending ? "Changing…" : "Confirm"}
                  </Button>
                </>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Paid customer orders for this partner's models, with the trackers the platform allocated. Nothing here needs the partner to act. */
export function PaidOrders() {
  const list = useQuery(partnerOrdersQueryOptions());
  const orders = list.data?.orders ?? [];
  const [
    openId,
    setOpenId,
  ] = useState<string | null>(null);
  const open = orders.find(o => o.id === openId) ?? null;

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle>Device Orders</CardTitle>
        <CardDescription>Customers have paid for these orders and the platform has allocated trackers from your stock. You can change a tracker until its installer sets out.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {list.isLoading && <p className="text-sm text-muted-foreground">Loading orders…</p>}
        {!list.isLoading && !orders.length && (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            <Inbox className="h-6 w-6" />
            No paid orders for your models yet.
          </div>
        )}
        {orders.map(o => (
          <button
            key={o.id}
            type="button"
            onClick={() => setOpenId(o.id)}
            className="flex w-full flex-col gap-2 rounded-xl border p-3 text-left transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {o.customer.name}
                <span className="ml-2 font-mono text-xs text-muted-foreground">{o.id}</span>
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {`${o.quantity} × ${deviceOf(o)} · ${o.pickup.name ?? "Pickup point removed"} · ${o.paidAt ? formatDayMonthYearTime(o.paidAt) : "-"}`}
              </p>
              <p className="truncate font-mono text-xs text-muted-foreground">{o.units.map(u => u.imei).join(", ")}</p>
            </div>
            <ToneBadge
              tone={STATUS[o.status ?? (o.transferFailedAt ? "transfer_failed" : "new")].tone}
              className="shrink-0 self-start whitespace-nowrap sm:self-center"
            >
              {STATUS[o.status ?? (o.transferFailedAt ? "transfer_failed" : "new")].label}
            </ToneBadge>
          </button>
        ))}
      </CardContent>
      <OrderDialog
        order={open}
        onClose={() => setOpenId(null)}
      />
    </Card>
  );
}
