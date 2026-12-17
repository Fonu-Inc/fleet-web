import type { QuotationDetail } from "@truckmoov/api/billing";
import { useQuery } from "@tanstack/react-query";
import {
  getBillingInvoicesQueryOptions,
  useBillingQuotation,
} from "@truckmoov/api/billing";
import {
  formatIsoDateTime,
  NONE,
} from "@/components/platform/billing/billingFormat";
import {
  BillingRecordDialog,
  QuotationFact,
} from "@/components/platform/billing/BillingRecordDialog";
import { PaymentCompleteBadge } from "@/components/platform/billing/billingUi";
import { QuotationSummary } from "@/components/platform/billing/ChargeSummary";

/** The latest successful payment against the quotation. */
function paymentReferenceOf(quotation: QuotationDetail) {
  const paid = quotation.payments
    .filter(p => p.status === "successful")
    .sort((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? ""));
  return paid[0]?.reference ?? NONE;
}

export function QuotationDetailsDialog({
  id, onClose,
}: {
  id: string | null; onClose: () => void;
}) {
  const query = useBillingQuotation(id ?? "");
  const quotation = query.data?.data;
  const paid = !!quotation?.paymentComplete;
  // ponytail: QuotationDetail has no invoice number; the invoice is found by searching invoices for the quotation number.
  const invoices = useQuery({
    ...getBillingInvoicesQueryOptions({
      params: {
        q: quotation?.number, page: 1, limit: 20,
      },
    }),
    enabled: paid,
  });
  const invoiceNumber = invoices.data?.data.items.find(i => i.quotationId === quotation?.id)?.number ?? NONE;

  return (
    <BillingRecordDialog
      open={id !== null}
      onClose={onClose}
      width="max-w-3xl"
      title={quotation && `Quotation ${quotation.number}`}
      query={query}
    >
      {quotation && (
        <div className="space-y-6">
          <QuotationSummary charge={{
            ...quotation,
            renewal: false,
          }}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <QuotationFact label="Date issued">{formatIsoDateTime(quotation.createdAt)}</QuotationFact>
            <QuotationFact label="Due date">{quotation.validUntil ? formatIsoDateTime(quotation.validUntil) : "Not set"}</QuotationFact>
            <QuotationFact label="Status"><PaymentCompleteBadge complete={paid} /></QuotationFact>
            <QuotationFact label="Related payment">{paid ? paymentReferenceOf(quotation) : NONE}</QuotationFact>
            <QuotationFact label="Related invoice">{paid ? invoiceNumber : NONE}</QuotationFact>
          </div>
        </div>
      )}
    </BillingRecordDialog>
  );
}
