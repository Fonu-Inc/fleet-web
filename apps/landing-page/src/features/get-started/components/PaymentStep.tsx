"use client";

import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import { ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { useQuery } from "@tanstack/react-query";
import {
  getOnboardingOrderQueryOptions,
  useStartOnboardingPayment,
  useVerifyOnboardingPayment,
} from "@truckmoov/api/auth";
import {
  FLEET_SUBSCRIPTION, subscriptionAmountLabel,
} from "@truckmoov/app-core/apply/subscriptionPlan";
import {
  useEffect,
  useState,
} from "react";
import { DialogFooter } from "@/features/get-started/components/DialogFooter";
import { OnboardingStockBreakdown } from "@/features/get-started/components/OnboardingStockBreakdown";
import { OnboardingStockReviewPanel } from "@/features/get-started/components/OnboardingStockReview";
import {
  LoadingBlock,
  Notice,
  Pill,
  SectionHeading,
  Spinner,
  StepHeading,
  StepLayout,
} from "@/features/get-started/components/StepParts";
import { useOnboardingStockReview } from "@/features/get-started/hooks/useOnboardingStockReview";
import { useApplyDraftStore } from "@/features/get-started/stores/applyDraftStore";
import { formatCurrency } from "@/features/get-started/utils/formatCurrency";
import {
  CARD_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
} from "@/features/get-started/utils/getStartedContent";
import { cn } from "@/shared/utils";

/** The provider redirects back to the page with `?payment=return`; confirmation itself arrives by webhook. */
const PAYMENT_RETURN_PARAM = "payment";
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
 * Payment for the fleet subscription (main app: PaymentStep). Runs on the draft token; no account
 * exists yet. The server prices the order from the device rows, so nothing here computes a
 * total. In demo mode the server settles the payment immediately; with a real provider the
 * browser redirects and the modal reopens to confirm by polling the order. As in the
 * design, the pay / continue button sits in the quotation card and there is no footer.
 */
export function PaymentStep({
  applicationId,
  onBack,
  onContinue,
  onEditFleet,
}: {
  applicationId: string;
  onBack: () => void;
  onContinue: () => void;
  /** Sends the applicant back to Fleet Requirements when the order can't be priced. */
  onEditFleet: () => void;
}) {
  const billingCycle = useApplyDraftStore(state => state.licence.billingCycle) ?? "monthly";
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
  const review = showStockReview ? stockReview.data : null;
  const [
    editingAlternatives,
    setEditingAlternatives,
  ] = useState(false);
  const order = review?.order ?? orderData?.order;
  const payable = review ? review.order.deviceCount > 0 : orderData?.payable === true;
  const stockReviewPanel = review ? (
    <OnboardingStockReviewPanel
      review={review}
      selections={stockReview.selections}
      onSelectionsChange={stockReview.setSelections}
      onEditingChange={setEditingAlternatives}
    />
  ) : null;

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
          redirectUrl: `${window.location.origin}${window.location.pathname}?${PAYMENT_RETURN_PARAM}=return`,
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
      setWindowEnded(false);
      setPollStartedAt(startedAt);
    }
    catch (error) {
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

  if (orderQuery.isLoading)
    return <StepLayout><LoadingBlock /></StepLayout>;

  if (orderQuery.isError || !orderData || !order) {
    const message = (orderQuery.error as ServerErrorResponse | null)?.message;
    const fleetProblem = message ? /device|plan/i.test(message) : false;
    return (
      <StepLayout
        footer={(
          <DialogFooter
            onBack={onBack}
            continueLabel={fleetProblem ? "Review your fleet" : "Try again"}
            onContinue={() => (fleetProblem ? onEditFleet() : void orderQuery.refetch())}
          />
        )}
      >
        <Notice className="mt-[38px]">{message ?? "Your order couldn't be loaded."}</Notice>
      </StepLayout>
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
        className="p-4 text-sm text-muted-foreground"
        role="status"
      >
        Checking device stock…
      </p>
    );
  }
  if (order.deviceCount === 0 && !paid) {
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

  return (
    <StepLayout>
      {stockReviewPanel ?? (
        <OnboardingStockBreakdown
          applicationId={applicationId}
          paid={paid}
          zero={false}
        />
      )}
      <StepHeading
        title="Payment"
        description="Your application has been approved. Pay your quotation, then schedule installation. Your subscription becomes active only after installation and final system verification."
      />

      <div className="mt-[30px] space-y-4">
        <section className={CARD_CLASS}>
          <SectionHeading
            title="Quotation"
            action={paid
              ? <Pill tone="success">Payment Confirmed</Pill>
              : payment?.status === "failed" || payment?.status === "mismatch"
                ? <Pill tone="danger">{payment.status === "mismatch" ? "Payment needs attention" : "Payment failed"}</Pill>
                : <Pill tone="warning">Awaiting payment</Pill>}
          />
          <div className="rounded-[15px] bg-surface p-4">
            <p className="text-[11px] tracking-wide text-muted-foreground uppercase">Selected Subscription Plan</p>
            <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
              <p className="text-lg font-semibold text-heading">{`${planName} (${orderCycle === "annual" ? "Annual" : "Monthly"})`}</p>
              <p className="text-sm text-muted-foreground">
                {`License plan price: ${subscriptionAmountLabel(
                  order.perDeviceNgn,
                  orderCycle,
                )}`}
              </p>
            </div>
            <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="mt-px size-3.5 shrink-0 text-brand-deep" />
              {/* ponytail: the order has no tracking-device unit price (devicePriceNgn on GET /auth/onboarding/applications/:id/order), so it shows "-". */}
              Your license plan is charged once and covers the platform licence, SIM and data connectivity. Tracking devices are a one-time purchase at - each, and installation is quoted separately below.
            </p>
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            {/* ponytail: the order prices the plan per device (devicesNgn = perDeviceNgn × devices) and has no
                device line. The decision is plan once + devices × device price + one installation fee, so the
                device line shows "-" until the order sends devicePriceNgn / devicesTotalNgn; Grand Total stays the server's. */}
            <Line
              label={`Tracking devices (${order.deviceCount} × -)`}
              value="-"
            />
            <Line
              label={`${planName} plan`}
              value={formatCurrency(order.perDeviceNgn)}
            />
            {/* One installation fee per quotation, as the server prices it. */}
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
            {/* No delivery fee is priced today (the admin Delivery Price is hidden), so this stays hidden. */}
            {(order.deliveryFeeNgn ?? 0) > 0 && (
              <Line
                label="Delivery / fulfilment fee"
                value={formatCurrency(order.deliveryFeeNgn ?? 0)}
              />
            )}
            {/* ponytail: the order doesn't send discountNgn / subtotalNgn / vatNgn yet, so each shows "-" until it does. */}
            <Line
              label="Discount"
              value={order.discountNgn === undefined ? "-" : `- ${formatCurrency(order.discountNgn)}`}
            />
            <Line
              label="Subtotal"
              value={order.subtotalNgn === undefined ? "-" : formatCurrency(order.subtotalNgn)}
            />
            <Line
              label="VAT (7.5%)"
              value={order.vatNgn === undefined ? "-" : formatCurrency(order.vatNgn)}
            />
            <div className="flex items-center justify-between border-t border-border pt-3">
              <dt className="font-semibold text-heading">Grand Total</dt>
              <dd className="text-lg font-bold text-heading">{formatCurrency(order.totalNgn)}</dd>
            </div>
          </dl>

          {paid
            ? (
                <button
                  type="button"
                  className={cn(
                    PRIMARY_BUTTON_CLASS,
                    "mt-5 w-full sm:w-auto",
                  )}
                  onClick={onContinue}
                >
                  Continue to Installation Scheduling
                </button>
              )
            : (
                <button
                  type="button"
                  className={cn(
                    PRIMARY_BUTTON_CLASS,
                    "mt-5 w-full sm:w-auto",
                  )}
                  disabled={startPayment.isPending || !payable || waitingForWebhook || editingAlternatives || (showStockReview && stockReview.isFetching)}
                  onClick={() => void pay()}
                >
                  {startPayment.isPending ? "Please wait…" : "Make Payment"}
                </button>
              )}
        </section>

        {waitingForWebhook && !pollTimedOut && (
          <Notice tone="info">
            <span className="flex items-center gap-2">
              <Spinner className="size-4 shrink-0 border-2" />
              Confirming your payment with the provider. This usually takes a few seconds.
            </span>
          </Notice>
        )}
        {pollTimedOut && (
          <Notice tone="info">
            <span className="flex flex-wrap items-center justify-between gap-3">
              <span>We're still confirming your payment. We'll email you once it's confirmed. Don't pay again.</span>
              <button
                type="button"
                className={SECONDARY_BUTTON_CLASS}
                disabled={verifyPayment.isPending}
                onClick={() => verify({ id: applicationId })}
              >
                Check again
              </button>
            </span>
          </Notice>
        )}
        {payment?.status === "failed" && !paid && <Notice>Your last payment attempt failed. You can try again.</Notice>}
        {payment?.status === "mismatch" && !paid && (
          <Notice>{`${payment.problem ?? "We received a payment that does not match the amount due."} Reference: ${payment.reference}.`}</Notice>
        )}
        {!payable && !paid && (
          <Notice tone="info">Payment opens once our team has allocated your devices and SIMs. We'll email you when you can pay.</Notice>
        )}
        {payError && <Notice>{payError}</Notice>}
      </div>
    </StepLayout>
  );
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
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium text-heading">{value}</dd>
    </div>
  );
}
