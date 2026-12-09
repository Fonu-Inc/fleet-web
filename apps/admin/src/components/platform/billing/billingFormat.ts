import type {
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
} from "@truckmoov/api/billing";
import { formatCurrency } from "@/lib/currency";

const TIME_ZONE = "Africa/Lagos";

export function formatNgn(amount: number) {
  return formatCurrency(
    amount,
    "NGN",
  );
}

/** Shown in place of a value no endpoint returns yet. */
export const NO_ENDPOINT = "-";

/** Shown when the record exists but the field is empty (e.g. no linked quotation). */
export const NONE = "-";

export type Tone = "success" | "warning" | "destructive" | "muted" | "info" | "primary";

export type StatusMeta = {
  label: string; tone: Tone;
};

export const INVOICE_STATUS: Record<InvoiceStatus, StatusMeta> = {
  draft: {
    label: "Draft", tone: "muted",
  },
  issued: {
    label: "Issued", tone: "info",
  },
  partially_paid: {
    label: "Partially Paid", tone: "warning",
  },
  paid: {
    label: "Paid", tone: "success",
  },
  overdue: {
    label: "Overdue", tone: "destructive",
  },
  cancelled: {
    label: "Cancelled", tone: "muted",
  },
};

export const PAYMENT_STATUS: Record<PaymentStatus, StatusMeta> = {
  pending: {
    label: "Pending", tone: "warning",
  },
  successful: {
    label: "Successful", tone: "success",
  },
  failed: {
    label: "Failed", tone: "destructive",
  },
  refunded: {
    label: "Refunded", tone: "muted",
  },
  requires_review: {
    label: "Requires Review", tone: "warning",
  },
};

export const INVOICE_STATUS_LABEL = Object.fromEntries(
  Object.entries(INVOICE_STATUS).map(([
    k,
    v,
  ]) => [
    k,
    v.label,
  ]),
) as Record<InvoiceStatus, string>;

export const PAYMENT_STATUS_LABEL = Object.fromEntries(
  Object.entries(PAYMENT_STATUS).map(([
    k,
    v,
  ]) => [
    k,
    v.label,
  ]),
) as Record<PaymentStatus, string>;

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  card: "Card",
  bank_transfer: "Bank Transfer",
  mtn_momo: "MTN MoMo",
  other: "Other",
};

export function methodLabel(method: PaymentMethod | null) {
  return method ? METHOD_LABEL[method] : NONE;
}

function formatDateValue(date: Date, withTime: boolean) {
  if (Number.isNaN(date.getTime()))
    return "-";
  return date.toLocaleString(
    "en-NG",
    {
      timeZone: TIME_ZONE,
      day: "2-digit",
      month: "short",
      year: "numeric",
      ...(withTime ? {
        hour: "2-digit", minute: "2-digit",
      } : {}),
    },
  );
}

export function formatIsoDate(iso: string | null | undefined) {
  return iso ? formatDateValue(
    new Date(iso),
    false,
  ) : "-";
}

export function formatIsoDateTime(iso: string | null | undefined) {
  return iso ? formatDateValue(
    new Date(iso),
    true,
  ) : "-";
}

export function formatDateOnly(date: string | null | undefined) {
  return date ? formatDateValue(
    new Date(`${date}T00:00:00+01:00`),
    false,
  ) : "-";
}
