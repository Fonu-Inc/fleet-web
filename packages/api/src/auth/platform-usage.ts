import { keepPreviousData, queryOptions, useMutation } from "@tanstack/react-query";
import { axiosInstance } from "../lib/axios-instance";
import { queryClient } from "../lib/query-client";
import type { ServerResponse } from "../lib/types";

/*
 * Platform costs (`/auth/system/platform-usage/...`): the append-only cost log, its totals, the monthly
 * provider invoices and the reconciliations that turn them into an effective unit cost.
 * GET needs admin.platform_costs.read; everything else admin.platform_costs.manage.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export const PLATFORM_COST_KINDS = ["sms", "kyc", "whatsapp", "email", "storage", "servers", "ingest_ip"] as const;
export type PlatformCostKind = (typeof PLATFORM_COST_KINDS)[number];

export const PLATFORM_USAGE_PAID_FROM = ["subscription", "m2m_licence", "tenant_wallet", "fonu"] as const;
export type PlatformUsagePaidFrom = (typeof PLATFORM_USAGE_PAID_FROM)[number];

export type PlatformUsageActorType = "user" | "system" | "job";

export const PLATFORM_USAGE_GROUP_BY = [
  "kind",
  "provider",
  "tenantId",
  "licencePeriodId",
  "actorType",
  "actorId",
  "reasonCode",
  "paidFrom",
  "outcome",
  "unitName",
] as const;
export type PlatformUsageGroupBy = (typeof PLATFORM_USAGE_GROUP_BY)[number];

export type PlatformUsageInterval = "day" | "week" | "month" | "none";

/** `from` / `to` are inclusive Africa/Lagos days (YYYY-MM-DD). */
export type PlatformUsageFilters = {
  from?: string;
  to?: string;
  tenantId?: string;
  licencePeriodId?: string;
  kind?: string;
  provider?: string;
  actorId?: string;
  reasonCode?: string;
  linkedType?: string;
  linkedId?: string;
  outcome?: string;
};

export type PlatformUsageEventsQuery = PlatformUsageFilters & { page?: number; limit?: number };

export type PlatformUsageTotalsQuery = PlatformUsageFilters & {
  groupBy?: PlatformUsageGroupBy[];
  interval?: PlatformUsageInterval;
  /** True leaves correction rows out and shows what was first logged; default is net of reversals. */
  gross?: boolean;
};

export type PlatformUsageEvent = {
  id: string;
  occurredAt: string;
  recordedAt: string;
  kind: string;
  provider: string;
  tenantId: string | null;
  tenantName: string | null;
  licencePeriodId: string | null;
  actorType: PlatformUsageActorType;
  actorId: string | null;
  actorName: string | null;
  reasonCode: string;
  linkedType: string | null;
  linkedId: string | null;
  units: number;
  unitName: string;
  paidFrom: PlatformUsagePaidFrom;
  walletLedgerEntryId: string | null;
  providerReference: string | null;
  outcome: string | null;
  isRetry: boolean;
  sourceId: string;
  reversesEventId: string | null;
  billedAmountKobo: number | null;
  details: Record<string, unknown> | null;
  /** Null until reconciled, and always null on invoice and reconciliation rows. */
  costKobo: number | null;
};

export type PlatformUsageWalletLedgerEntry = {
  id: string;
  direction: string;
  category: string;
  amountKobo: number;
  reason: string | null;
  createdAt: string;
};

export type PlatformUsageEventDetail = {
  event: PlatformUsageEvent;
  reversals: PlatformUsageEvent[];
  walletLedgerEntry: PlatformUsageWalletLedgerEntry | null;
};

export type PlatformUsageEventsPage = {
  items: PlatformUsageEvent[];
  total: number;
  page: number;
  limit: number;
};

export type PlatformUsageTotalsRow = {
  period: string | null;
  group: Partial<Record<PlatformUsageGroupBy, string | null>>;
  count: number;
  units: number;
  /** Covers reconciled units only. */
  costKobo: number | null;
  unreconciledUnits: number;
  tenantPaidKobo: number | null;
};

export type PlatformCostInvoice = {
  id: string;
  provider: string;
  costKind: PlatformCostKind;
  unitName: string;
  month: string;
  invoiceReference: string;
  amountKobo: number;
  billedUnits: number | null;
  details: Record<string, unknown> | null;
  recordedAt: string;
  actorId: string | null;
  reversed: boolean;
};

export type PlatformCostReconciliation = {
  id: string;
  provider: string;
  costKind: PlatformCostKind;
  unitName: string;
  month: string;
  invoiceTotalKobo: number;
  unitsLogged: number;
  billedUnits: number | null;
  gapUnits: number | null;
  effectiveUnitCostKobo: number | null;
  recordedAt: string;
  actorId: string | null;
  current: boolean;
};

export type PlatformCostLookup = { provider?: string; costKind?: PlatformCostKind; month?: string };

export type CreatePlatformCostInvoiceInput = {
  provider: string;
  costKind: PlatformCostKind;
  unitName: string;
  month: string;
  invoiceReference: string;
  amountNaira: number;
  billedUnits?: number;
  details?: Record<string, unknown>;
};

export type CreatePlatformIngestIpInput = {
  provider: string;
  ip: string;
  role: "enrolment" | "pool";
  pool?: string;
  month: string;
  startDate: string;
  endDate?: string;
};

export type RunPlatformCostReconciliationInput = {
  provider: string;
  costKind: PlatformCostKind;
  unitName: string;
  month: string;
};

// ── Requests ─────────────────────────────────────────────────────────────────

const U = "/auth/system/platform-usage";

async function get<T>(url: string, params?: object) {
  return (await axiosInstance.get<ServerResponse<T>>(url, { params })).data.data;
}

async function post<T>(url: string, body: object) {
  return (await axiosInstance.post<ServerResponse<T>>(url, body)).data.data;
}

function totalsParams({ groupBy, gross, ...rest }: PlatformUsageTotalsQuery) {
  return {
    ...rest,
    groupBy: groupBy?.length ? groupBy.join(",") : undefined,
    gross: gross ? "true" : undefined,
  };
}

export const platformUsageRequests = {
  events: (q: PlatformUsageEventsQuery) => get<PlatformUsageEventsPage>(`${U}/events`, q),
  event: (id: string) => get<PlatformUsageEventDetail>(`${U}/events/${id}`),
  reverse: ({ id, reason }: { id: string; reason: string }) => post<PlatformUsageEvent>(`${U}/events/${id}/reverse`, { reason }),
  totals: (q: PlatformUsageTotalsQuery) => get<{ rows: PlatformUsageTotalsRow[] }>(`${U}/totals`, totalsParams(q)),
  exportCsv: async (filters: PlatformUsageFilters) =>
    (await axiosInstance.get<Blob>(`${U}/export.csv`, { params: filters, responseType: "blob" })).data,
  invoices: (q: PlatformCostLookup) => get<{ items: PlatformCostInvoice[] }>(`${U}/invoices`, q),
  createInvoice: (input: CreatePlatformCostInvoiceInput) => post<PlatformCostInvoice>(`${U}/invoices`, input),
  createIngestIp: (input: CreatePlatformIngestIpInput) => post<PlatformUsageEvent>(`${U}/ingest-ips`, input),
  reconciliations: (q: PlatformCostLookup) => get<{ items: PlatformCostReconciliation[] }>(`${U}/reconciliations`, q),
  runReconciliation: (input: RunPlatformCostReconciliationInput) =>
    post<PlatformCostReconciliation>(`${U}/reconciliations`, input),
};

// ── Query keys and options ───────────────────────────────────────────────────

export const PLATFORM_USAGE_QUERY_KEY = {
  all: ["platformUsage"],
  events: (q: PlatformUsageEventsQuery) => ["platformUsage", "events", q],
  event: (id: string) => ["platformUsage", "event", id],
  totals: (q: PlatformUsageTotalsQuery) => ["platformUsage", "totals", q],
  invoices: (q: PlatformCostLookup) => ["platformUsage", "invoices", q],
  reconciliations: (q: PlatformCostLookup) => ["platformUsage", "reconciliations", q],
} as const;

export const platformUsageEventsQueryOptions = (q: PlatformUsageEventsQuery) => queryOptions({
  queryKey: PLATFORM_USAGE_QUERY_KEY.events(q),
  queryFn: () => platformUsageRequests.events(q),
  placeholderData: keepPreviousData,
});

export const platformUsageEventQueryOptions = (id: string) => queryOptions({
  queryKey: PLATFORM_USAGE_QUERY_KEY.event(id),
  queryFn: () => platformUsageRequests.event(id),
  enabled: Boolean(id),
});

export const platformUsageTotalsQueryOptions = (q: PlatformUsageTotalsQuery) => queryOptions({
  queryKey: PLATFORM_USAGE_QUERY_KEY.totals(q),
  queryFn: () => platformUsageRequests.totals(q),
  placeholderData: keepPreviousData,
});

export const platformCostInvoicesQueryOptions = (q: PlatformCostLookup) => queryOptions({
  queryKey: PLATFORM_USAGE_QUERY_KEY.invoices(q),
  queryFn: () => platformUsageRequests.invoices(q),
});

export const platformCostReconciliationsQueryOptions = (q: PlatformCostLookup) => queryOptions({
  queryKey: PLATFORM_USAGE_QUERY_KEY.reconciliations(q),
  queryFn: () => platformUsageRequests.reconciliations(q),
});

// ── Mutations ────────────────────────────────────────────────────────────────

const refresh = () => queryClient.invalidateQueries({ queryKey: PLATFORM_USAGE_QUERY_KEY.all });
const usageMutation = <A, R>(fn: (a: A) => Promise<R>) => () => useMutation({ mutationFn: fn, onSuccess: refresh });

export const useReversePlatformUsageEvent = usageMutation(platformUsageRequests.reverse);
export const useCreatePlatformCostInvoice = usageMutation(platformUsageRequests.createInvoice);
export const useCreatePlatformIngestIp = usageMutation(platformUsageRequests.createIngestIp);
export const useRunPlatformCostReconciliation = usageMutation(platformUsageRequests.runReconciliation);
