import { useBillingQuotation } from "@truckmoov/api/billing";
import { formatIsoDateTime } from "@/components/platform/billing/billingFormat";
import { BillingRecordDialog } from "@/components/platform/billing/BillingRecordDialog";
import { PaymentCompleteBadge } from "@/components/platform/billing/billingUi";
import { PlanBreakdown } from "@/components/platform/billing/PlanBreakdown";
import { chargeFromLines } from "@/components/platform/billing/subscriptionPlans";

export function QuotationDetailsDialog({
  id, onClose,
}: {
  id: string | null; onClose: () => void;
}) {
  const query = useBillingQuotation(id ?? "");
  const quotation = query.data?.data;
  return (
    <BillingRecordDialog
      open={id !== null}
      onClose={onClose}
      width="max-w-3xl"
      title={quotation?.number}
      badge={quotation && <PaymentCompleteBadge complete={quotation.paymentComplete} />}
      description={quotation && `${quotation.customerName} · ${formatIsoDateTime(quotation.createdAt)}`}
      query={query}
    >
      {quotation && (
        <PlanBreakdown charge={chargeFromLines(
          quotation.lines,
          quotation,
        )}
        />
      )}
    </BillingRecordDialog>
  );
}
