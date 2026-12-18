import type {
  BillingLine, TenantInvoiceStatus, TenantPaymentMethod, TenantPaymentStatus, TenantQuotationStatus,
} from "@truckmoov/api/billing";
import type { ReceiptData } from "@/lib/receiptPdf";
import { loadSupportContacts } from "@truckmoov/api/auth/support-contacts";
import { cycleOfValidity } from "@truckmoov/app-core/apply/subscriptionPlan";
import { formatWithPattern } from "@truckmoov/app-core/utils/time-utils";
import { formatCurrency } from "@/lib/currency";

export const TONE: Record<string, string> = {
  positive: "bg-emerald-500/12 text-emerald-600 border-emerald-500/25",
  warning: "bg-amber-500/12 text-amber-600 border-amber-500/25",
  danger: "bg-destructive/12 text-destructive border-destructive/25",
  neutral: "bg-muted text-muted-foreground border-border",
  info: "bg-primary/12 text-primary border-primary/25",
};

/** What one subscription covers (decision record §1): never the tracking device. */
export const SUBSCRIPTION_COVERS = [
  "Platform licence",
  "Data and SIM connectivity",
] as const;

export type InvoiceStatusKey = "paid" | "pending" | "overdue";

export const INVOICE_STATUS_LABEL: Record<InvoiceStatusKey, string> = {
  paid: "Paid",
  pending: "Pending",
  overdue: "Overdue",
};

export const PAYMENT_STATUS_LABEL: Record<TenantPaymentStatus, string> = {
  successful: "Successful",
  pending: "Pending",
  failed: "Failed",
  refunded: "Refunded",
};

const METHOD_LABEL: Record<TenantPaymentMethod, string> = {
  card: "Card",
  bank_transfer: "Bank Transfer",
  mtn_momo: "MTN MoMo",
  wallet: "Wallet",
  other: "Other",
};

export function methodLabel(method: TenantPaymentMethod | null) {
  return method ? METHOD_LABEL[method] : "-";
}

/** A quotation's payment status is Paid or Unpaid only (decision record §3, §5). */
export type QuotationPaymentStatus = "Paid" | "Unpaid";

export function quotationPaymentStatus(status: TenantQuotationStatus): QuotationPaymentStatus {
  return status === "paid" ? "Paid" : "Unpaid";
}

/** Full payment only: an invoice with part of it paid still reads as Pending. */
export function invoiceStatusKey(status: TenantInvoiceStatus): InvoiceStatusKey {
  return status === "issued" || status === "partially_paid" ? "pending" : status;
}

export function toneForStatus(status: string): keyof typeof TONE {
  switch (status) {
    case "paid":
    case "successful":
      return "positive";
    case "pending":
      return "warning";
    case "overdue":
    case "failed":
      return "danger";
    case "refunded":
      return "info";
    default:
      return "neutral";
  }
}

export function ngn(amount: number) {
  return formatCurrency(
    amount,
    "NGN",
  );
}

const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Table dates: the design shows the time with the date. A calendar day (issue, due) has no time to show. */
export function formatDate(iso: string) {
  return DAY_ONLY.test(iso)
    ? formatWithPattern(
        `${iso}T00:00:00`,
        "d MMM yyyy",
      )
    : formatWithPattern(
        iso,
        "d MMM yyyy, HH:mm",
      );
}

/** Detail-window dates, with the time unless it is a calendar day. */
export function formatLongDate(iso: string) {
  return DAY_ONLY.test(iso)
    ? formatWithPattern(
        `${iso}T00:00:00`,
        "d MMMM yyyy",
      )
    : formatWithPattern(
        iso,
        "d MMMM yyyy, HH:mm",
      );
}

/** Plan card period dates, as the design shows them: "16 November 2026 at 00:00". */
export function formatPeriodDate(iso: string) {
  return formatWithPattern(
    iso,
    "d MMMM yyyy 'at' HH:mm",
  );
}

/** Day-only long date, for subscription period boundaries. */
export function formatDay(iso: string) {
  return formatWithPattern(
    iso,
    "d MMMM yyyy",
  );
}

/** "M2M Standard License (Annual)" → "M2M Standard". */
export function planBaseName(name: string) {
  return name
    .replace(
      /\s*\((Monthly|Annual|Annually)\)/gi,
      "",
    )
    .replace(
      /\s+licen[cs]e$/i,
      "",
    )
    .trim();
}

export function cycleLabel(validityDays: number | null | undefined) {
  return cycleOfValidity(validityDays) === "annual" ? "Annual" : "Monthly";
}

/** The plan line as the design names it: "M2M Standard (Annual)". */
export function planLineLabel(line: BillingLine) {
  return line.validityDays == null
    ? planBaseName(line.name)
    : `${planBaseName(line.name)} (${cycleLabel(line.validityDays)})`;
}

/** A list row's plan name: the API's name without the legacy "License" suffix. */
export function planRowLabel(name: string | null | undefined) {
  return name ? name.replace(
    /\s+licen[cs]e(?=\s*\(|$)/i,
    "",
  ).trim() : null;
}

export function planLineOf(lines: BillingLine[]) {
  return lines.find(l => l.kind === "plan");
}

export function taxRateLabel(taxRateBp: number) {
  return (taxRateBp / 100).toFixed(1);
}

export async function downloadDocument(data: ReceiptData) {
  const [
    { downloadReceiptPDF },
    support,
  ] = await Promise.all([
    import("@/lib/receiptPdf"),
    loadSupportContacts(),
  ]);
  downloadReceiptPDF({
    ...data, support,
  });
}
