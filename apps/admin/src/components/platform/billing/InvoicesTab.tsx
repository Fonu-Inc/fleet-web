import type { ColumnDef } from "@tanstack/react-table";
import type {
  InvoiceRow, InvoiceStatus,
} from "@truckmoov/api/billing";
import { useQuery } from "@tanstack/react-query";
import { getBillingInvoicesQueryOptions } from "@truckmoov/api/billing";
import {
  Eye, FileText, MailCheck, Search,
} from "lucide-react";
import { useState } from "react";
import {
  formatDateOnly,
  formatIsoDateTime,
  formatNgn,
  INVOICE_STATUS_LABEL,
  NONE,
} from "@/components/platform/billing/billingFormat";
import {
  BillingCard,
  BillingCardBody,
  BillingCardHeader,
  FILTER_TRIGGER,
  InvoiceStatusBadge,
  ProductChip,
  RowIcon,
} from "@/components/platform/billing/billingUi";
import { InvoiceDetailsDialog } from "@/components/platform/billing/InvoiceDetailsDialog";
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

const PAGE_SIZE = 10;

type Filters = { status: "all" | InvoiceStatus };

const PENDING_EMAIL = "Sends automatically on payment";

function deliveryText(row: InvoiceRow) {
  return row.emailedAt ? `Emailed ${formatIsoDateTime(row.emailedAt)}` : PENDING_EMAIL;
}

const EXPORT_COLUMNS = [
  {
    header: "Invoice Number", accessor: "number" as const,
  },
  {
    header: "Customer", accessor: "customerName" as const,
  },
  {
    header: "Product", accessor: (row: InvoiceRow) => row.productName || NONE,
  },
  {
    header: "Linked Quotation", accessor: (row: InvoiceRow) => row.quotationNumber ?? NONE,
  },
  {
    header: "Issue Date", accessor: (row: InvoiceRow) => formatDateOnly(row.issueDate),
  },
  {
    header: "Due Date", accessor: (row: InvoiceRow) => formatDateOnly(row.dueDate),
  },
  {
    header: "Devices Requested", accessor: (row: InvoiceRow) => (row.deviceCount > 0 ? row.deviceCount : NONE),
  },
  {
    header: "Total (NGN)", accessor: "totalNgn" as const,
  },
  {
    header: "Outstanding (NGN)", accessor: "outstandingNgn" as const,
  },
  {
    header: "Status", accessor: (row: InvoiceRow) => INVOICE_STATUS_LABEL[row.status],
  },
  {
    header: "Delivery", accessor: deliveryText,
  },
];

export function InvoicesTab() {
  const list = useBillingList<Filters>({ status: "all" });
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
    getBillingInvoicesQueryOptions({
      params: {
        q: list.debouncedSearch || undefined,
        status: filters.status === "all" ? undefined : filters.status,
        page,
        limit: PAGE_SIZE,
      },
    }),
  );

  const rows = data?.data.items ?? [];
  const total = data?.data.total ?? 0;

  const hasActiveFilters = !!list.debouncedSearch || filters.status !== "all";
  const columns: ColumnDef<InvoiceRow>[] = [
    {
      id: "number", header: "Invoice Number", meta: { className: "font-medium min-w-[130px]" },
      cell: ({ row: { original: r } }) => <RowIcon>{r.number}</RowIcon>,
    },
    {
      id: "customer", header: "Customer", meta: { className: "min-w-[180px]" },
      cell: ({ row: { original: r } }) => r.customerName,
    },
    {
      id: "product", header: "Product", meta: { className: "min-w-[180px]" },
      cell: ({ row: { original: r } }) => (r.productName ? <ProductChip>{r.productName}</ProductChip> : NONE),
    },
    {
      id: "quotation", header: "Linked Quotation", meta: { className: "min-w-[140px]" },
      cell: ({ row: { original: r } }) => r.quotationNumber ?? NONE,
    },
    {
      id: "issued", header: "Issue Date", meta: { className: "text-sm text-muted-foreground min-w-[110px]" },
      cell: ({ row: { original: r } }) => formatDateOnly(r.issueDate),
    },
    {
      id: "due", header: "Due Date", meta: { className: "text-sm text-muted-foreground min-w-[110px]" },
      cell: ({ row: { original: r } }) => formatDateOnly(r.dueDate),
    },
    {
      id: "devices", header: "Devices Requested", meta: { className: "font-medium min-w-[140px]" },
      cell: ({ row: { original: r } }) => (r.deviceCount > 0 ? r.deviceCount : NONE),
    },
    {
      id: "total", header: "Total", meta: { className: "font-medium min-w-[120px]" },
      cell: ({ row: { original: r } }) => formatNgn(r.totalNgn),
    },
    {
      id: "outstanding", header: "Outstanding", meta: { className: "min-w-[120px]" },
      cell: ({ row: { original: r } }) => formatNgn(r.outstandingNgn),
    },
    {
      id: "status", header: "Status", meta: { className: "min-w-[130px]" },
      cell: ({ row: { original: r } }) => <InvoiceStatusBadge status={r.status} />,
    },
    {
      id: "delivery", header: "Delivery", meta: { className: "text-sm text-muted-foreground min-w-[210px]" },
      cell: ({ row: { original: r } }) => (r.emailedAt
        ? (
            <span className="inline-flex items-center gap-1.5">
              <MailCheck className="h-3.5 w-3.5 text-success" />
              {deliveryText(r)}
            </span>
          )
        : PENDING_EMAIL),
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
      <BillingCard>
        <BillingCardHeader
          icon={FileText}
          title="Invoices"
          subtitle="Account charges, billing records, and payment information."
          description="Invoices are generated and emailed to the customer automatically once their payment completes. This register is for reference only."
          action={(
            <ExportButton
              rows={rows}
              filename="invoices"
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
                placeholder="Search by invoice, customer or quotation..."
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
              <SelectTrigger className={`${FILTER_TRIGGER} w-[190px]`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {Object.entries(INVOICE_STATUS_LABEL).map(([
                  value,
                  label,
                ]) => (
                  <SelectItem
                    key={value}
                    value={value}
                  >
                    {label}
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
              errorMessage={error?.message ?? "Couldn't load invoices."}
              onRetry={() => void refetch()}
              hasActiveFilters={hasActiveFilters}
              emptyState="No invoices yet."
              filteredEmptyState="No invoices match your search."
            />
          </div>
        </BillingCardBody>
      </BillingCard>

      <InvoiceDetailsDialog
        id={viewingId}
        onClose={() => setViewingId(null)}
      />
    </div>
  );
}
