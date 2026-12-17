import { useBillingPayment } from "@truckmoov/api/billing";
import {
  formatIsoDateTime,
  formatNgn,
  methodLabel,
  NONE,
} from "@/components/platform/billing/billingFormat";
import {
  BillingRecordDialog,
  RecordFact,
} from "@/components/platform/billing/BillingRecordDialog";
import { PaymentStatusBadge } from "@/components/platform/billing/billingUi";
import { PaymentChargeSummary } from "@/components/platform/billing/ChargeSummary";

export function PaymentDetailsDialog({
  paymentId, onClose,
}: {
  paymentId: string | null; onClose: () => void;
}) {
  const query = useBillingPayment(paymentId ?? "");
  const payment = query.data?.data;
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
              {formatIsoDateTime(payment.paidAt)}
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
          {payment.breakdown && (
            <PaymentChargeSummary
              breakdown={payment.breakdown}
              totalNgn={payment.amountNgn}
            />
          )}
        </>
      )}
    </BillingRecordDialog>
  );
}
