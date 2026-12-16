import type { ColumnDef } from "@tanstack/react-table";
import type {
  PaymentMethod, PaymentRow, PaymentStatus,
} from "@truckmoov/api/billing";
import {
  useBillingPayments, useBillingSummary,
} from "@truckmoov/api/billing";
import {
  CircleCheck, CircleX, CreditCard, Eye, Search, Wallet,
} from "lucide-react";
import { useState } from "react";
import {
  formatIsoDateTime,
  formatNgn,
  METHOD_LABEL,
  methodLabel,
  NONE,
  PAYMENT_STATUS_LABEL,
} from "@/components/platform/billing/billingFormat";
import {
  BillingCard,
  BillingCardBody,
  BillingCardHeader,
  FILTER_TRIGGER,
  PaymentStatusBadge,
  ProductChip,
  RowIcon,
} from "@/components/platform/billing/billingUi";
import { PaymentDetailsDialog } from "@/components/platform/billing/PaymentDetailsDialog";
import { useBillingList } from "@/components/platform/billing/useBillingList";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import { ExportButton } from "@/components/shadcn/export-button";
import { Input } from "@/components/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { KpiTile } from "@/shared/components/ui/KpiTile";

const PAGE_SIZE = 10;

type Filters = {
  status: "all" | PaymentStatus; method: "all" | PaymentMethod;
};

// The design app's method filter, in its order ("Other" still shows in rows).
const METHOD_FILTERS: PaymentMethod[] = [
  "mtn_momo",
  "bank_transfer",
  "card",
];

const EXPORT_COLUMNS = [
  {
    header: "Payment Reference", accessor: "reference" as const,
  },
  {
    header: "Customer", accessor: "customerName" as const,
  },
  {
    header: "Subscription Plan", accessor: (p: PaymentRow) => p.productName || NONE,
  },
  {
    header: "Linked Quotation", accessor: (p: PaymentRow) => p.quotationNumber ?? NONE,
  },
  {
    header: "Devices Requested", accessor: (p: PaymentRow) => (p.deviceCount > 0 ? p.deviceCount : NONE),
  },
  {
    header: "Amount (NGN)", accessor: "amountNgn" as const,
  },
  {
    header: "Method", accessor: (p: PaymentRow) => methodLabel(p.method),
  },
  {
    header: "Status", accessor: (p: PaymentRow) => PAYMENT_STATUS_LABEL[p.status],
  },
  {
    header: "Payment Date", accessor: (p: PaymentRow) => formatIsoDateTime(p.paidAt ?? p.createdAt),
  },
];

export function PaymentsTab() {
  const list = useBillingList<Filters>({
    status: "all", method: "all",
  });
  const {
    filters, page,
  } = list;
  const [
    viewingId,
    setViewingId,
  ] = useState<string | null>(null);

  const {
    data, isLoading, isError, error, refetch,
  } = useBillingPayments({
    params: {
      q: list.debouncedSearch || undefined,
      status: filters.status === "all" ? undefined : filters.status,
      method: filters.method === "all" ? undefined : filters.method,
      page,
      limit: PAGE_SIZE,
    },
  });

  // KPI counts come from each filter's total; collected comes from the billing summary.
  const summary = useBillingSummary();
  const allCount = useBillingPayments({
    params: {
      page: 1, limit: 1,
    },
  });
  const successCount = useBillingPayments({
    params: {
      status: "successful", page: 1, limit: 1,
    },
  });
  const failedCount = useBillingPayments({
    params: {
      status: "failed", page: 1, limit: 1,
    },
  });

  const rows = data?.data.items ?? [];
  const total = data?.data.total ?? 0;

  const hasActiveFilters = !!list.debouncedSearch || filters.status !== "all" || filters.method !== "all";
  const columns: ColumnDef<PaymentRow>[] = [
    {
      id: "reference", header: "Payment Reference", meta: { className: "font-medium min-w-[150px]" },
      cell: ({ row: { original: r } }) => <RowIcon>{r.reference}</RowIcon>,
    },
    {
      id: "customer", header: "Customer", meta: { className: "min-w-[180px]" },
      cell: ({ row: { original: r } }) => r.customerName,
    },
    {
      id: "plan", header: "Subscription Plan", meta: { className: "min-w-[180px]" },
      cell: ({ row: { original: r } }) => (r.productName ? <ProductChip>{r.productName}</ProductChip> : NONE),
    },
    {
      id: "quotation", header: "Linked Quotation", meta: { className: "min-w-[140px]" },
      cell: ({ row: { original: r } }) => r.quotationNumber ?? NONE,
    },
    {
      id: "devices", header: "Devices Requested", meta: { className: "font-medium min-w-[140px]" },
      cell: ({ row: { original: r } }) => (r.deviceCount > 0 ? r.deviceCount : NONE),
    },
    {
      id: "amount", header: "Amount", meta: { className: "font-medium min-w-[120px]" },
      cell: ({ row: { original: r } }) => formatNgn(r.amountNgn),
    },
    {
      id: "method", header: "Method", meta: { className: "min-w-[120px]" },
      cell: ({ row: { original: r } }) => methodLabel(r.method),
    },
    {
      id: "status", header: "Status", meta: { className: "min-w-[140px]" },
      cell: ({ row: { original: r } }) => <PaymentStatusBadge status={r.status} />,
    },
    {
      id: "date", header: "Payment Date", meta: { className: "text-sm text-muted-foreground min-w-[170px]" },
      cell: ({ row: { original: r } }) => formatIsoDateTime(r.paidAt ?? r.createdAt),
    },
    {
      id: "actions", header: "Actions", meta: { className: "text-right min-w-[120px]" },
      cell: ({ row: { original: r } }) => (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewingId(r.id)}
          >
            <Eye className="mr-1.5 h-3.5 w-3.5" />
            View Detail
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label="Total Payments"
          value={allCount.data?.data.total ?? 0}
          icon={CreditCard}
          loading={allCount.isLoading}
        />
        <KpiTile
          label="Payments Collected"
          value={formatNgn(summary.data?.data.collectedNgn ?? 0)}
          icon={Wallet}
          tone="success"
          loading={summary.isLoading}
        />
        <KpiTile
          label="Successful Payments"
          value={successCount.data?.data.total ?? 0}
          icon={CircleCheck}
          tone="success"
          loading={successCount.isLoading}
        />
        <KpiTile
          label="Failed Payments"
          value={failedCount.data?.data.total ?? 0}
          icon={CircleX}
          tone="warning"
          loading={failedCount.isLoading}
        />
      </div>
      <BillingCard>
        <BillingCardHeader
          icon={CreditCard}
          title="Payments History"
          subtitle="Account charges, billing records, and payment information."
          description="Every payment the system recorded, and the quotation it settled."
          action={(
            <ExportButton
              rows={rows}
              filename="payments-history"
              columns={EXPORT_COLUMNS}
            />
          )}
        />
        <BillingCardBody>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={list.search}
                onChange={e => list.setSearch(e.target.value)}
                placeholder="Search by reference, customer or quotation..."
                className="rounded-xl pl-9"
              />
            </div>
            <Select
              value={filters.status}
              onValueChange={v => list.setFilter(
                "status",
                v as Filters["status"],
              )}
            >
              <SelectTrigger className={`${FILTER_TRIGGER} w-[180px]`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {Object.entries(PAYMENT_STATUS_LABEL).map(([
                  v,
                  l,
                ]) => (
                  <SelectItem
                    key={v}
                    value={v}
                  >
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={filters.method}
              onValueChange={v => list.setFilter(
                "method",
                v as Filters["method"],
              )}
            >
              <SelectTrigger className={`${FILTER_TRIGGER} w-[180px]`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All methods</SelectItem>
                {METHOD_FILTERS.map(v => (
                  <SelectItem
                    key={v}
                    value={v}
                  >
                    {METHOD_LABEL[v]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border/60">
            <DataTable
              columns={columns}
              data={rows}
              className="w-max min-w-full"
              pagination={{
                page: list.page,
                pageSize: PAGE_SIZE,
                total,
                onPageChange: list.setPage,
              }}
              isLoading={isLoading}
              isError={isError}
              errorMessage={error?.message ?? "Couldn't load payments."}
              onRetry={() => void refetch()}
              hasActiveFilters={hasActiveFilters}
              emptyState="No payments yet."
              filteredEmptyState="No payments match your search."
            />
          </div>
        </BillingCardBody>
      </BillingCard>
      <PaymentDetailsDialog
        paymentId={viewingId}
        onClose={() => setViewingId(null)}
      />
    </div>
  );
}
