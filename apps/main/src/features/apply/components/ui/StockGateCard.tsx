import type {
  OnboardingStockReview, StockSelection,
} from "@truckmoov/api/auth/device-stock";
import { useMutation } from "@tanstack/react-query";
import { joinApplicationStock } from "@truckmoov/api/auth/device-stock";
import { OnboardingStockReviewPanel } from "@truckmoov/reusables/components/onboarding-stock-review";
import {
  AlertTriangle, CheckCircle2,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";

const plural = (n: number) => `${n} device${n === 1 ? "" : "s"}`;

/** The payment gate's re-check: in stock, or the two choices when there aren't enough: another model, or wait. */
export function StockGateCard({
  applicationId,
  review,
  selections,
  onSelectionsChange,
  onEditingChange,
  onEditFleet,
}: {
  applicationId: string;
  review: OnboardingStockReview;
  selections: StockSelection[];
  onSelectionsChange: (selections: StockSelection[]) => void;
  onEditingChange: (editing: boolean) => void;
  onEditFleet: () => void;
}) {
  const [
    choosing,
    setChoosing,
  ] = useState(false);
  const join = useMutation({ mutationFn: () => joinApplicationStock(applicationId) });
  const shortLines = review.lines.filter(line => line.waiting > 0);
  const short = review.short ?? shortLines.length > 0;

  if (choosing) {
    return (
      <OnboardingStockReviewPanel
        review={review}
        selections={selections}
        onSelectionsChange={(next) => {
          onSelectionsChange(next);
          setChoosing(false);
          onEditingChange(false);
        }}
        onEditingChange={(editing) => {
          onEditingChange(editing);
          if (!editing)
            setChoosing(false);
        }}
      />
    );
  }

  if (!short) {
    const mixed = review.lines.some(line => line.replacements.length > 0);
    return (
      <section
        className="rounded-xl border border-success/40 bg-success/5 p-4 text-sm"
        aria-label="Device availability"
      >
        <p className="flex items-center gap-2 font-semibold text-foreground">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
          {mixed ? "Your devices, with the mix you chose" : "Your devices are in stock"}
        </p>
        <ul className="mt-2 space-y-1 text-foreground/80">
          {review.lines.flatMap(line => [
            ...(line.originalNow > 0 ? [`${line.originalNow} × ${line.manufacturer} ${line.model}`] : []),
            ...line.replacements.map(item => `${item.quantity} × ${item.manufacturer} ${item.model}`),
          ]).map(text => <li key={text}>{text}</li>)}
        </ul>
        <p className="mt-2 text-foreground/80">
          Pay now to order them.
        </p>
        {mixed && (
          <button
            type="button"
            className="mt-2 font-medium text-primary underline"
            onClick={() => onSelectionsChange([])}
          >
            Undo the mix
          </button>
        )}
      </section>
    );
  }

  return (
    <section
      className="space-y-3 rounded-xl border border-warning/50 bg-warning/5 p-4 text-sm"
      role="alert"
      aria-label="Device availability"
    >
      <p className="flex items-center gap-2 font-semibold text-foreground">
        <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
        Some of your devices aren't available
      </p>
      {shortLines.map(line => (
        <p
          key={line.requestId}
          className="text-foreground/80"
        >
          {line.originalNow > 0 ? `Only ${line.originalNow} of the ${line.requested} ${line.manufacturer} ${line.model} you picked are available.` : `${line.manufacturer} ${line.model} isn't available right now.`}
        </p>
      ))}
      <p className="text-foreground/80">Nothing has been charged. You can pick another model, or wait for this one.</p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => (shortLines.some(line => line.options.length > 0) ? setChoosing(true) : onEditFleet())}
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
      {join.isSuccess && (
        <p
          role="status"
          className="text-foreground/80"
        >
          {`You're on the waiting list for ${plural(shortLines.reduce(
            (n, line) => n + line.waiting,
            0,
          ))}. We'll email you when you can order them.`}
        </p>
      )}
      {join.isError && <p className="text-destructive">We couldn't add you to the waitlist. Try again.</p>}
    </section>
  );
}
