import type {
  BillingLine, TenantBillingContact, TenantInvoiceDetail, TenantPayment, TenantPaymentDetail, TenantQuotationDetail,
} from "@truckmoov/api/billing";
import type {
  BillingParty, ReceiptData, StatusTone,
} from "@/lib/receiptPdf";
import { getOrganizationSettingsQueryOptions } from "@truckmoov/api/auth";
import { getTenantBillingContactQueryOptions } from "@truckmoov/api/billing";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  formatDocumentDate, formatMoney, shortReference,
} from "@/lib/receiptPdf";
import {
  INVOICE_STATUS_LABEL, invoiceStatusKey, methodLabel, PAYMENT_STATUS_LABEL,
  planRowLabel, quotationPaymentStatus, SUBSCRIPTION_COVERS, taxRateLabel, toneForStatus,
} from "./billingHelpers";

const COVERS = `The subscription covers: ${SUBSCRIPTION_COVERS.join(", ")}. Tracking devices are billed separately.`;

const PLACEHOLDER_NAMES = new Set([
  "owner operator",
  "your organisation",
]);

function items(lines: BillingLine[]) {
  return lines.map(l => ({
    description: l.name,
    quantity: l.quantity,
    unitPrice: l.unitPriceNgn,
    total: l.lineTotalNgn,
  }));
}

function tone(status: string): StatusTone {
  const t = toneForStatus(status);
  return t === "info" ? "neutral" : t as StatusTone;
}

function summaryLine(planName: string | null | undefined, period: string) {
  const plan = planRowLabel(planName);
  return [
    plan && `${plan} plan`,
    period,
  ].filter(Boolean).join(" · ");
}

/** The cached organisation name, unless it is the owner-operator placeholder. */
function fallbackParty(): BillingParty {
  const name = queryClient.getQueryData(getOrganizationSettingsQueryOptions().queryKey)?.data?.branding?.organizationName?.trim();
  return { name: name && !PLACEHOLDER_NAMES.has(name.toLowerCase()) ? name : "Account holder" };
}

export function billedToFrom(contact: TenantBillingContact | null | undefined): BillingParty {
  const fallback = fallbackParty();
  if (!contact?.name && !contact?.email)
    return fallback;
  return {
    name: contact.name && !PLACEHOLDER_NAMES.has(contact.name.toLowerCase()) ? contact.name : (contact.email ?? fallback.name),
    attention: contact.attention,
    email: contact.email,
    phone: contact.phone,
    address: contact.address,
  };
}

export async function loadBilledTo(): Promise<BillingParty> {
  try {
    const res = await queryClient.fetchQuery(getTenantBillingContactQueryOptions());
    return billedToFrom(res.data);
  }
  catch {
    return fallbackParty();
  }
}

export function invoiceDocument(i: TenantInvoiceDetail, billedTo: BillingParty = fallbackParty()): ReceiptData {
  const status = invoiceStatusKey(i.status);
  return {
    kind: "invoice",
    filename: `${i.number}.pdf`,
    number: i.number,
    status: {
      label: INVOICE_STATUS_LABEL[status], tone: tone(status),
    },
    billedTo,
    details: [
      {
        label: "Invoice no.", value: i.number,
      },
      {
        label: "Issue date", value: formatDocumentDate(
          i.issueDate,
          false,
        ),
      },
      {
        label: "Due date", value: formatDocumentDate(
          i.dueDate,
          false,
        ),
      },
      ...(i.quotationNumber
        ? [
            {
              label: "Quotation", value: i.quotationNumber,
            },
          ]
        : []),
    ],
    summary: summaryLine(
      i.planName,
      i.billingPeriod,
    ),
    items: items(i.lines),
    subtotal: i.subtotalNgn,
    discount: i.discountNgn,
    tax: i.taxNgn,
    taxRate: taxRateLabel(i.taxRateBp),
    amount: i.totalNgn,
    totalLabel: status === "paid" ? "Total" : "Amount due",
    afterTotal: [
      {
        label: "Paid", amount: i.amountPaidNgn,
      },
      {
        label: "Outstanding", amount: i.outstandingNgn,
      },
    ],
    payments: i.payments.map(p => ({
      date: p.paidAt ? formatDocumentDate(p.paidAt) : "-",
      method: methodLabel(p.method),
      reference: shortReference(p.reference),
      amount: p.amountNgn,
    })),
    notes: [
      i.outstandingNgn > 0
        ? `Please pay ${formatMoney(
          i.outstandingNgn,
          "NGN",
        )} by ${formatDocumentDate(
          i.dueDate,
          false,
        )} from Billing > Invoices in your FleetPro account, by card or from your wallet.`
        : "Paid in full. Thank you.",
      COVERS,
    ],
    currency: "NGN",
  };
}

export function quotationDocument(q: TenantQuotationDetail, billedTo: BillingParty = fallbackParty()): ReceiptData {
  const status = quotationPaymentStatus(q.status);
  return {
    kind: "quotation",
    filename: `${q.number}.pdf`,
    number: q.number,
    status: {
      label: status, tone: status === "Paid" ? "positive" : "warning",
    },
    billedTo,
    details: [
      {
        label: "Quotation no.", value: q.number,
      },
      {
        label: "Date", value: formatDocumentDate(
          q.date,
          false,
        ),
      },
      {
        label: "Valid until", value: formatDocumentDate(
          q.validUntil,
          false,
        ),
      },
    ],
    summary: summaryLine(
      q.planName,
      q.purpose,
    ),
    items: items(q.lines),
    subtotal: q.subtotalNgn,
    discount: q.discountNgn,
    tax: q.taxNgn,
    taxRate: taxRateLabel(q.taxRateBp),
    amount: q.totalNgn,
    totalLabel: "Total",
    notes: [
      `This quotation is valid until ${formatDocumentDate(
        q.validUntil,
        false,
      )}.`,
    ],
    currency: "NGN",
  };
}

export function receiptDocument(p: TenantPayment | TenantPaymentDetail, billedTo: BillingParty = fallbackParty()): ReceiptData {
  const number = shortReference(p.reference);
  const candidate = "relatedInvoice" in p ? (p.relatedInvoice ?? p.relatedQuotation) : null;
  const related = candidate?.lines.length && candidate.totalNgn === p.amountNgn ? candidate : null;
  const lines = related
    ? items(related.lines)
    : [
        {
          description: p.paidFor, quantity: 1, unitPrice: p.amountNgn, total: p.amountNgn,
        },
      ];
  const subtotal = related ? related.subtotalNgn : p.amountNgn;
  return {
    kind: "receipt",
    filename: `Receipt-${number}.pdf`,
    number,
    status: {
      label: PAYMENT_STATUS_LABEL[p.status], tone: tone(p.status),
    },
    billedTo,
    details: [
      {
        label: "Paid on", value: formatDocumentDate(p.date),
      },
      {
        label: "Method", value: methodLabel(p.method),
      },
      {
        label: "Reference", value: number,
      },
      ...(p.invoiceNumber
        ? [
            {
              label: "Invoice", value: p.invoiceNumber,
            },
          ]
        : []),
    ],
    summary: summaryLine(
      p.planName,
      p.paidFor.replace(
        /^.*?—\s*/,
        "",
      ),
    ),
    items: lines,
    subtotal,
    discount: related?.discountNgn,
    tax: related?.taxNgn,
    taxRate: related ? taxRateLabel(related.taxRateBp) : undefined,
    amount: p.amountNgn,
    totalLabel: "Amount paid",
    notes: [
      `Received ${formatMoney(
        p.amountNgn,
        "NGN",
      )}${p.method ? ` by ${methodLabel(p.method).toLowerCase()}` : ""} on ${formatDocumentDate(p.date)} for ${planRowLabel(p.paidFor) ?? p.paidFor}.`,
    ],
    currency: "NGN",
  };
}
