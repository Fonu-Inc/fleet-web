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
              label="Amount paid"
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
            deviceCount: breakdown?.deviceCount ?? payment.deviceCount,
            perDeviceNgn: breakdown?.perDeviceNgn ?? null,
            totalNgn: breakdown?.devicesNgn ?? null,
            productName: payment.productName || breakdown?.planName || null,
            // ponytail: a payment's breakdown carries no validity, so the days show "-".
            validityDays: null,
          }}
          />
        </>
      )}
    </BillingRecordDialog>
  );
}
