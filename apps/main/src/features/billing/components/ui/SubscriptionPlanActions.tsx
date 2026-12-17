import type { TenantInvoiceDetail } from "@truckmoov/api/billing";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import type { Notice } from "@/features/billing/utils/renewalNotice";
import {
  CreditCard, Info, RefreshCw, Repeat, TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/shadcn/alert-dialog";
import { Button } from "@/components/shadcn/button";
import {
  useAutoRenewOn, useSetAutoRenew,
} from "@/features/billing/hooks/useSubscriptionLifecycle";
import {
  formatDay, ngn,
} from "@/features/billing/utils/billingHelpers";
import { RENEWAL_WINDOW_DAYS } from "@/features/billing/utils/renewalNotice";
import { cn } from "@/lib/utils";
import { PayInvoiceButton } from "./PayInvoiceButton";

function ActionRow({
  icon: Icon, title, description, testId, children,
}: {
  icon: typeof Repeat; title: string; description: string; testId: string; children: React.ReactNode;
}) {
  return (
    <div
      className="flex flex-col items-start justify-between gap-4 rounded-xl border border-border bg-background/60 p-4 sm:flex-row sm:items-center"
      data-testid={testId}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

const NOTICE_TONE = {
  info: "border-primary/40 bg-primary/10 text-foreground",
  warning: "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200",
  danger: "border-destructive/40 bg-destructive/10 text-destructive",
};

export function RenewalNotice({ notice }: { notice: Notice }) {
  const Icon = notice.tone === "info" ? Info : TriangleAlert;
  return (
    <div
      role="status"
      data-testid="renewal-notice"
      className={cn(
        "flex items-start gap-3 rounded-xl border p-4",
        NOTICE_TONE[notice.tone],
      )}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="min-w-0">
        <p className="text-sm font-semibold">{notice.title}</p>
        <p className="mt-0.5 text-sm opacity-90">{notice.description}</p>
      </div>
    </div>
  );
}

export function BillingCycleCard({ cycle }: { cycle: "Monthly" | "Annual" }) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-background/60 p-4"
      data-testid="billing-cycle-change"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Repeat className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">Billing Cycle</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {`Switch between monthly and annual billing. The change takes effect when your current ${cycle.toLowerCase()} cycle ends.`}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        {/* ponytail: no endpoint schedules a billing-cycle change (needs POST /auth/billing/cycle-change
            and the pending change on GET /auth/billing/licence). */}
        <Button
          variant="outline"
          className="rounded-xl"
          disabled
        >
          Change billing cycle
        </Button>
      </div>
    </div>
  );
}

/**
 * Pays the server's renewal invoice (plan only). Open once the server has issued it,
 * which is inside the renewal window.
 */
export function RenewSubscriptionCard({
  invoice, planLabel, periodEnd,
}: {
  invoice: TenantInvoiceDetail | undefined; planLabel: string; periodEnd: string;
}) {
  const open = !!invoice?.payable;
  const opensOn = new Date(Date.parse(periodEnd) - RENEWAL_WINDOW_DAYS * 86_400_000).toISOString();
  return (
    <ActionRow
      icon={CreditCard}
      title="Renew Subscription"
      testId="renew-subscription"
      description={open
        ? `Pay ${ngn(invoice.totalNgn)} to renew your ${planLabel} plan. Only the subscription plan is charged.`
        : `You can renew from ${formatDay(opensOn)}, seven days before your plan expires.`}
    >
      {open
        ? (
            <PayInvoiceButton
              invoice={invoice}
              label="Renew Subscription"
              icon={CreditCard}
              size="default"
              className="shrink-0"
            />
          )
        : (
            <Button
              type="button"
              className="shrink-0"
              disabled
            >
              <CreditCard className="mr-2 h-4 w-4" />
              Renew Subscription
            </Button>
          )}
    </ActionRow>
  );
}

function errorMessage(err: unknown, fallback: string) {
  return (err as Partial<ServerErrorResponse> | undefined)?.message ?? fallback;
}

/**
 * The design's Enable Auto-Renewal button, backed by the live wallet auto-renew setting.
 * ponytail: saving card or bank details for recurring renewals needs the MPG payment
 * service, which isn't connected; until then auto-renewal pays from the wallet only.
 */
export function AutoRenewalCard() {
  const autoRenew = useAutoRenewOn();
  const save = useSetAutoRenew();
  const [
    open,
    setOpen,
  ] = useState(false);
  const enabled = autoRenew.on;
  const apply = () => save.mutate(
    { autoRenew: !enabled },
    {
      onSuccess: () => {
        toast.success(enabled ? "Auto-renewal turned off" : "Auto-renewal turned on");
        setOpen(false);
      },
      onError: err => toast.error(errorMessage(
        err,
        "Could not update auto-renewal. Try again.",
      )),
    },
  );

  return (
    <ActionRow
      icon={RefreshCw}
      title="Auto-Renewal"
      testId="auto-renewal"
      description="Renew automatically from your wallet when your renewal invoice falls due."
    >
      <Button
        type="button"
        className="shrink-0"
        disabled={autoRenew.isLoading}
        onClick={() => setOpen(true)}
      >
        <RefreshCw className="mr-2 h-4 w-4" />
        {enabled ? "Manage Auto-Renewal" : "Enable Auto-Renewal"}
      </Button>
      <AlertDialog
        open={open}
        onOpenChange={setOpen}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{enabled ? "Manage Auto-Renewal" : "Enable Auto-Renewal"}</AlertDialogTitle>
            <AlertDialogDescription>
              {enabled
                ? "Auto-renewal is on. When your renewal invoice falls due, we pay it from your wallet if the balance covers it. If it does not, we email you how to pay."
                : "When your renewal invoice falls due, we pay it from your wallet if the balance covers it. If it does not, we email you how to pay. Saving card or bank details for renewals is not available yet."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">{enabled ? "Keep it on" : "Cancel"}</AlertDialogCancel>
            <AlertDialogAction
              className={cn(
                "rounded-xl",
                enabled && "bg-destructive text-destructive-foreground hover:bg-destructive/90",
              )}
              disabled={save.isPending}
              onClick={(event) => {
                event.preventDefault();
                apply();
              }}
            >
              {enabled ? "Turn off auto-renewal" : "Enable Auto-Renewal"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ActionRow>
  );
}
