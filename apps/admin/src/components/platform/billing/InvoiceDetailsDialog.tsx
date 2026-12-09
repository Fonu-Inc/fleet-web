import { useBillingInvoice } from "@truckmoov/api/billing";
import {
  formatDateOnly, formatIsoDateTime, formatNgn, methodLabel, NONE,
} from "@/components/platform/billing/billingFormat";
import {
  BillingRecordDialog, RecordFact,
} from "@/components/platform/billing/BillingRecordDialog";
import { InvoiceStatusBadge } from "@/components/platform/billing/billingUi";
import { PlanBreakdown } from "@/components/platform/billing/PlanBreakdown";
import { chargeFromLines } from "@/components/platform/billing/subscriptionPlans";

export function InvoiceDetailsDialog({
  id, onClose,
}: {
  id: string | null; onClose: () => void;
}) {
  const query = useBillingInvoice(id ?? "");
  const invoice = query.data?.data;
  return (
    <BillingRecordDialog
      open={id !== null}
      onClose={onClose}
      width="max-w-2xl"
      title={invoice?.number}
      badge={invoice && <InvoiceStatusBadge status={invoice.status} />}
      description={invoice?.customerName}
      query={query}
    >
      {invoice && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <RecordFact label="Issue date">{formatDateOnly(invoice.issueDate)}</RecordFact>
            <RecordFact label="Due date">{formatDateOnly(invoice.dueDate)}</RecordFact>
            <RecordFact label="Linked quotation">{invoice.quotationNumber ?? NONE}</RecordFact>
            <RecordFact label="Delivery">
              {invoice.emailedAt ? `Emailed automatically ${formatIsoDateTime(invoice.emailedAt)}` : "Sends automatically on payment"}
            </RecordFact>
          </div>
          <PlanBreakdown charge={chargeFromLines(
            invoice.lines,
            invoice,
          )}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <RecordFact label="Invoice total">{formatNgn(invoice.totalNgn)}</RecordFact>
            <RecordFact label="Amount paid">{formatNgn(invoice.amountPaidNgn)}</RecordFact>
            <RecordFact label="Outstanding">{formatNgn(invoice.outstandingNgn)}</RecordFact>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Payment Method used</p>
            <div className="divide-y divide-border rounded-xl border border-border/60">
              {invoice.payments.map(payment => (
                <div
                  key={payment.reference}
                  className="flex items-center justify-between px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">{payment.reference}</p>
                    <p className="text-xs text-muted-foreground">{formatIsoDateTime(payment.paidAt)}</p>
                  </div>
                  <p className="font-medium">{methodLabel(payment.method)}</p>
                </div>
              ))}
              {invoice.payments.length === 0 && (
                <p className="px-4 py-3 text-sm text-muted-foreground">{NONE}</p>
              )}
            </div>
          </div>
        </>
      )}
    </BillingRecordDialog>
  );
}
