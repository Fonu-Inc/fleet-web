import { useBillingInvoice } from "@truckmoov/api/billing";
import { Download } from "lucide-react";
import { toast } from "sonner";
import {
  formatDateOnlyTime,
  formatIsoDateTime,
} from "@/components/platform/billing/billingFormat";
import {
  BillingRecordDialog,
  RecordFact,
} from "@/components/platform/billing/BillingRecordDialog";
import { InvoiceStatusBadge } from "@/components/platform/billing/billingUi";
import { QuotationSummary } from "@/components/platform/billing/ChargeSummary";
import {
  downloadInvoicePdf,
  paymentMethodText,
  successfulPaymentOf,
} from "@/components/platform/billing/invoicePdf";
import { Button } from "@/components/shadcn/button";
import { DialogFooter } from "@/components/shadcn/dialog";
import { cn } from "@/lib/utils";

export function InvoiceDetailsDialog({
  id, onClose,
}: {
  id: string | null; onClose: () => void;
}) {
  const query = useBillingInvoice(id ?? "");
  const invoice = query.data?.data;
  const payment = invoice && successfulPaymentOf(invoice);
  return (
    <BillingRecordDialog
      open={id !== null}
      onClose={onClose}
      width="max-w-2xl"
      maxHeight="max-h-[85vh]"
      title={invoice?.number}
      badge={invoice && <InvoiceStatusBadge status={invoice.status} />}
      description={invoice?.customerName}
      query={query}
    >
      {invoice && (
        <>
          <QuotationSummary charge={{
            ...invoice,
            renewal: invoice.isRenewal,
          }}
          />
          <div className={cn(
            "grid gap-3",
            payment ? "sm:grid-cols-3" : "sm:grid-cols-2",
          )}
          >
            <RecordFact label="Issue date">{formatDateOnlyTime(invoice.issueDate)}</RecordFact>
            <RecordFact label="Due date">{formatDateOnlyTime(invoice.dueDate)}</RecordFact>
            {payment && (
              <RecordFact
                label="Payment method"
                note={`${payment.reference} · ${formatIsoDateTime(payment.paidAt)}`}
              >
                {paymentMethodText(payment)}
              </RecordFact>
            )}
          </div>
          <DialogFooter>
            <Button
              className="rounded-xl"
              onClick={() => {
                downloadInvoicePdf(invoice);
                toast.success(`Invoice ${invoice.number} downloaded`);
              }}
            >
              <Download className="mr-1.5 h-4 w-4" />
              Download Invoice
            </Button>
          </DialogFooter>
        </>
      )}
    </BillingRecordDialog>
  );
}
