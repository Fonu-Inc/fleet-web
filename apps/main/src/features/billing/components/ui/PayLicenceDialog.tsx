import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import {
  useLicencePurchase, usePayLicence,
} from "@/features/billing/hooks/useLicencePurchase";
import { formatCurrency } from "@/lib/currency";

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/** Pays the plan's licence on its own, for an account that has never paid one. Renders nothing when there is none to buy. */
export function PayLicenceButton({ variant = "default" }: { variant?: "default" | "outline" }) {
  const [
    open,
    setOpen,
  ] = useState(false);
  const quote = useLicencePurchase();
  const pay = usePayLicence();
  const offer = quote.data?.data;
  if (!offer)
    return null;
  const submit = () =>
    pay.mutate(
      { amountKobo: offer.amountKobo },
      {
        onSuccess: () => {
          toast.success("Licence paid. Your account is active.");
          setOpen(false);
        },
        onError: err => toast.error((err as Partial<ServerErrorResponse> | undefined)?.message
          ?? "Could not pay the licence. Try again."),
      },
    );
  return (
    <>
      <Button
        variant={variant}
        onClick={() => setOpen(true)}
      >
        Pay licence
      </Button>
      <Dialog
        open={open}
        onOpenChange={next => !pay.isPending && setOpen(next)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pay your licence</DialogTitle>
            <DialogDescription>
              Activates your account without ordering a device. Tracking for your devices comes back within a minute.
            </DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-2 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Plan</dt>
            <dd className="text-right font-medium">{offer.planName}</dd>
            <dt className="text-muted-foreground">Covers</dt>
            <dd className="text-right">
              {`${offer.validityDays} days · ${plural(
                offer.deviceCount,
                "device",
              )}`}
            </dd>
            <dt className="text-muted-foreground">Amount</dt>
            <dd className="text-right text-base font-semibold tabular-nums">{formatCurrency(offer.amountNgn)}</dd>
          </dl>
          {!offer.payable && (
            <p className="text-sm text-warning">Card payment for a licence on its own is not available yet.</p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={pay.isPending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={!offer.payable || pay.isPending}
              onClick={submit}
            >
              {pay.isPending ? "Paying…" : `Pay ${formatCurrency(offer.amountNgn)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
