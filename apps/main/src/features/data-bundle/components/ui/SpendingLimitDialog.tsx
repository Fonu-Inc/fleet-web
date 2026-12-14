import { useQuery } from "@tanstack/react-query";
import {
  getDataBundleSpendingLimitQueryOptions,
  useDisableDataBundleSpendingLimit,
  useSaveDataBundleSpendingLimit,
} from "@truckmoov/api/auth";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Progress } from "@/components/shadcn/progress";
import { formatNgn } from "@/features/data-bundle/utils/dataBundle";

type SpendingLimitDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function SpendingLimitDialog({
  open, onOpenChange,
}: SpendingLimitDialogProps) {
  const limitQuery = useQuery({
    ...getDataBundleSpendingLimitQueryOptions(),
    enabled: open,
  });
  const saveLimit = useSaveDataBundleSpendingLimit();
  const disableLimit = useDisableDataBundleSpendingLimit();
  const current = limitQuery.data?.data;

  // Drafts stay null until edited, so the saved values show once they load.
  const [
    draftLimit,
    setDraftLimit,
  ] = useState<string | null>(null);
  const [
    draftDay,
    setDraftDay,
  ] = useState<string | null>(null);
  const monthlyLimit = draftLimit ?? (current?.enabled && current.monthlyLimit > 0 ? String(current.monthlyLimit) : "");
  const resetDay = draftDay ?? String(current?.resetDayOfMonth || 1);

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setDraftLimit(null);
      setDraftDay(null);
    }
    onOpenChange(next);
  };

  const amount = Number(monthlyLimit);
  const day = Number(resetDay);
  const valid = Number.isFinite(amount) && amount > 0 && Number.isInteger(day) && day >= 1 && day <= 28;
  const usedPct = current?.enabled && current.monthlyLimit > 0
    ? Math.min(
        100,
        (current.spentThisMonth / current.monthlyLimit) * 100,
      )
    : 0;

  const save = async () => {
    try {
      await saveLimit.mutateAsync({
        data: {
          monthlyLimit: amount, resetDayOfMonth: day,
        },
      });
      toast.success("Spending limit saved");
      handleOpenChange(false);
    }
    catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save the spending limit");
    }
  };

  const turnOff = async () => {
    try {
      await disableLimit.mutateAsync();
      toast.success("Spending limit turned off");
      handleOpenChange(false);
    }
    catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to turn off the spending limit");
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent className="max-w-md sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Spending Limit
          </DialogTitle>
          <DialogDescription>
            Bundle purchases that would take this month&apos;s spend over the limit are refused.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {current?.enabled && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Spent this month</span>
                <span className="font-medium">
                  {formatNgn(current.spentThisMonth)}
                  {" of "}
                  {formatNgn(current.monthlyLimit)}
                </span>
              </div>
              <Progress
                value={usedPct}
                className="h-2"
              />
            </div>
          )}
          <div className="space-y-2">
            <Label
              htmlFor="spending-limit-amount"
              required
            >
              Monthly limit (NGN)
            </Label>
            <Input
              id="spending-limit-amount"
              type="number"
              min={1}
              inputMode="decimal"
              value={monthlyLimit}
              onChange={e => setDraftLimit(e.target.value)}
              disabled={limitQuery.isLoading}
            />
          </div>
          <div className="space-y-2">
            <Label
              htmlFor="spending-limit-reset"
              required
            >
              Resets on day of month
            </Label>
            <Input
              id="spending-limit-reset"
              type="number"
              min={1}
              max={28}
              value={resetDay}
              onChange={e => setDraftDay(e.target.value)}
              disabled={limitQuery.isLoading}
            />
            <p className="text-xs text-muted-foreground">1 to 28, so every month has the day.</p>
          </div>
        </div>

        <DialogFooter className="gap-2">
          {current?.enabled && (
            <Button
              variant="outline"
              onClick={turnOff}
              disabled={disableLimit.isPending}
            >
              Turn off
            </Button>
          )}
          <Button
            variant="gradient"
            onClick={save}
            disabled={!valid || saveLimit.isPending}
          >
            Save limit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
