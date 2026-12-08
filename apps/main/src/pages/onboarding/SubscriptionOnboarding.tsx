import type { BillingCycle } from "@truckmoov/app-core/apply/subscriptionPlan";
import { useQuery } from "@tanstack/react-query";
import {
  getOnboardingPlansQueryOptions,
  useCreatePaymentIntent,
} from "@truckmoov/api/auth";
import {
  FLEET_SUBSCRIPTION, subscriptionAmountLabel,
} from "@truckmoov/app-core/apply/subscriptionPlan";
import { CreditCard } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { SubscriptionPlanCard } from "@/shared/components/ui/SubscriptionPlanCard";
import { OnboardingLayout } from "./OnboardingLayout";

/**
 * Onboarding step 1, "Your subscription" (the design app's `PKs`): the one Fleet Management
 * Subscription, Monthly or Annual, then Continue to pay.
 */
export default function SubscriptionOnboarding() {
  const navigate = useNavigate();
  const plansQuery = useQuery(getOnboardingPlansQueryOptions());
  const [
    cycle,
    setCycle,
  ] = useState<BillingCycle>("monthly");
  const paymentMutation = useCreatePaymentIntent();

  // ponytail: the API still sells tier plans (starter / professional / enterprise). Until it
  // offers the one subscription, checkout uses its first plan with a listed price.
  const checkoutPlan = plansQuery.data?.data.plans.find(plan => !plan.customPricing) ?? null;
  const yearly = checkoutPlan?.yearlyMonthlyEquivalentNgn;
  const prices = checkoutPlan
    ? {
        monthly: checkoutPlan.monthlyPriceNgn,
        annual: yearly == null ? null : yearly * 12,
      }
    : undefined;
  const price = prices?.[cycle];

  const handleContinue = async () => {
    if (!checkoutPlan) {
      toast.error("The subscription isn't available right now. Try again shortly.");
      return;
    }
    try {
      const res = await paymentMutation.mutateAsync({
        data: {
          planCode: checkoutPlan.code,
          billingCycle: cycle === "annual" ? "yearly" : "monthly",
          gateway: "paystack",
        },
      });
      if (res.data.authorizationUrl) {
        window.location.assign(res.data.authorizationUrl);
        return;
      }
      if (res.data.paid) {
        // Checkout is settled server-side in demo mode; carry on with onboarding.
        toast.success("Subscription activated");
        navigate("/onboarding/kyc");
        return;
      }
      toast.error(res.data.message || "The payment couldn't be started. Try again.");
    }
    catch (error) {
      toast.error((error as Error).message || "The payment couldn't be completed. Try again.");
    }
  };

  return (
    <OnboardingLayout
      step={1}
      title="Your subscription"
      subtitle={FLEET_SUBSCRIPTION.description}
    >
      <SubscriptionPlanCard
        cycle={cycle}
        onCycleChange={setCycle}
        prices={prices}
      />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          Subscription amount:
          {" "}
          {price == null ? "—" : subscriptionAmountLabel(
            price,
            cycle,
          )}
        </p>
        <Button
          onClick={() => void handleContinue()}
          loading={paymentMutation.isPending}
          disabled={plansQuery.isPending}
        >
          <CreditCard className="mr-2 h-4 w-4" />
          Continue
        </Button>
      </div>
    </OnboardingLayout>
  );
}
