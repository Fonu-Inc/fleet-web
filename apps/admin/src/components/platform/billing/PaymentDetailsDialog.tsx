import { useBillingPayment } from "@truckmoov/api/billing";
import {
  formatIsoDateTime, formatNgn, methodLabel, NONE,
} from "@/components/platform/billing/billingFormat";
import {
  BillingRecordDialog, RecordFact,
} from "@/components/platform/billing/BillingRecordDialog";
import { PaymentStatusBadge } from "@/components/platform/billing/billingUi";
import { PlanBreakdown } from "@/components/platform/billing/PlanBreakdown";

export function PaymentDetailsDialog({
  paymentId, onClose,
}: {
  paymentId: string | null; onClose: () => void;
}) {
  const query = useBillingPayment(paymentId ?? "");
  const payment = query.data?.data;
  const breakdown = payment?.breakdown;
  return (
    <BillingRecordDialog
      open={paymentId !== null}
      onClose={onClose}
      width="max-w-2xl"
      title={payment?.reference}
      badge={payment && <PaymentStatusBadge status={payment.status} />}
      description={payment?.customerName}
      query={query}
    >
      {payment && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <RecordFact
              small
              label="Amount"
            >
              {formatNgn(payment.amountNgn)}
            </RecordFact>
            <RecordFact
              small
              label="Payment date"
            >
              {formatIsoDateTime(payment.paidAt ?? payment.createdAt)}
            </RecordFact>
            <RecordFact
              small
              label="Method"
            >
              {methodLabel(payment.method)}
            </RecordFact>
            <RecordFact
              small
              label="Linked quotation"
            >
              {payment.quotationNumber ?? NONE}
            </RecordFact>
          </div>
          <PlanBreakdown charge={{
            planName: payment.productName || breakdown?.planName || null,
            cycle: breakdown?.billingCycle ?? null,
            planPriceNgn: breakdown?.devicesNgn ?? null,
            deviceCount: breakdown?.deviceCount ?? payment.deviceCount,
            installationNgn: breakdown?.installationNgn ? breakdown.installationNgn : null,
            totalNgn: breakdown?.totalNgn ?? payment.amountNgn,
            validityDays: breakdown?.validityDays ?? null,
            // ponytail: needs a renewal flag on the payment to show the renewal wording.
            renewal: false,
          }}
          />
        </>
      )}
    </BillingRecordDialog>
  );
}
