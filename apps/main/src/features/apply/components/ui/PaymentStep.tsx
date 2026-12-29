import type { OnboardingStockReview } from "@truckmoov/api/auth/device-stock";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import { useQuery } from "@tanstack/react-query";
import {
  getOnboardingOrderQueryOptions,
  useStartOnboardingPayment,
  useVerifyOnboardingPayment,
} from "@truckmoov/api/auth";
import { getApplicationStockShortfall } from "@truckmoov/api/auth/device-stock";

import {
  FLEET_SUBSCRIPTION, subscriptionAmountLabel,
} from "@truckmoov/app-core/apply/subscriptionPlan";
import { OnboardingStockBreakdown } from "@truckmoov/reusables/components/onboarding-stock-breakdown";
import { useOnboardingStockReview } from "@truckmoov/reusables/hooks/use-onboarding-stock-review";
import {
  AlertCircle,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import {
  useEffect,
  useState,
} from "react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { DeviceRequestsEditor } from "@/features/apply/components/ui/DeviceRequestsEditor";
import {
  PayRefusedCard, SignupTrackers,
} from "@/features/apply/components/ui/SignupTrackers";
import { StockGateCard } from "@/features/apply/components/ui/StockGateCard";
import { StockShortfallCard } from "@/features/apply/components/ui/StockShortfallCard";
import { useApplyDraftStore } from "@/features/apply/stores/applyDraftStore";
import { formatCurrency } from "@/lib/currency";

type PaymentStepProps = {
  applicationId: string;
  onContinue: () => void;
  /** Sends the applicant back to Fleet Requirements when the order can't be priced. */
  onEditFleet: () => void;
};

/** The provider redirects back here; confirmation itself arrives by webhook. */
export const PAYMENT_RETURN_PARAM = "payment";
const POLL_MS = 5000;
const POLL_LIMIT_MS = 2 * 60 * 1000;
const VERIFY_MS = 30_000;
// Survives the redirect to the provider, so the window runs from when payment started.
const startKey = (id: string) => `truckmoov_payment_started_${id}`;

function readPaymentStart(id: string) {
  try {
    const value = Number(window.sessionStorage.getItem(startKey(id)));
    return value > 0 ? value : null;
  }
  catch {
    return null;
  }
}

function savePaymentStart(id: string, at: number | null) {
  try {
    if (at) {
      window.sessionStorage.setItem(
        startKey(id),
        String(at),
      );
    }
    else {
      window.sessionStorage.removeItem(startKey(id));
    }
  }
  catch {}
}
const STAGES_AFTER_PAYMENT = [
  "installation_scheduling",
  "installation",
  "connectivity_verification",
  "fleet_ready",
];

function paymentError(error: unknown) {
  const err = error as ServerErrorResponse;
  if (err.statusCode === 402)
    return "Your payment was declined. Try again.";
  if (err.statusCode === 503)
    return "Payments are temporarily unavailable. Please try again later. This isn't a problem with your details.";
  if (err.statusCode === 409 && /stage/i.test(err.message))
    return "Payment opens once your devices have been allocated. We'll email you when you can pay.";
  return err.message || "The payment couldn't be started. Try again.";
}

/**
 * Step 4 (TRU-FE-14). Runs on the draft token — no account exists yet. The order is
 * priced by the server from the application's device rows, so nothing here computes or
 * sends a total. In demo mode the server settles the payment immediately and the order
 * refreshes as paid; a real provider, when enabled, still redirects and is confirmed by
 * the webhook.
 */
export function PaymentStep({
  applicationId,
  onContinue,
  onEditFleet,
}: PaymentStepProps) {
  // Returning from the provider: confirm by polling until the webhook lands.
  const [
    pollStartedAt,
    setPollStartedAt,
  ] = useState<number | null>(() => (new URLSearchParams(window.location.search).has(PAYMENT_RETURN_PARAM)
    ? readPaymentStart(applicationId) ?? Date.now()
    : null));
  const confirming = pollStartedAt !== null;
  const [
    windowEnded,
    setWindowEnded,
  ] = useState(false);
  const orderQuery = useQuery({
    ...getOnboardingOrderQueryOptions(applicationId),
    refetchInterval: query => (confirming
      && query.state.data?.data.payment?.status === "pending"
      && !windowEnded
      ? POLL_MS
      : false),
  });
  const verifyPayment = useVerifyOnboardingPayment();
  const verify = verifyPayment.mutate;
  const orderData = orderQuery.data?.data;

  const payment = orderData?.payment ?? null;
  // Paid, or the stage has already moved past payment (the webhook landed).
  const paid = payment?.status === "paid" || STAGES_AFTER_PAYMENT.includes(orderData?.stage ?? "");
  const pending = payment?.status === "pending";
  const showStockReview = orderData?.stage === "payment" && !pending && !paid;
  const stockReview = useOnboardingStockReview(
    applicationId,
    showStockReview,
  );
  const review: OnboardingStockReview | null | undefined = showStockReview ? stockReview.data : null;
  const [
    editingAlternatives,
    setEditingAlternatives,
  ] = useState(false);
  const [
    editingDevices,
    setEditingDevices,
  ] = useState(false);
  const order = review?.order ?? orderData?.order;
  const billingCycle = useApplyDraftStore(state => state.licence.billingCycle) ?? "monthly";
  const payable = review ? review.order.deviceCount > 0 && !review.short : orderData?.payable === true;
  const stockReviewPanel = review ? (
    <StockGateCard
      applicationId={applicationId}
      review={review}
      selections={stockReview.selections}
      onSelectionsChange={stockReview.setSelections}
      onEditingChange={setEditingAlternatives}
      onEditFleet={() => setEditingDevices(true)}
    />
  ) : null;
  const shortfallQuery = useQuery({
    queryKey: [
      "onboarding-stock-shortfall",
      applicationId,
    ],
    queryFn: () => getApplicationStockShortfall(applicationId),
    enabled: payment?.status === "paid" || payment?.status === "refunded",
    retry: false,
  });
  const shortfall = payment?.status === "paid" ? shortfallQuery.data ?? null : null;
  const refundedToWallet = payment?.status === "refunded"
    && !!shortfallQuery.data?.shortfalls.length
    && shortfallQuery.data.shortfalls.every(item => item.status === "refunded");
  const choosingShortfall = shortfall?.open === true;

  // Ask the provider directly in case its webhook is late, then every so often until the window ends.
  useEffect(
    () => {
      if (pollStartedAt === null)
        return;
      verify({ id: applicationId });
      const remaining = Math.max(
        0,
        pollStartedAt + POLL_LIMIT_MS - Date.now(),
      );
      const interval = setInterval(
        verify,
        VERIFY_MS,
        { id: applicationId },
      );
      const end = setTimeout(
        () => {
          clearInterval(interval);
          setWindowEnded(true);
        },
        remaining,
      );
      return () => {
        clearInterval(interval);
        clearTimeout(end);
      };
    },
    [
      applicationId,
      pollStartedAt,
      verify,
    ],
  );

  useEffect(
    () => {
      if (paid) {
        savePaymentStart(
          applicationId,
          null,
        );
      }
    },
    [
      applicationId,
      paid,
    ],
  );

  const startPayment = useStartOnboardingPayment();
  const [
    payError,
    setPayError,
  ] = useState<string | null>(null);
  const [
    refusedLines,
    setRefusedLines,
  ] = useState<NonNullable<ServerErrorResponse["lines"]> | null>(null);
  const modelName = (modelId: string) => {
    const line = review?.lines.find(l => l.modelId === modelId);
    const option = review?.lines.flatMap(l => l.options).find(o => o.modelId === modelId);
    const named = line ?? option;
    return named ? `${named.manufacturer} ${named.model}` : undefined;
  };

  // Strip the return marker so a reload doesn't restart the confirmation wait.
  useEffect(
    () => {
      const params = new URLSearchParams(window.location.search);
      if (!params.has(PAYMENT_RETURN_PARAM))
        return;
      params.delete(PAYMENT_RETURN_PARAM);
      const query = params.toString();
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${query ? `?${query}` : ""}`,
      );
    },
    [],
  );

  async function pay() {
    setPayError(null);
    setRefusedLines(null);
    const startedAt = Date.now();
    savePaymentStart(
      applicationId,
      startedAt,
    );
    try {
      const res = await startPayment.mutateAsync({
        id: applicationId,
        data: {
          expectedDeviceCount: order?.deviceCount,
          ...(review ? {
            stockReview: {
              fingerprint: review.fingerprint, selections: stockReview.selections,
            },
          } : {}),
          redirectUrl: `${window.location.origin}/apply?${PAYMENT_RETURN_PARAM}=return`,
        },
      });
      if (res.data.authorizationUrl) {
        window.location.assign(res.data.authorizationUrl);
        return;
      }
      if (res.data.paid) {
        onContinue();
        return;
      }
      // The provider may have settled without a redirect; confirm by polling.
      const refreshed = await orderQuery.refetch();
      const data = refreshed.data?.data;
      if (data?.payment?.status === "paid" || STAGES_AFTER_PAYMENT.includes(data?.stage ?? "")) {
        onContinue();
        return;
      }
      // No hosted page to visit: wait for the webhook here instead.
      setWindowEnded(false);
      setPollStartedAt(startedAt);
    }
    catch (error) {
      const refused = error as ServerErrorResponse;
      if (refused.code === "NOT_ENOUGH_STOCK")
        setRefusedLines(refused.lines ?? []);
      else
        setPayError(paymentError(error));
      savePaymentStart(
        applicationId,
        null,
      );
      if ((error as ServerErrorResponse).statusCode === 409) {
        void orderQuery.refetch();
        if (showStockReview)
          void stockReview.refetch();
      }
    }
  }

  if (orderQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (orderQuery.isError || !orderData || !order) {
    const message = (orderQuery.error as ServerErrorResponse | null)?.message;
    const fleetProblem = message ? /device|plan/i.test(message) : false;
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <AlertCircle className="h-8 w-8 text-destructive" />
        <p className="max-w-md text-sm text-muted-foreground">
          {message ?? "Your order couldn't be loaded."}
        </p>
        <Button
          variant="outline"
          onClick={() => (fleetProblem ? onEditFleet() : void orderQuery.refetch())}
        >
          {fleetProblem ? "Review your fleet" : "Try again"}
        </Button>
      </div>
    );
  }

  if (showStockReview && stockReview.isError) {
    return (
      <section
        className="space-y-2 rounded-xl border p-4"
        role="alert"
      >
        <p>We couldn’t check device stock. No payment has started.</p>
        <button
          type="button"
          className="text-primary underline"
          onClick={() => void stockReview.refetch()}
        >
          Retry stock check
        </button>
      </section>
    );
  }
  if (showStockReview && stockReview.isPending) {
    return (
      <p
        className="flex items-center gap-2 p-4 text-sm text-foreground/80"
        role="status"
      >
        <Loader2 className="h-4 w-4 animate-spin" />
        Checking your devices are still in stock…
      </p>
    );
  }
  if (order.deviceCount === 0 && !paid && !review) {
    return (
      <div className="space-y-4">
        {stockReviewPanel}
        {!editingAlternatives && (
          <OnboardingStockBreakdown
            applicationId={applicationId}
            paid={false}
            zero
            hideRows={!!review}
          />
        )}
        {payError && (
          <p
            role="alert"
            className="text-destructive"
          >
            {payError}
          </p>
        )}
      </div>
    );
  }
  const waitingForWebhook = confirming && pending;
  const pollTimedOut = waitingForWebhook && windowEnded;
  // The server prices the order on the application's saved cycle; the draft only fills in for an older API.
  const orderCycle = order.billingCycle ?? billingCycle;
  const planName = order.planName || FLEET_SUBSCRIPTION.name;

  const total = formatCurrency(order.totalNgn);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Badge className="rounded-full bg-success/15 text-success hover:bg-success/15">Application approved</Badge>
        {paid
          ? <p className="text-3xl font-bold tracking-tight text-foreground">Payment confirmed</p>
          : <p className="text-3xl font-bold tracking-tight text-foreground">{`${total} due today`}</p>}
        <p className="text-sm text-foreground/80">
          {paid
            ? "Next, book your installation. Your subscription starts once your devices are installed and checked."
            : "Pay now, then book your installation. Your subscription starts once your devices are installed and checked."}
        </p>
      </div>

      {refundedToWallet && (
        <p
          role="status"
          className="rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-foreground"
        >
          Your payment was refunded to your wallet. Pick devices again to continue.
          {" "}
          <button
            type="button"
            className="font-medium text-primary underline"
            onClick={() => setEditingDevices(true)}
          >
            Pick devices again
          </button>
        </p>
      )}
      {refusedLines && !paid && (
        <PayRefusedCard
          applicationId={applicationId}
          lines={refusedLines.map(line => ({
            ...line, name: modelName(line.modelId),
          }))}
          onPickAnother={() => setEditingDevices(true)}
        />
      )}
      {paid && <SignupTrackers applicationId={applicationId} />}
      {shortfall && (
        <StockShortfallCard
          applicationId={applicationId}
          shortfall={shortfall}
          onResolved={() => void orderQuery.refetch()}
        />
      )}
      {stockReviewPanel ?? (!shortfall && (
        <OnboardingStockBreakdown
          applicationId={applicationId}
          paid={paid}
          zero={false}
        />
      ))}

      <div className="rounded-2xl border border-border/70 bg-card/60 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-foreground">Quotation</h3>
          {paid
            ? <Badge className="rounded-full bg-success/15 text-success hover:bg-success/15">Payment Confirmed</Badge>
            : payment?.status === "failed" || payment?.status === "mismatch"
              ? (
                  <Badge
                    variant="destructive"
                    className="rounded-full"
                  >
                    {payment.status === "mismatch" ? "Payment needs attention" : "Payment failed"}
                  </Badge>
                )
              : (
                  <Badge
                    variant="secondary"
                    className="rounded-full"
                  >
                    Awaiting payment
                  </Badge>
                )}
        </div>

        <div className="mt-4 rounded-xl border border-border/60 bg-muted/20 p-4">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Selected Subscription Plan</p>
          <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
            <p className="text-lg font-semibold text-foreground">{`${planName} (${orderCycle === "annual" ? "Annual" : "Monthly"})`}</p>
            <p className="text-sm text-muted-foreground">
              {`License plan price: ${subscriptionAmountLabel(
                order.perDeviceNgn,
                orderCycle,
              )}`}
            </p>
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            {`Your license plan is charged once and covers the platform licence, SIM and data connectivity. Tracking devices are a one-time purchase${order.trackingDevicePerDeviceNgn ? ` at ${formatCurrency(order.trackingDevicePerDeviceNgn)} each` : ""}, and installation is quoted separately below.`}
          </p>
        </div>

        <dl className="mt-4 space-y-2 text-sm">
          <Line
            label={`Tracking devices (${order.deviceCount} × ${formatCurrency(order.trackingDevicePerDeviceNgn ?? 0)})`}
            value={formatCurrency(order.trackingDevicesNgn ?? 0)}
          />
          <Line
            label={`${planName} plan`}
            value={formatCurrency(order.perDeviceNgn)}
          />
          <Line
            label="Installation"
            value={formatCurrency(order.installationNgn)}
          />
          {(order.telecomMasterSimNgn ?? 0) > 0 && (
            <Line
              label="New Telematics SIM"
              value={formatCurrency(order.telecomMasterSimNgn ?? 0)}
            />
          )}
          <Line
            label="Discount"
            value={`- ${formatCurrency(order.discountNgn ?? 0)}`}
          />
          <Line
            label="Subtotal"
            value={formatCurrency(order.subtotalNgn)}
          />
          <Line
            label={`VAT (${vatRateLabel(order.taxRateBp)})`}
            value={formatCurrency(order.taxNgn)}
          />
          <div className="flex items-center justify-between border-t border-border/60 pt-3">
            <dt className="text-sm font-semibold text-foreground">Grand Total</dt>
            <dd className="text-lg font-bold text-foreground">{formatCurrency(order.totalNgn)}</dd>
          </div>
        </dl>

        <div className="flex justify-end">
          {paid
            ? (
                <Button
                  size="lg"
                  className="mt-5 w-full sm:w-auto"
                  disabled={choosingShortfall}
                  onClick={onContinue}
                >
                  Continue to Installation Scheduling
                </Button>
              )
            : (
                <Button
                  size="lg"
                  className="mt-5 w-full sm:w-auto"
                  loading={startPayment.isPending}
                  disabled={!payable || waitingForWebhook || editingAlternatives || (showStockReview && stockReview.isFetching)}
                  onClick={() => void pay()}
                >
                  {`Pay ${total}`}
                </Button>
              )}
        </div>
      </div>

      {waitingForWebhook && !pollTimedOut && (
        <p className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
          Confirming your payment with the provider. This usually takes a few seconds.
        </p>
      )}
      {pollTimedOut && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-muted-foreground">
          <span>We're still confirming your payment. We'll email you once it's confirmed. Don't pay again.</span>
          <Button
            variant="outline"
            size="sm"
            loading={verifyPayment.isPending}
            onClick={() => verify({ id: applicationId })}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Check again
          </Button>
        </div>
      )}
      {payment?.status === "failed" && !paid && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          Your last payment attempt failed. You can try again.
        </p>
      )}
      {payment?.status === "mismatch" && !paid && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          {`${payment.problem ?? "We received a payment that does not match the amount due."} Reference: ${payment.reference}.`}
        </p>
      )}
      {!payable && !paid && !review && (
        <p className="rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-muted-foreground">
          Payment isn't open yet. We'll email you when you can pay.
        </p>
      )}
      {payError && <p className="text-sm text-destructive">{payError}</p>}
      <DeviceRequestsEditor
        applicationId={applicationId}
        open={editingDevices}
        onOpenChange={setEditingDevices}
      />

    </div>
  );
}

/** 750 basis points → "7.5%". */
function vatRateLabel(taxRateBp: number | undefined) {
  return `${Number(((taxRateBp ?? 0) / 100).toFixed(2))}%`;
}

function Line({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-foreground/80">{label}</dt>
      <dd className="font-medium text-foreground">{value}</dd>
    </div>
  );
}
