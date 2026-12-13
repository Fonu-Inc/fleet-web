import type { DataBundleLedgerEntry } from "@truckmoov/api/auth";

export type Transaction = {
  id: string;
  transaction_type: string;
  communication_type: string | null;
  quantity: number | null;
  unit_rate_ngn: number | null;
  amount_ngn: number;
  balance_before_ngn: number;
  balance_after_ngn: number;
  description: string | null;
  created_at: string;
};

export const TYPE_LABEL: Record<string, string> = {
  debit: "Debit", credit: "Credit", topup: "Top-up",
};

export const CHANNEL_BY_CATEGORY: Record<string, string> = {
  sms: "sms", whatsapp: "whatsapp", voice: "call",
};

// The table, chart and PDF show the latest 100 ledger lines (the endpoint's page cap); totals and CSV come from the server.
export const LEDGER_QUERY = { params: { limit: 100 } };

const PROVIDER_LABEL: Record<string, string> = {
  mtn_momo: "MTN MoMo", card: "Card", bank_transfer: "Bank transfer", wallet: "Wallet", demo: "Demo gateway",
};

function topUpReason(reason: string | null): string | null {
  return reason?.replace(
    /\bvia (\w+)$/,
    (match, code: string) => (PROVIDER_LABEL[code] ? `via ${PROVIDER_LABEL[code]}` : match),
  ) ?? null;
}

export function toTransaction(entry: DataBundleLedgerEntry): Transaction {
  const debit = entry.direction === "debit";
  const topUp = !debit && entry.category === "top_up";
  return {
    id: entry.id,
    transaction_type: debit ? "debit" : topUp ? "topup" : "credit",
    communication_type: CHANNEL_BY_CATEGORY[entry.category] ?? null,
    quantity: topUp ? null : entry.quantity || null,
    unit_rate_ngn: topUp ? null : entry.unitRate || null,
    amount_ngn: entry.amount,
    balance_before_ngn: debit ? entry.balanceAfter + entry.amount : entry.balanceAfter - entry.amount,
    balance_after_ngn: entry.balanceAfter,
    description: topUp ? topUpReason(entry.reason) : entry.reason,
    created_at: entry.createdAt,
  };
}
