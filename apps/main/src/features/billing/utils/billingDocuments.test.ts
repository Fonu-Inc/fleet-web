import type {
  TenantInvoiceDetail, TenantPaymentDetail,
} from "@truckmoov/api/billing";
import {
  formatDocumentDate, generateReceiptPDF, shortReference,
} from "@/lib/receiptPdf";
import {
  billedToFrom, invoiceDocument, receiptDocument,
} from "./billingDocuments";

const invoice: TenantInvoiceDetail = {
  id: "inv-1",
  number: "INV-2026-0012",
  kind: "first_purchase" as TenantInvoiceDetail["kind"],
  status: "paid",
  issueDate: "2026-12-18",
  dueDate: "2026-12-25",
  totalNgn: 53750,
  amountPaidNgn: 53750,
  outstandingNgn: 0,
  daysOverdue: 0,
  graceEndsOn: null,
  payable: false,
  periodEnd: "2027-12-17",
  planName: "M2M Standard License (Annual)",
  deviceCount: 1,
  billingPeriod: "18 Dec 2026 to 17 Dec 2027",
  quotationNumber: null,
  subtotalNgn: 50000,
  discountNgn: 0,
  taxNgn: 3750,
  taxRateBp: 750,
  lines: [
    {
      kind: "plan", name: "M2M Standard (Annual)", quantity: 1, unitPriceNgn: 50000, lineTotalNgn: 50000, validityDays: 365,
    } as TenantInvoiceDetail["lines"][number],
  ],
  payments: [
    {
      reference: "LIC-22f06d51-8f1e-4c4b-9a0e-3d2b1c0a9f88", method: "card", paidAt: "2026-12-18T09:03:08.000Z", amountNgn: 53750,
    },
  ],
};

const payment: TenantPaymentDetail = {
  id: "pay-1",
  reference: "LIC-22f06d51-8f1e-4c4b-9a0e-3d2b1c0a9f88",
  date: "2026-12-18T09:03:08.000Z",
  planName: "M2M Standard License (Annual)",
  deviceCount: 1,
  amountNgn: 53750,
  method: "card",
  status: "successful",
  invoiceNumber: "INV-2026-0012",
  quotationNumber: null,
  paidFor: "M2M Standard License (Annual) — 1 device (year one)",
  relatedInvoice: invoice,
  relatedQuotation: null,
};

const contact = {
  name: "Ada Obi", attention: null, email: "ada@example.com", phone: "+2348012345678", address: "12 Allen Avenue, Ikeja, Lagos",
};

describe(
  "billing documents",
  () => {
    it(
      "formats days without a time and instants in Lagos time",
      () => {
        expect(formatDocumentDate(
          "2026-12-18",
          false,
        )).toBe("18 Dec 2026");
        expect(formatDocumentDate("2026-12-18")).toBe("18 Dec 2026");
        expect(formatDocumentDate("2026-12-18T09:03:08.000Z")).toBe("18 Dec 2026, 10:03");
      },
    );

    it(
      "shortens UUID references",
      () => {
        expect(shortReference("LIC-22f06d51-8f1e-4c4b-9a0e-3d2b1c0a9f88")).toBe("LIC-22F06D51");
        expect(shortReference("LIC-2026-0001")).toBe("LIC-2026-0001");
      },
    );

    it(
      "bills the customer, not the owner-operator placeholder",
      () => {
        expect(billedToFrom({
          ...contact, name: "Owner Operator",
        }).name).toBe("ada@example.com");
        expect(billedToFrom(contact)).toMatchObject({
          name: "Ada Obi", phone: "+2348012345678",
        });
      },
    );

    it(
      "builds a receipt from the payment record",
      () => {
        const doc = receiptDocument(
          payment,
          billedToFrom(contact),
        );
        expect(doc.number).toBe("LIC-22F06D51");
        expect(doc.details).toContainEqual({
          label: "Method", value: "Card",
        });
        expect(doc.items).toHaveLength(1);
        expect(doc.tax).toBe(3750);
        expect(generateReceiptPDF(doc).getNumberOfPages()).toBe(1);
      },
    );

    it(
      "builds an invoice with calendar-day dates",
      () => {
        const doc = invoiceDocument(
          invoice,
          billedToFrom(contact),
        );
        expect(doc.details).toContainEqual({
          label: "Issue date", value: "18 Dec 2026",
        });
        expect(doc.payments?.[0].reference).toBe("LIC-22F06D51");
        expect(generateReceiptPDF(doc).getNumberOfPages()).toBe(1);
      },
    );
  },
);
