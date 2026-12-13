import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import { useQuery } from "@tanstack/react-query";
import {
  getDataBundleWalletBalanceQueryOptions,
  getDataBundleWalletLedgerQueryOptions,
  useTopUpDataBundleWallet,
} from "@truckmoov/api/auth";
import {
  CreditCard, Plus, RefreshCw, Smartphone,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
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
import { LEDGER_QUERY } from "@/features/wallet/utils/walletLedger";
import {
  MOBILE_MONEY_PROVIDER,
  MTN_NUMBER_ERROR,
  normalizeMtnNumber,
} from "@/shared/utils/mtnNumber";

const QUICK_AMOUNTS = [
  5000,
  10000,
  25000,
  50000,
  100000,
];

/** The wallet's one Top Up action: the button and the MTN MoMo dialog it opens. */
export function TopUpWalletButton() {
  const balanceQuery = useQuery(getDataBundleWalletBalanceQueryOptions());
  const ledgerQuery = useQuery(getDataBundleWalletLedgerQueryOptions(LEDGER_QUERY));
  const topUp = useTopUpDataBundleWallet();
  const [
    open,
    setOpen,
  ] = useState(false);
  const [
    amount,
    setAmount,
  ] = useState("");
  const [
    phoneNumber,
    setPhoneNumber,
  ] = useState("");
  const [
    phoneTouched,
    setPhoneTouched,
  ] = useState(false);
  const phoneError = phoneTouched && !normalizeMtnNumber(phoneNumber) ? MTN_NUMBER_ERROR : null;
  const balance = balanceQuery.data?.data.balance ?? 0;

  const submit = () => {
    const value = Number.parseFloat(amount);
    if (!(value > 0)) {
      toast.error("Enter an amount to top up");
      return;
    }
    const mobileNumber = normalizeMtnNumber(phoneNumber);
    if (!mobileNumber) {
      setPhoneTouched(true);
      return;
    }
    topUp.mutate(
      {
        data: {
          amount: value, mobileMoneyProvider: MOBILE_MONEY_PROVIDER, mobileNumber,
        },
      },
      {
        onSuccess: (res) => {
          if (res.data.authorizationUrl) {
            window.location.assign(res.data.authorizationUrl);
            return;
          }
          void ledgerQuery.refetch();
          void balanceQuery.refetch();
          toast.success(`₦${value.toLocaleString()} added to your wallet`);
          setOpen(false);
          setAmount("");
        },
        onError: err => toast.error((err as Partial<ServerErrorResponse> | undefined)?.message ?? "Top-up could not be started. Try again."),
      },
    );
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4 mr-2" />
        Top Up
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-primary" />
              Top Up Wallet
            </DialogTitle>
            <DialogDescription>
              Add funds to your wallet using MTN Mobile Money
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Quick Amounts</Label>
              <div className="grid grid-cols-3 gap-2">
                {QUICK_AMOUNTS.map(quick => (
                  <Button
                    key={quick}
                    variant={amount === quick.toString() ? "default" : "outline"}
                    size="sm"
                    onClick={() => setAmount(quick.toString())}
                  >
                    ₦
                    {quick.toLocaleString()}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="topup-amount"
                required
              >
                Amount (₦)
              </Label>
              <Input
                id="topup-amount"
                type="number"
                placeholder="Enter amount"
                value={amount}
                onChange={e => setAmount(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="topup-phone"
                required
              >
                MTN Mobile Number
              </Label>
              <Input
                id="topup-phone"
                type="tel"
                placeholder="e.g., 08031234567"
                value={phoneNumber}
                onChange={e => setPhoneNumber(e.target.value)}
                onBlur={() => setPhoneTouched(true)}
                aria-invalid={!!phoneError}
              />
              {phoneError
                ? <p className="text-xs text-destructive">{phoneError}</p>
                : (
                    <p className="text-xs text-muted-foreground">
                      You'll receive a prompt on this number to approve the payment
                    </p>
                  )}
            </div>

            {amount && (
              <div className="bg-muted rounded-lg p-4">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Amount to pay:</span>
                  <span className="text-xl font-bold">
                    ₦
                    {Number.parseFloat(amount || "0").toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between items-center mt-2 text-sm">
                  <span className="text-muted-foreground">New balance:</span>
                  <span className="font-medium text-success">
                    ₦
                    {(balance + Number.parseFloat(amount || "0")).toLocaleString()}
                  </span>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={submit}
              disabled={topUp.isPending || !amount || !phoneNumber}
            >
              {topUp.isPending
                ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                : <CreditCard className="h-4 w-4 mr-2" />}
              Continue to payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
