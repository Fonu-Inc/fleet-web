import type { TenantPriceChange } from "@truckmoov/api/auth";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  Alert, AlertDescription, AlertTitle,
} from "@/components/shadcn/alert";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  useAcceptPriceChange, usePendingPriceChanges,
} from "@/features/billing/hooks/useSubscriptionLifecycle";
import { formatLongDate } from "@/features/billing/utils/billingHelpers";
import { formatCurrency } from "@/lib/currency";

function errorMessage(err: unknown, fallback: string) {
  return (err as Partial<ServerErrorResponse> | undefined)?.message ?? fallback;
}

function AcceptPriceDialog({
  change, onClose,
}: {
  change: TenantPriceChange; onClose: () => void;
}) {
  const [
    name,
    setName,
  ] = useState("");
  const accept = useAcceptPriceChange();
  const submit = () =>
    accept.mutate(
      {
        id: change.id, signerName: name,
      },
      {
        onSuccess: () => {
          toast.success("New price accepted");
          onClose();
        },
        onError: err => toast.error(errorMessage(
          err,
          "Could not accept the new price. Try again.",
        )),
      },
    );
  return (
    <Dialog
      open
      onOpenChange={open => !open && onClose()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Accept the new price</DialogTitle>
          <DialogDescription>
            {`${change.planName} renews at ${formatCurrency(
              change.newPerDeviceNgn,
              "NGN",
            )} instead of ${formatCurrency(
              change.oldPerDeviceNgn,
              "NGN",
            )}. Type your full name to sign and accept.`}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="price-signer">Full name</Label>
          <Input
            id="price-signer"
            autoComplete="name"
            value={name}
            onChange={event => setName(event.target.value)}
          />
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            disabled={name.trim().length < 2 || accept.isPending}
            onClick={submit}
          >
            {accept.isPending ? "Accepting…" : "Sign and accept"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PendingPriceChanges() {
  const changes = usePendingPriceChanges();
  const [
    accepting,
    setAccepting,
  ] = useState<TenantPriceChange | null>(null);
  const pending = changes.data?.data ?? [];
  if (pending.length === 0)
    return null;
  return (
    <>
      {pending.map(change => (
        <Alert
          key={change.id}
          variant="destructive"
          data-testid="pending-price-change"
        >
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>{change.demoted ? "Your account is paused until you accept the new price" : "Please review your new subscription price"}</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>
              {`${change.planName} is going up from ${formatCurrency(
                change.oldPerDeviceNgn,
                "NGN",
              )} to ${formatCurrency(
                change.newPerDeviceNgn,
                "NGN",
              )}. You keep the current price until you accept.`}
              {!change.demoted && ` Accept by ${formatLongDate(change.deadline)} to avoid your account being paused.`}
            </p>
            <Button
              size="sm"
              onClick={() => setAccepting(change)}
            >
              Review and accept
            </Button>
          </AlertDescription>
        </Alert>
      ))}
      {accepting && (
        <AcceptPriceDialog
          change={accepting}
          onClose={() => setAccepting(null)}
        />
      )}
    </>
  );
}

/** Price changes waiting for the customer's signature. Auto-renewal lives on the plan card. */
export function SubscriptionLifecycleCard() {
  return (
    <div className="space-y-4 empty:hidden">
      <PendingPriceChanges />
    </div>
  );
}
