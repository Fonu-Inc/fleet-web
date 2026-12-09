import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import { useQuery } from "@tanstack/react-query";
import {
  getDataBundleSpendingLimitQueryOptions,
  useDisableDataBundleSpendingLimit,
  useSaveDataBundleSpendingLimit,
} from "@truckmoov/api/auth";
import {
  AlertCircle, AlertTriangle, CheckCircle2, Gauge, Mail,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/shadcn/alert-dialog";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Progress } from "@/components/shadcn/progress";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { useCurrency } from "@/contexts/CurrencyContext";

type SpendingLimitSettingsProps = {
  tenantId: string;
  onUpdate?: () => void;
};

const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

function errorMessage(err: unknown, fallback: string) {
  return (err as Partial<ServerErrorResponse> | undefined)?.message ?? fallback;
}

export function SpendingLimitSettings({
  tenantId: _tenantId, onUpdate,
}: SpendingLimitSettingsProps) {
  const { format } = useCurrency();
  const limitQuery = useQuery(getDataBundleSpendingLimitQueryOptions());
  const save = useSaveDataBundleSpendingLimit();
  const disable = useDisableDataBundleSpendingLimit();
  const settings = limitQuery.data?.data;
  const isLoading = limitQuery.isPending;

  const [
    dialogOpen,
    setDialogOpen,
  ] = useState(false);
  const [
    confirmDisableOpen,
    setConfirmDisableOpen,
  ] = useState(false);
  const [
    monthlyLimit,
    setMonthlyLimit,
  ] = useState("50000");
  const [
    resetDay,
    setResetDay,
  ] = useState("1");
  const [
    alertEmail,
    setAlertEmail,
  ] = useState("");
  const [
    errors,
    setErrors,
  ] = useState<{
    monthlyLimit?: string; alertEmail?: string;
  }>({});
  const isPersisting = save.isPending || disable.isPending;

  const openDialog = () => {
    if (settings?.enabled) {
      setMonthlyLimit(String(settings.monthlyLimit));
      setResetDay(String(Math.min(
        settings.resetDayOfMonth,
        28,
      )));
      setAlertEmail(settings.alertEmail ?? "");
    }
    setErrors({});
    setDialogOpen(true);
  };

  const handleSave = () => {
    const amount = Number.parseFloat(monthlyLimit);
    const email = alertEmail.trim();
    const next = {
      monthlyLimit: amount > 0 ? undefined : "Enter a monthly limit above ₦0",
      alertEmail: !email || EMAIL.test(email) ? undefined : "Enter a valid email address",
    };
    setErrors(next);
    if (next.monthlyLimit || next.alertEmail)
      return;
    save.mutate(
      {
        data: {
          monthlyLimit: amount, resetDayOfMonth: Number(resetDay), alertEmail: email || null,
        },
      },
      {
        onSuccess: () => {
          toast.success(settings?.enabled ? "Spending limit updated" : "Spending limit enabled");
          setDialogOpen(false);
          onUpdate?.();
        },
        onError: err => toast.error(errorMessage(
          err,
          "Spending limit could not be saved. Try again.",
        )),
      },
    );
  };

  const handleDisable = () => {
    disable.mutate(
      undefined,
      {
        onSuccess: () => {
          toast.success("Spending limit disabled");
          setConfirmDisableOpen(false);
          onUpdate?.();
        },
        onError: err => toast.error(errorMessage(
          err,
          "Spending limit could not be disabled. Try again.",
        )),
      },
    );
  };

  const enabled = !!settings?.enabled;
  const currentSpending = settings?.spentThisMonth ?? 0;
  const limit = settings?.monthlyLimit ?? 0;
  const spendingPercentage = limit > 0 ? Math.min(
    100,
    (currentSpending / limit) * 100,
  ) : 0;
  const isNearLimit = spendingPercentage >= 80;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-muted rounded w-1/3"></div>
            <div className="h-8 bg-muted rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="h-full flex flex-col">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Gauge className="h-5 w-5 text-primary" />
                Spending Limits
              </CardTitle>
              <CardDescription>
                Control your monthly communication spending
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 pb-4 flex-1 flex flex-col">
          {enabled && limit > 0 && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Current Month Usage</span>
                <span className={isNearLimit ? "text-destructive font-medium" : ""}>
                  {format(currentSpending)}
                  {" / "}
                  {format(limit)}
                </span>
              </div>
              <Progress
                value={spendingPercentage}
                className={isNearLimit ? "[&>div]:bg-destructive" : ""}
              />
              {isNearLimit && (
                <div className="flex items-center gap-2 text-sm text-destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <span>You're approaching your spending limit</span>
                </div>
              )}
            </div>
          )}

          {enabled && (
            <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 space-y-2 text-sm">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-5 w-5 text-success mt-0.5" />
                <p className="font-medium text-foreground">Spending limit is active</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <p className="text-muted-foreground">Monthly Limit</p>
                  <p className="font-medium text-foreground">{format(limit)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Reset Day</p>
                  <p className="font-medium text-foreground">
                    Day
                    {" "}
                    {settings?.resetDayOfMonth}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Spending Cap</p>
                  <p className="font-medium text-foreground">
                    {format(limit)}
                    {" "}
                    / month
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Trigger</p>
                  <p className="font-medium text-foreground">Block at 100%</p>
                </div>
                <div className="col-span-2">
                  <p className="text-muted-foreground">Alert Email</p>
                  <p className="font-medium text-foreground truncate">{settings?.alertEmail || "Not set"}</p>
                </div>
              </div>
            </div>
          )}

          {!enabled && (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6 px-4 rounded-lg border border-dashed border-border bg-muted/20">
              <Gauge className="h-8 w-8 text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">
                Spending Limits are currently disabled. Enable them to cap your monthly communication costs and get alerts before you hit the cap.
              </p>
            </div>
          )}

          <div className="mt-auto space-y-2">
            {enabled
              ? (
                  <>
                    <Button
                      onClick={openDialog}
                      variant="outline"
                      className="w-full"
                    >
                      Edit Settings
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => setConfirmDisableOpen(true)}
                      disabled={isPersisting}
                      className="w-full"
                    >
                      Disable Spending Limit
                    </Button>
                  </>
                )
              : (
                  <Button
                    onClick={openDialog}
                    className="w-full"
                  >
                    Enable Spending Limit
                  </Button>
                )}
          </div>
        </CardContent>
      </Card>

      <AlertDialog
        open={confirmDisableOpen}
        onOpenChange={setConfirmDisableOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disable Spending Limit?</AlertDialogTitle>
            <AlertDialogDescription>
              Communications will no longer be capped or blocked when monthly spending reaches the limit. You can re-enable this at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPersisting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDisable();
              }}
              disabled={isPersisting}
            >
              {isPersisting ? "Disabling..." : "Disable"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gauge className="h-5 w-5 text-primary" />
              {enabled ? "Edit Spending Limit" : "Enable Spending Limit"}
            </DialogTitle>
            <DialogDescription>
              Cap your monthly communication costs and get notified before you hit the limit
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-primary mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-foreground">How it works</p>
                <p className="text-muted-foreground">
                  Communications will be blocked once your monthly spending reaches the limit you set.
                  You'll be notified at 80% and 100% usage.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="monthlyLimit"
                required
              >
                Monthly Limit (₦)
              </Label>
              <Input
                id="monthlyLimit"
                type="number"
                value={monthlyLimit}
                onChange={e => setMonthlyLimit(e.target.value)}
                placeholder="50000"
                min="1"
                aria-invalid={!!errors.monthlyLimit}
              />
              {errors.monthlyLimit && <p className="text-xs text-destructive">{errors.monthlyLimit}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="resetDay">Reset Day of Month</Label>
              <Select
                value={resetDay}
                onValueChange={setResetDay}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select day" />
                </SelectTrigger>
                <SelectContent>
                  {Array.from(
                    { length: 28 },
                    (_, i) => i + 1,
                  ).map(day => (
                    <SelectItem
                      key={day}
                      value={day.toString()}
                    >
                      Day
                      {" "}
                      {day}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Usage counter resets on this day each month
              </p>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="alertEmail"
                className="flex items-center gap-2"
              >
                <Mail className="h-4 w-4" />
                Alert Email
              </Label>
              <Input
                id="alertEmail"
                type="email"
                value={alertEmail}
                onChange={e => setAlertEmail(e.target.value)}
                placeholder="alerts@company.com"
                aria-invalid={!!errors.alertEmail}
              />
              {errors.alertEmail
                ? <p className="text-xs text-destructive">{errors.alertEmail}</p>
                : (
                    <p className="text-xs text-muted-foreground">
                      Optional. Receive email notifications at 80% and 100% of your limit
                    </p>
                  )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={isPersisting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={isPersisting}
            >
              {isPersisting ? "Saving..." : enabled ? "Save Changes" : "Enable Spending Limit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
