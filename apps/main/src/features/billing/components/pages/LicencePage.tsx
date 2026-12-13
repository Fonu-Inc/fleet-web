import { SubscriptionInvoicesCard } from "@/components/billing/SubscriptionInvoicesCard";
import { CurrentPlanCard } from "@/features/billing/components/ui/CurrentPlanCard";

/** The plan and its invoices, for Finance, who reach them from the wallet instead of Billing. */
export function LicencePage() {
  return (
    <div className="space-y-6">
      <CurrentPlanCard />
      <SubscriptionInvoicesCard />
    </div>
  );
}
