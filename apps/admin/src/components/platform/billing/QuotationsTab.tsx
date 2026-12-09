import type { ColumnDef } from "@tanstack/react-table";
import type {
  QuotationPaymentStatusFilter, QuotationRow,
} from "@truckmoov/api/billing";
import { useQuery } from "@tanstack/react-query";
import { getBillingQuotationsQueryOptions } from "@truckmoov/api/billing";
import {
  Download, Eye, FileText, Search,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  formatIsoDate,
  formatNgn,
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
    header: "Product", accessor: (row: QuotationRow) => row.productName || NONE,
  },
  {
    header: "Date", accessor: (row: QuotationRow) => formatIsoDate(row.createdAt),
  },
  {
    header: "Devices Requested", accessor: (row: QuotationRow) => (row.deviceCount > 0 ? row.deviceCount : NONE),
  },
  {
    header: "Total Amount (NGN)", accessor: "totalNgn" as const,
  },
  {
    header: "Amount Paid (NGN)", accessor: "paidNgn" as const,
  },
  {
    header: "Payment Status", accessor: (row: QuotationRow) => (row.paymentComplete ? "Payment Completed" : "Payment Incomplete"),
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
      id: "product", header: "Product", meta: { className: "min-w-[190px]" },
      cell: ({ row: { original: r } }) => (r.productName ? <ProductChip>{r.productName}</ProductChip> : NONE),
    },
    {
      id: "date", header: "Date", meta: { className: "text-sm text-muted-foreground min-w-[110px]" },
      cell: ({ row: { original: r } }) => formatIsoDate(r.createdAt),
    },
    {
      id: "devices", header: "Devices Requested", meta: { className: "font-medium min-w-[140px]" },
      cell: ({ row: { original: r } }) => (r.deviceCount > 0 ? r.deviceCount : NONE),
    },
    {
      id: "total", header: "Total Amount", meta: { className: "font-medium min-w-[120px]" },
      cell: ({ row: { original: r } }) => formatNgn(r.totalNgn),
    },
    {
      id: "paid", header: "Amount Paid", meta: { className: "min-w-[120px]" },
      cell: ({ row: { original: r } }) => formatNgn(r.paidNgn),
    },
    {
      id: "status", header: "Payment Status", meta: { className: "min-w-[150px]" },
      cell: ({ row: { original: r } }) => <PaymentCompleteBadge complete={r.paymentComplete} />,
    },
    {
      id: "actions", header: "Actions", meta: { className: "text-right min-w-[150px]" },
      cell: ({ row: { original: r } }) => (
        <div className="flex justify-end gap-1">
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
      <BillingCard>
        <BillingCardHeader
          icon={FileText}
          title="Quotation History"
          subtitle="Account charges, billing records, and payment information."
          description="Quotations the system generated for each customer, and whether payment has been completed."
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
                <SelectItem value="complete">Payment Completed</SelectItem>
                <SelectItem value="incomplete">Payment Incomplete</SelectItem>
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
