import type {
  OnboardingStockShortfall, StockSelection,
} from "@truckmoov/api/auth/device-stock";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import {
  useMutation, useQueryClient,
} from "@tanstack/react-query";
import { resolveApplicationStockShortfall } from "@truckmoov/api/auth/device-stock";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { formatCurrency } from "@/lib/currency";

const plural = (n: number) => `${n} device${n === 1 ? "" : "s"}`;

/** Shown after a paid order lost the race for some units: the payment stands and the applicant picks what happens next. */
export function StockShortfallCard({
  applicationId,
  shortfall,
  onResolved,
}: {
  applicationId: string;
  shortfall: OnboardingStockShortfall;
  onResolved: () => void;
}) {
  const qc = useQueryClient();
  const [
    picking,
    setPicking,
  ] = useState(false);
  const [
    draft,
    setDraft,
  ] = useState<Record<string, number>>({});
  const resolve = useMutation({
    mutationFn: (choice: {
      selections: StockSelection[]; remainder: "refund" | "waitlist";
    }) =>
      resolveApplicationStockShortfall(
        applicationId,
        choice,
      ),
    onSuccess: (data) => {
      qc.setQueryData(
        [
          "onboarding-stock-shortfall",
          applicationId,
        ],
        data,
      );
      onResolved();
    },
  });
  const open = shortfall.shortfalls.filter(item => item.status === "open" && item.short > 0);
  const short = open.reduce(
    (n, item) => n + item.short,
    0,
  );
  const proposal = shortfall.proposal;
  const proposed = proposal.reduce(
    (n, item) => n + item.quantity,
    0,
  );
  const picked = Object.entries(draft).flatMap(([
    key,
    quantity,
  ]) => {
    const [
      requestId,
      modelId,
    ] = key.split("|");
    return quantity > 0 && requestId && modelId ? [
      {
        requestId, modelId, quantity,
      },
    ] : [];
  });
  const pickedCount = picked.reduce(
    (n, item) => n + item.quantity,
    0,
  );
  const sameModel = open.length === 1 ? `${open[0]!.manufacturer} ${open[0]!.model}` : "the same models";

  if (!shortfall.open) {
    return (
      <section className="rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-foreground/80">
        {shortfall.shortfalls.map(item => (
          <p key={item.id}>
            {item.status === "waitlist" && `${plural(item.short)} (${item.manufacturer} ${item.model}) will be assigned to you as soon as they're back in stock. There is nothing more to pay.`}
            {(item.status === "refunded" || item.status === "refund_pending") && `${formatCurrency((item.refundKobo ?? 0) / 100)} for ${plural(item.short)} (${item.manufacturer} ${item.model}) ${item.status === "refunded" ? "was refunded" : "is being refunded"} to your TruckMoov wallet.`}
            {item.status === "resolved" && `All ${item.manufacturer} ${item.model} devices you paid for are now assigned to you.`}
          </p>
        ))}
      </section>
    );
  }

  const error = resolve.error ? ((resolve.error as unknown as ServerErrorResponse).message || "That didn't work. Try again.") : null;

  return (
    <section
      className="space-y-3 rounded-xl border border-warning/50 bg-warning/5 p-4 text-sm"
      role="alert"
      aria-label="Devices that ran out"
    >
      <p className="flex items-center gap-2 text-base font-semibold text-foreground">
        <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
        Some of your devices ran out
      </p>
      <p className="text-foreground/80">
        Your payment went through, but someone else paid for some of the same devices just before you. Your money is safe.
      </p>
      <ul className="space-y-0.5 text-foreground/80">
        {open.map(item => <li key={item.id}>{`${item.manufacturer} ${item.model}: ${item.allocated} of ${item.paid} secured, ${item.short} ran out`}</li>)}
      </ul>
      <p className="font-medium text-foreground">{`What should we do with the other ${plural(short)}?`}</p>

      {proposal.length > 0 && !picking && (
        <div className="rounded-lg border border-border/60 bg-card p-3">
          <p className="font-medium text-foreground">Suggested mix</p>
          <ul className="mt-1 space-y-0.5 text-foreground/80">
            {proposal.map((choice) => {
              const option = shortfall.lines.find(line => line.requestId === choice.requestId)?.options.find(item => item.modelId === choice.modelId);
              return <li key={`${choice.requestId}:${choice.modelId}`}>{`${choice.quantity} × ${option ? `${option.manufacturer} ${option.model}` : "Compatible model"}`}</li>;
            })}
          </ul>
          {proposed < short && <p className="mt-1 text-foreground/80">{`The other ${plural(short - proposed)} wait for stock.`}</p>}
          <Button
            size="sm"
            className="mt-3"
            loading={resolve.isPending}
            onClick={() => resolve.mutate({
              selections: proposal, remainder: "waitlist",
            })}
          >
            Take this mix
          </Button>
        </div>
      )}

      {picking && (
        <div className="space-y-2 rounded-lg border border-border/60 bg-card p-3">
          {shortfall.lines.flatMap(line => line.options.map((option) => {
            const key = `${line.requestId}|${option.modelId}`;
            return (
              <label
                key={key}
                className="flex items-center justify-between gap-3"
              >
                <span className="text-foreground">
                  {`${option.manufacturer} ${option.model}`}
                  <span className="text-foreground/70">{` · ${option.available} in stock`}</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={Math.min(
                    option.available,
                    line.waiting,
                  )}
                  inputMode="numeric"
                  className="w-20 rounded-md border bg-background px-2 py-1.5"
                  value={draft[key] ?? 0}
                  onChange={event => setDraft(previous => ({
                    ...previous, [key]: Math.max(
                      0,
                      Math.min(
                        option.available,
                        line.waiting,
                        Math.floor(Number(event.target.value) || 0),
                      ),
                    ),
                  }))}
                />
              </label>
            );
          }))}
          {pickedCount < short && pickedCount > 0 && <p className="text-foreground/80">{`The other ${plural(short - pickedCount)} wait for stock.`}</p>}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={pickedCount === 0 || pickedCount > short}
              loading={resolve.isPending}
              onClick={() => resolve.mutate({
                selections: picked, remainder: "waitlist",
              })}
            >
              Confirm models
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setPicking(false)}
            >
              Back
            </Button>
          </div>
        </div>
      )}

      {!picking && (
        <div className="flex flex-wrap gap-2">
          {shortfall.lines.some(line => line.options.length > 0) && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPicking(true)}
            >
              Choose other models
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            loading={resolve.isPending}
            onClick={() => resolve.mutate({
              selections: [], remainder: "waitlist",
            })}
          >
            {`Wait for ${sameModel}`}
          </Button>
          <Button
            size="sm"
            variant="outline"
            loading={resolve.isPending}
            onClick={() => resolve.mutate({
              selections: [], remainder: "refund",
            })}
          >
            {`Refund ${formatCurrency(shortfall.refundKobo / 100)} to my wallet`}
          </Button>
        </div>
      )}
      {error && <p className="text-destructive">{error}</p>}
    </section>
  );
}
