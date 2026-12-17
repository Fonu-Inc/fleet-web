import type {
  InvoiceDetail,
  InvoicePaymentEntry,
} from "@truckmoov/api/billing";
import JsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  formatDateOnlyTime,
  formatIsoDateTime,
  invoiceIsPaid,
  METHOD_LABEL,
} from "@/components/platform/billing/billingFormat";

/** The latest successful payment recorded against an invoice, if any. */
export function successfulPaymentOf(invoice: InvoiceDetail): InvoicePaymentEntry | undefined {
  return invoice.payments
    .filter(p => p.status === "successful")
    .sort((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? ""))[0];
}

export function paymentMethodText(payment: InvoicePaymentEntry) {
  return payment.method ? METHOD_LABEL[payment.method] : "-";
}

const ngn = (amount: number) => `NGN ${Math.round(amount).toLocaleString("en-NG")}`;

// PDF colours (RGB), as the design app's invoice download draws them.
const BRAND: [number, number, number] = [
  255,
  204,
  0,
];
const INK: [number, number, number] = [
  20,
  20,
  20,
];
const MUTED: [number, number, number] = [
  120,
  120,
  120,
];

/** The design app's invoice PDF: header band, billed-to, status block, line table, total and a charge note. */
function invoicePdf(invoice: InvoiceDetail) {
  const doc = new JsPDF({
    unit: "mm", format: "a4",
  });
  const width = doc.internal.pageSize.getWidth();
  const margin = 15;
  const paid = invoiceIsPaid(invoice.status);
  const payment = successfulPaymentOf(invoice);
  const hasPlan = invoice.lines.some(l => l.kind === "plan");

  doc.setFillColor(...BRAND);
  doc.rect(
    0,
    0,
    width,
    28,
    "F",
  );
  doc.setTextColor(...INK);
  doc.setFont(
    "helvetica",
    "bold",
  );
  doc.setFontSize(18);
  doc.text(
    "Fleet Pro",
    margin,
    14,
  );
  doc.setFont(
    "helvetica",
    "normal",
  );
  doc.setFontSize(9);
  doc.text(
    "Powered by MTN Nigeria",
    margin,
    20,
  );
  doc.setFont(
    "helvetica",
    "bold",
  );
  doc.setFontSize(20);
  doc.text(
    "INVOICE",
    width - margin,
    16,
    { align: "right" },
  );
  doc.setFont(
    "helvetica",
    "normal",
  );
  doc.setFontSize(9);
  doc.text(
    invoice.number,
    width - margin,
    22,
    { align: "right" },
  );

  let y = 42;
  doc.setTextColor(...MUTED);
  doc.setFont(
    "helvetica",
    "bold",
  );
  doc.setFontSize(9);
  doc.text(
    "BILLED TO",
    margin,
    y,
  );
  doc.setTextColor(...INK);
  doc.setFontSize(11);
  doc.text(
    invoice.customerName,
    margin,
    y + 6,
  );

  const labelX = width - margin - 80;
  const facts: [string, string][] = [
    [
      "Status",
      paid ? "Paid" : "Unpaid",
    ],
    [
      "Issue date",
      formatDateOnlyTime(invoice.issueDate),
    ],
    [
      "Due date",
      formatDateOnlyTime(invoice.dueDate),
    ],
    [
      "Payment method",
      payment ? paymentMethodText(payment) : "Not paid yet",
    ],
  ];
  if (payment) {
    facts.push(
      [
        "Payment reference",
        payment.reference,
      ],
      [
        "Paid on",
        formatIsoDateTime(payment.paidAt),
      ],
    );
  }
  for (const [
    label,
    value,
  ] of facts) {
    doc.setTextColor(...MUTED);
    doc.setFont(
      "helvetica",
      "normal",
    );
    doc.setFontSize(8);
    doc.text(
      label,
      labelX,
      y,
    );
    doc.setTextColor(...INK);
    doc.setFont(
      "helvetica",
      "bold",
    );
    doc.setFontSize(9);
    doc.text(
      value,
      width - margin,
      y,
      { align: "right" },
    );
    y += 5;
  }

  // A plan line is one charge at its recorded total, whatever the device count.
  const body = invoice.lines.map(line => line.kind === "plan"
    ? [
        `${line.name} (subscription plan)`,
        "1",
        ngn(line.lineTotalNgn),
        ngn(line.lineTotalNgn),
      ]
    : [
        line.name,
        String(line.quantity),
        ngn(line.unitPriceNgn),
        ngn(line.lineTotalNgn),
      ]);
  if (invoice.discountNgn > 0) {
    body.push([
      "Discount",
      "",
      "",
      `- ${ngn(invoice.discountNgn)}`,
    ]);
  }
  if (invoice.taxNgn > 0) {
    body.push([
      `VAT${invoice.taxRateBp > 0 ? ` (${invoice.taxRateBp / 100}%)` : ""}`,
      "",
      "",
      ngn(invoice.taxNgn),
    ]);
  }
  autoTable(
    doc,
    {
      startY: y + 6,
      head: [
        [
          "Description",
          "Qty",
          "Unit Price",
          "Amount",
        ],
      ],
      body,
      theme: "grid",
      headStyles: {
        fillColor: INK, textColor: 255, fontStyle: "bold", fontSize: 9,
      },
      bodyStyles: {
        fontSize: 9, textColor: INK,
      },
      columnStyles: {
        1: {
          halign: "center", cellWidth: 18,
        },
        2: {
          halign: "right", cellWidth: 35,
        },
        3: {
          halign: "right", cellWidth: 35,
        },
      },
      margin: {
        left: margin, right: margin,
      },
    },
  );

  let after = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 40) + 10;
  doc.setTextColor(...MUTED);
  doc.setFont(
    "helvetica",
    "normal",
  );
  doc.setFontSize(9);
  doc.text(
    paid ? "TOTAL PAID" : "TOTAL DUE",
    width - margin - 70,
    after,
  );
  doc.setTextColor(...INK);
  doc.setFont(
    "helvetica",
    "bold",
  );
  doc.setFontSize(12);
  doc.text(
    ngn(invoice.totalNgn),
    width - margin,
    after,
    { align: "right" },
  );
  after += 10;
  doc.setTextColor(...MUTED);
  doc.setFont(
    "helvetica",
    "normal",
  );
  doc.setFontSize(8);
  let note = "Additional devices only. The existing subscription plan is not charged again.";
  if (invoice.isRenewal)
    note = "Subscription renewal: the subscription plan only. Tracking devices and installation are not charged again.";
  else if (hasPlan)
    note = "The subscription plan is charged once; tracking devices and installation are charged separately.";
  doc.text(
    note,
    margin,
    after,
  );

  const footer = doc.internal.pageSize.getHeight() - 20;
  doc.setDrawColor(
    230,
    230,
    230,
  );
  doc.line(
    margin,
    footer - 6,
    width - margin,
    footer - 6,
  );
  doc.text(
    "This invoice is electronically generated and is valid without signature.",
    margin,
    footer,
  );
  return doc;
}

export function downloadInvoicePdf(invoice: InvoiceDetail) {
  invoicePdf(invoice).save(`${invoice.number}.pdf`);
}
