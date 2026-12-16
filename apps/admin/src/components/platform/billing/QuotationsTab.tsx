import type { ColumnDef } from "@tanstack/react-table";
import type {
  QuotationPaymentStatusFilter, QuotationRow,
} from "@truckmoov/api/billing";
import { useQuery } from "@tanstack/react-query";
import { getBillingQuotationsQueryOptions } from "@truckmoov/api/billing";
import {
  CircleCheck, Clock, Download, Eye, FileText, Search, Wallet,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  formatIsoDateTime,
  formatNgn,
  NO_ENDPOINT,
  NONE,
} from "@/components/platform/billing/billingFormat";
import {
  BillingCard,
  BillingCardBody,
  BillingCardHeader,
  FILTER_TRIGGER,
  PaymentCompleteBadge,
  ProductChip,
  RowIcon,
} from "@/components/platform/billing/billingUi";
import { QuotationDetailsDialog } from "@/components/platform/billing/QuotationDetailsDialog";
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
import { exportToCSV } from "@/lib/exportTable";
import { KpiTile } from "@/shared/components/ui/KpiTile";

const PAGE_SIZE = 10;

type Filters = { paymentStatus: "all" | QuotationPaymentStatusFilter };

const EXPORT_COLUMNS = [
  {
    header: "Quotation Number", accessor: "number" as const,
  },
  {
    header: "Customer / Organization", accessor: "customerName" as const,
  },
  {
    header: "Subscription Plan", accessor: (row: QuotationRow) => row.productName || NONE,
  },
  {
    header: "Devices Requested", accessor: (row: QuotationRow) => (row.deviceCount > 0 ? row.deviceCount : NONE),
  },
  {
    // ponytail: needs installationNgn on QuotationRow.
    header: "Installation (NGN)", accessor: () => NO_ENDPOINT,
  },
  {
    header: "Total Amount (NGN)", accessor: "totalNgn" as const,
  },
  {
    header: "Payment Status", accessor: (row: QuotationRow) => (row.paymentComplete ? "Paid" : "Unpaid"),
  },
  {
    header: "Date", accessor: (row: QuotationRow) => formatIsoDateTime(row.createdAt),
  },
];

function exportQuotation(row: QuotationRow) {
  try {
    exportToCSV(
      [row],
      EXPORT_COLUMNS,
      `quotation-${row.number}`,
    );
    toast.success(`Exported ${row.number}`);
  }
  catch {
    toast.error("Export failed");
  }
}

export function QuotationsTab() {
  const list = useBillingList<Filters>({ paymentStatus: "all" });
  const [
    viewingId,
    setViewingId,
  ] = useState<string | null>(null);
  const {
    filters, page,
  } = list;

  const {
    data, isLoading, isError, error, refetch,
  } = useQuery(
    getBillingQuotationsQueryOptions({
      params: {
        q: list.debouncedSearch || undefined,
        paymentStatus: filters.paymentStatus === "all" ? undefined : filters.paymentStatus,
        page,
        limit: PAGE_SIZE,
      },
    }),
  );

  // KPI counts come from each filter's total; the API has no quotation stats endpoint.
  const allCount = useQuery(getBillingQuotationsQueryOptions({
    params: {
      page: 1, limit: 1,
    },
  }));
  const paidCount = useQuery(getBillingQuotationsQueryOptions({
    params: {
      paymentStatus: "complete", page: 1, limit: 1,
    },
  }));
  const unpaidCount = useQuery(getBillingQuotationsQueryOptions({
    params: {
      paymentStatus: "incomplete", page: 1, limit: 1,
    },
  }));

  const rows = data?.data.items ?? [];
  const total = data?.data.total ?? 0;

  const hasActiveFilters = !!list.debouncedSearch || filters.paymentStatus !== "all";
  const columns: ColumnDef<QuotationRow>[] = [
    {
      id: "number", header: "Quotation Number", meta: { className: "font-medium min-w-[140px]" },
      cell: ({ row: { original: r } }) => <RowIcon>{r.number}</RowIcon>,
    },
    {
      id: "customer", header: "Customer / Organization", meta: { className: "min-w-[190px]" },
      cell: ({ row: { original: r } }) => r.customerName,
    },
    {
      id: "plan", header: "Subscription Plan", meta: { className: "min-w-[190px]" },
      cell: ({ row: { original: r } }) => (r.productName ? <ProductChip>{r.productName}</ProductChip> : NONE),
    },
    {
      id: "devices", header: "Devices Requested", meta: { className: "font-medium min-w-[140px]" },
      cell: ({ row: { original: r } }) => (r.deviceCount > 0 ? r.deviceCount : NONE),
    },
    {
      // ponytail: needs installationNgn on QuotationRow (GET /billing/quotations).
      id: "installation", header: "Installation", meta: { className: "min-w-[120px]" },
      cell: () => NO_ENDPOINT,
    },
    {
      id: "total", header: "Total Amount", meta: { className: "font-medium min-w-[120px]" },
      cell: ({ row: { original: r } }) => formatNgn(r.totalNgn),
    },
    {
      id: "status", header: "Payment Status", meta: { className: "min-w-[130px]" },
      cell: ({ row: { original: r } }) => <PaymentCompleteBadge complete={r.paymentComplete} />,
    },
    {
      id: "date", header: "Date", meta: { className: "text-sm text-muted-foreground min-w-[150px]" },
      cell: ({ row: { original: r } }) => formatIsoDateTime(r.createdAt),
    },
    {
      id: "actions", header: "Actions", meta: { className: "text-right min-w-[150px]" },
      cell: ({ row: { original: r } }) => (
        <div className="flex flex-wrap justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewingId(r.id)}
          >
            <Eye className="mr-1.5 h-3.5 w-3.5" />
            View
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => exportQuotation(r)}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label="Total Quotations"
          value={allCount.data?.data.total ?? 0}
          icon={FileText}
          loading={allCount.isLoading}
        />
        {/* ponytail: needs a quoted-amount total from the API (e.g. GET /billing/summary). */}
        <KpiTile
          label="Total Quoted Amount"
          value={NO_ENDPOINT}
          icon={Wallet}
        />
        <KpiTile
          label="Paid Quotations"
          value={paidCount.data?.data.total ?? 0}
          icon={CircleCheck}
          tone="success"
          loading={paidCount.isLoading}
        />
        <KpiTile
          label="Unpaid Quotations"
          value={unpaidCount.data?.data.total ?? 0}
          icon={Clock}
          tone="warning"
          loading={unpaidCount.isLoading}
        />
      </div>
      <BillingCard>
        <BillingCardHeader
          icon={FileText}
          title="Quotation History"
          subtitle="Account charges, billing records, and payment information."
          description="Quotations the system generated for each customer, and whether each has been paid in full."
          action={(
            <ExportButton
              rows={rows}
              filename="quotations"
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
                placeholder="Search by quotation number or customer..."
                className="rounded-xl pl-9"
              />
            </div>
            <Select
              value={filters.paymentStatus}
              onValueChange={v => list.setFilter(
                "paymentStatus",
                v as Filters["paymentStatus"],
              )}
            >
              <SelectTrigger className={`${FILTER_TRIGGER} w-[210px]`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All payment statuses</SelectItem>
                <SelectItem value="complete">Paid</SelectItem>
                <SelectItem value="incomplete">Unpaid</SelectItem>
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
              errorMessage={error?.message ?? "Couldn't load quotations."}
              onRetry={() => void refetch()}
              hasActiveFilters={hasActiveFilters}
              emptyState="No quotations yet."
              filteredEmptyState="No quotations match your search."
            />
          </div>
        </BillingCardBody>
      </BillingCard>

      <QuotationDetailsDialog
        id={viewingId}
        onClose={() => setViewingId(null)}
      />
    </div>
  );
}
