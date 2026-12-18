import type { Currency } from "@/lib/currency";
import { FALLBACK_SUPPORT_EMAIL } from "@truckmoov/api/auth/support-contacts";
import JsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { CURRENCIES } from "@/lib/currency";

type Rgb = [number, number, number];

const YELLOW: Rgb = [
  255,
  204,
  0,
];
const YELLOW_SOFT: Rgb = [
  255,
  247,
  214,
];
const INK: Rgb = [
  17,
  17,
  17,
];
const MUTED: Rgb = [
  110,
  110,
  110,
];
const LINE: Rgb = [
  228,
  228,
  228,
];
const ROW_ALT: Rgb = [
  250,
  250,
  250,
];

export const FLEETPRO_CONTACT = {
  name: "FleetPro",
  tagline: "Fleet management, powered by MTN Nigeria",
  address: "Lagos, Nigeria",
} as const;

export const DOCUMENT_TIME_ZONE = "Africa/Lagos";

export type StatusTone = "positive" | "warning" | "danger" | "neutral";

const TONES: Record<StatusTone, {
  fill: Rgb; text: Rgb;
}> = {
  positive: {
    fill: [
      220,
      252,
      231,
    ], text: [
      21,
      128,
      61,
    ],
  },
  warning: {
    fill: [
      254,
      243,
      199,
    ], text: [
      180,
      83,
      9,
    ],
  },
  danger: {
    fill: [
      254,
      226,
      226,
    ], text: [
      185,
      28,
      28,
    ],
  },
  neutral: {
    fill: [
      241,
      241,
      241,
    ], text: [
      82,
      82,
      82,
    ],
  },
};

export type BillingParty = {
  name: string;
  attention?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
};

export type ReceiptItem = {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
};

export type ReceiptPayment = {
  date: string;
  method: string;
  reference: string;
  amount: number;
};

export type ReceiptData = {
  kind: "invoice" | "receipt" | "quotation";
  /** Short and human, e.g. INV-2026-0012 or RCT-2026-0012. */
  number: string;
  status: {
    label: string; tone: StatusTone;
  } | null;
  billedTo: BillingParty;
  /** Label/value rows beside the parties: dates, method, reference. */
  details: {
    label: string; value: string;
  }[];
  /** One line above the items, e.g. "M2M Standard plan · 18 Dec 2026 to 17 Dec 2027". */
  summary?: string;
  items: ReceiptItem[];
  subtotal: number;
  discount?: number;
  tax?: number;
  /** VAT rate as shown, e.g. "7.5". */
  taxRate?: string;
  amount: number;
  totalLabel: string;
  /** Rows under the total, e.g. paid and outstanding. */
  afterTotal?: {
    label: string; amount: number;
  }[];
  payments?: ReceiptPayment[];
  /** Short paragraphs under the totals, e.g. how to pay. */
  notes?: string[];
  currency: Currency;
  /** Platform support contact from admin Support Preferences. */
  support?: {
    email: string; phone?: string | null;
  };
  filename?: string;
  generatedAt?: Date;
};

const TITLES: Record<ReceiptData["kind"], string> = {
  invoice: "INVOICE",
  receipt: "RECEIPT",
  quotation: "QUOTATION",
};

// The built-in fonts have no naira glyph, so amounts carry the currency code.
export function formatMoney(amount: number, currency: Currency) {
  return `${CURRENCIES[currency].code} ${amount.toLocaleString(
    "en-NG",
    {
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    },
  )}`;
}

const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** "18 Dec 2026" for a calendar day, "18 Dec 2026, 10:03" for an instant, read in Lagos time. */
export function formatDocumentDate(value: string | Date, withTime = true) {
  const dayOnly = typeof value === "string" && DAY_ONLY.test(value);
  const date = dayOnly ? new Date(`${value}T12:00:00Z`) : new Date(value);
  if (Number.isNaN(date.getTime()))
    return "-";
  return new Intl.DateTimeFormat(
    "en-GB",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
      ...(withTime && !dayOnly
        ? {
            hour: "2-digit", minute: "2-digit", hourCycle: "h23" as const,
          }
        : {}),
      timeZone: dayOnly ? "UTC" : DOCUMENT_TIME_ZONE,
    },
  ).format(date);
}

/** "LIC-22f06d51-…" → "LIC-22F06D51": each UUID inside a reference cut to its first block. */
export function shortReference(reference: string) {
  return reference.replace(
    /([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
    (_, head: string) => head.toUpperCase(),
  );
}

export function generateReceiptPDF(data: ReceiptData): JsPDF {
  const doc = new JsPDF({
    unit: "mm", format: "a4",
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const right = pageWidth - margin;
  const contentWidth = pageWidth - margin * 2;
  const footerTop = pageHeight - 24;
  const supportEmail = data.support?.email || FALLBACK_SUPPORT_EMAIL;
  const supportPhone = data.support?.phone || null;

  const font = (size: number, style: "normal" | "bold" = "normal", color: Rgb = INK) => {
    doc.setFont(
      "helvetica",
      style,
    );
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const money = (n: number) => formatMoney(
    n,
    data.currency,
  );

  doc.setFillColor(...YELLOW);
  doc.rect(
    0,
    0,
    pageWidth,
    36,
    "F",
  );
  doc.setFillColor(...INK);
  doc.roundedRect(
    margin,
    11,
    11,
    11,
    2,
    2,
    "F",
  );
  font(
    13,
    "bold",
    YELLOW,
  );
  doc.text(
    "F",
    margin + 5.5,
    18.8,
    { align: "center" },
  );
  font(
    20,
    "bold",
  );
  doc.text(
    FLEETPRO_CONTACT.name,
    margin + 15,
    18.5,
  );
  font(
    8.5,
    "normal",
  );
  doc.text(
    FLEETPRO_CONTACT.tagline,
    margin + 15,
    24,
  );

  font(
    22,
    "bold",
  );
  doc.text(
    TITLES[data.kind],
    right,
    18.5,
    { align: "right" },
  );
  font(
    10,
    "normal",
  );
  doc.text(
    data.number,
    right,
    25,
    { align: "right" },
  );

  const colWidth = (contentWidth - 12) / 3;
  const cols = [
    margin,
    margin + colWidth + 6,
    margin + (colWidth + 6) * 2,
  ];
  const top = 50;

  const block = (x: number, label: string, lines: {
    text: string; bold?: boolean; muted?: boolean;
  }[]) => {
    font(
      7.5,
      "bold",
      MUTED,
    );
    doc.text(
      label,
      x,
      top,
    );
    let y = top + 6;
    for (const line of lines) {
      font(
        line.bold ? 10.5 : 9,
        line.bold ? "bold" : "normal",
        line.muted ? MUTED : INK,
      );
      const wrapped = doc.splitTextToSize(
        line.text,
        colWidth,
      ) as string[];
      doc.text(
        wrapped,
        x,
        y,
      );
      y += wrapped.length * (line.bold ? 5 : 4.4);
    }
    return y;
  };

  const fromEnd = block(
    cols[0],
    "FROM",
    [
      {
        text: FLEETPRO_CONTACT.name, bold: true,
      },
      { text: FLEETPRO_CONTACT.address },
      { text: supportEmail },
      ...(supportPhone ? [{ text: supportPhone }] : []),
    ],
  );

  const party = data.billedTo;
  const billedEnd = block(
    cols[1],
    data.kind === "receipt" ? "RECEIVED FROM" : "BILLED TO",
    [
      {
        text: party.name, bold: true,
      },
      ...(party.attention
        ? [
            {
              text: `Attn: ${party.attention}`, muted: true,
            },
          ]
        : []),
      ...[
        party.email,
        party.phone,
        party.address,
      ].filter((v): v is string => !!v).map(text => ({ text })),
    ],
  );

  font(
    7.5,
    "bold",
    MUTED,
  );
  doc.text(
    "DETAILS",
    cols[2],
    top,
  );
  let detailY = top + 6;
  for (const row of data.details) {
    font(
      8,
      "normal",
      MUTED,
    );
    doc.text(
      row.label,
      cols[2],
      detailY,
    );
    font(
      8.5,
      "bold",
    );
    const value = doc.splitTextToSize(
      row.value,
      colWidth - 24,
    ) as string[];
    doc.text(
      value,
      cols[2] + colWidth,
      detailY,
      { align: "right" },
    );
    detailY += Math.max(
      1,
      value.length,
    ) * 4.6;
  }
  if (data.status) {
    const tone = TONES[data.status.tone];
    font(
      8,
      "bold",
      tone.text,
    );
    const label = data.status.label.toUpperCase();
    const w = doc.getTextWidth(label) + 8;
    doc.setFillColor(...tone.fill);
    doc.roundedRect(
      cols[2] + colWidth - w,
      detailY - 1,
      w,
      6.5,
      3.2,
      3.2,
      "F",
    );
    doc.text(
      label,
      cols[2] + colWidth - w / 2,
      detailY + 3.3,
      { align: "center" },
    );
    font(
      8,
      "normal",
      MUTED,
    );
    doc.text(
      "Status",
      cols[2],
      detailY + 3.3,
    );
    detailY += 8;
  }

  let y = Math.max(
    fromEnd,
    billedEnd,
    detailY,
  ) + 6;

  doc.setFillColor(...YELLOW_SOFT);
  doc.roundedRect(
    margin,
    y,
    contentWidth,
    20,
    3,
    3,
    "F",
  );
  doc.setFillColor(...YELLOW);
  doc.rect(
    margin,
    y,
    1.6,
    20,
    "F",
  );
  font(
    8,
    "bold",
    MUTED,
  );
  doc.text(
    data.totalLabel.toUpperCase(),
    margin + 7,
    y + 7.5,
  );
  font(
    17,
    "bold",
  );
  doc.text(
    money(data.amount),
    margin + 7,
    y + 15.5,
  );
  if (data.summary) {
    font(
      9,
      "normal",
    );
    const summary = doc.splitTextToSize(
      data.summary,
      contentWidth * 0.55,
    ) as string[];
    doc.text(
      summary,
      right - 6,
      y + 11.5 - (summary.length - 1) * 2,
      { align: "right" },
    );
  }
  y += 28;

  autoTable(
    doc,
    {
      startY: y,
      head: [
        [
          "Description",
          "Qty",
          "Unit price",
          "Amount",
        ],
      ],
      body: data.items.map(item => [
        item.description,
        String(item.quantity),
        money(item.unitPrice),
        money(item.total),
      ]),
      theme: "plain",
      styles: {
        font: "helvetica", fontSize: 9, textColor: INK, cellPadding: {
          top: 3.2, bottom: 3.2, left: 3, right: 3,
        },
      },
      headStyles: {
        fillColor: INK, textColor: 255, fontStyle: "bold", fontSize: 8.5,
      },
      alternateRowStyles: { fillColor: ROW_ALT },
      columnStyles: {
        1: {
          halign: "center", cellWidth: 16,
        },
        2: {
          halign: "right", cellWidth: 36,
        },
        3: {
          halign: "right", cellWidth: 36,
        },
      },
      didParseCell: (hook) => {
        if (hook.section === "head" && hook.column.index > 0)
          hook.cell.styles.halign = hook.column.index === 1 ? "center" : "right";
      },
      margin: {
        left: margin, right: margin, bottom: pageHeight - footerTop + 6,
      },
    },
  );

  // @ts-expect-error lastAutoTable is added by jspdf-autotable
  y = (doc.lastAutoTable?.finalY ?? y + 20) + 6;

  const totals: {
    label: string; value: string; strong?: boolean;
  }[] = [
    {
      label: "Subtotal", value: money(data.subtotal),
    },
    ...(data.discount
      ? [
          {
            label: "Discount", value: `-${money(data.discount)}`,
          },
        ]
      : []),
    ...(data.tax
      ? [
          {
            label: `VAT (${data.taxRate ?? "7.5"}%)`, value: money(data.tax),
          },
        ]
      : []),
    {
      label: data.totalLabel, value: money(data.amount), strong: true,
    },
    ...(data.afterTotal ?? []).map(r => ({
      label: r.label, value: money(r.amount),
    })),
  ];
  const totalsHeight = totals.length * 6.5 + 6;
  const paymentsHeight = data.payments?.length ? 18 + data.payments.length * 7 : 0;
  if (y + totalsHeight + paymentsHeight > footerTop - 8) {
    doc.addPage();
    y = margin + 4;
  }

  const totalsX = right - 80;
  let ty = y + 2;
  for (const row of totals) {
    if (row.strong) {
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.3);
      doc.line(
        totalsX,
        ty - 3.2,
        right,
        ty - 3.2,
      );
      ty += 1.5;
      font(
        10,
        "bold",
      );
    }
    else {
      font(
        9,
        "normal",
        MUTED,
      );
    }
    doc.text(
      row.label,
      totalsX,
      ty,
    );
    font(
      row.strong ? 11 : 9,
      row.strong ? "bold" : "normal",
    );
    doc.text(
      row.value,
      right,
      ty,
      { align: "right" },
    );
    ty += row.strong ? 8 : 6.5;
  }
  y = ty + 4;

  if (data.payments?.length) {
    font(
      7.5,
      "bold",
      MUTED,
    );
    doc.text(
      "PAYMENTS RECEIVED",
      margin,
      y,
    );
    autoTable(
      doc,
      {
        startY: y + 2.5,
        head: [
          [
            "Date",
            "Method",
            "Reference",
            "Amount",
          ],
        ],
        body: data.payments.map(p => [
          p.date,
          p.method,
          p.reference,
          money(p.amount),
        ]),
        theme: "plain",
        styles: {
          fontSize: 8.5, textColor: INK, cellPadding: 2.4,
        },
        headStyles: {
          textColor: MUTED, fontStyle: "bold", fontSize: 8, lineColor: LINE, lineWidth: { bottom: 0.3 },
        },
        columnStyles: { 3: { halign: "right" } },
        didParseCell: (hook) => {
          if (hook.section === "head" && hook.column.index === 3)
            hook.cell.styles.halign = "right";
        },
        margin: {
          left: margin, right: margin, bottom: pageHeight - footerTop + 6,
        },
      },
    );
    // @ts-expect-error lastAutoTable is added by jspdf-autotable
    y = (doc.lastAutoTable?.finalY ?? y) + 8;
  }

  if (data.notes?.length) {
    font(
      9,
      "normal",
    );
    const lines = data.notes.flatMap(n => doc.splitTextToSize(
      n,
      contentWidth - 12,
    ) as string[]);
    const height = lines.length * 4.6 + 14;
    if (y + height > footerTop - 6) {
      doc.addPage();
      y = margin + 4;
    }
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.roundedRect(
      margin,
      y,
      contentWidth,
      height,
      3,
      3,
      "S",
    );
    font(
      7.5,
      "bold",
      MUTED,
    );
    doc.text(
      "NOTES",
      margin + 6,
      y + 7,
    );
    font(
      9,
      "normal",
    );
    doc.text(
      lines,
      margin + 6,
      y + 12.5,
    );
  }

  const generated = `${formatDocumentDate(data.generatedAt ?? new Date())} WAT`;
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFillColor(...INK);
    doc.rect(
      0,
      footerTop,
      pageWidth,
      pageHeight - footerTop,
      "F",
    );
    doc.setFillColor(...YELLOW);
    doc.rect(
      0,
      footerTop,
      pageWidth,
      1.2,
      "F",
    );
    font(
      9,
      "bold",
      [
        255,
        255,
        255,
      ],
    );
    doc.text(
      "Need help?",
      margin,
      footerTop + 8.5,
    );
    font(
      8,
      "normal",
      [
        200,
        200,
        200,
      ],
    );
    doc.text(
      supportPhone
        ? `Email ${supportEmail} or call ${supportPhone} and quote ${data.number}.`
        : `Email ${supportEmail} and quote ${data.number}.`,
      margin,
      footerTop + 13.5,
    );
    doc.text(
      `This ${data.kind} is electronically generated and is valid without a signature.`,
      margin,
      footerTop + 18,
    );
    doc.text(
      `Generated ${generated}`,
      right,
      footerTop + 8.5,
      { align: "right" },
    );
    doc.text(
      `Page ${page} of ${pages}`,
      right,
      footerTop + 13.5,
      { align: "right" },
    );
  }

  return doc;
}

export function downloadReceiptPDF(data: ReceiptData): void {
  generateReceiptPDF(data).save(data.filename ?? `${data.number}.pdf`);
}
