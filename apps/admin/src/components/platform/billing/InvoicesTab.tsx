import type { ColumnDef } from "@tanstack/react-table";
import type { InvoiceRow } from "@truckmoov/api/billing";
import {
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  getBillingInvoiceQueryOptions,
  getBillingInvoicesQueryOptions,
} from "@truckmoov/api/billing";
import {
  CircleCheck, Clock, Download, Eye, FileText, ReceiptText, Search, Wallet,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  formatDateOnlyTime,
  formatNgn,
  invoiceIsPaid,
  NO_ENDPOINT,
  NONE,
} from "@/components/platform/billing/billingFormat";
import {
  BillingCard,
  BillingCardBody,
  BillingCardHeader,
  FILTER_TRIGGER,
  InvoiceStatusBadge,
  PlanChip,
} from "@/components/platform/billing/billingUi";
import { InvoiceDetailsDialog } from "@/components/platform/billing/InvoiceDetailsDialog";
import { downloadInvoicePdf } from "@/components/platform/billing/invoicePdf";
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

type Filters = { status: "all" | "paid" | "unpaid" };

const EXPORT_COLUMNS = [
  {
    header: "Invoice", accessor: "number" as const,
  },
  {
    header: "Customer", accessor: "customerName" as const,
  },
  {
    header: "Subscription Plan", accessor: (row: InvoiceRow) => row.productName || NONE,
  },
  {
    header: "Devices Requested", accessor: "deviceCount" as const,
  },
  {
    // ponytail: needs installationNgn on InvoiceRow.
    header: "Installation (NGN)", accessor: () => NO_ENDPOINT,
  },
  {
    header: "Total (NGN)", accessor: "totalNgn" as const,
  },
  {
    header: "Status", accessor: (row: InvoiceRow) => (invoiceIsPaid(row.status) ? "Paid" : "Unpaid"),
  },
  {
    header: "Issue Date", accessor: (row: InvoiceRow) => formatDateOnlyTime(row.issueDate),
  },
  {
    header: "Due Date", accessor: (row: InvoiceRow) => formatDateOnlyTime(row.dueDate),
  },
];

export function InvoicesTab() {
  const list = useBillingList<Filters>({ status: "all" });
  const queryClient = useQueryClient();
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
        // ponytail: "unpaid" needs an unpaid status filter on GET /billing/invoices; the option is disabled.
        status: filters.status === "paid" ? "paid" : undefined,
        page,
        limit: PAGE_SIZE,
      },
    }),
  );

  // KPI counts come from each filter's total; the API has no invoice stats endpoint.
  const allCount = useQuery(getBillingInvoicesQueryOptions({
    params: {
      page: 1, limit: 1,
    },
  }));
  const paidCount = useQuery(getBillingInvoicesQueryOptions({
    params: {
      status: "paid", page: 1, limit: 1,
    },
  }));
  const allTotal = allCount.data?.data.total ?? 0;
  const paidTotal = paidCount.data?.data.total ?? 0;

  const rows = data?.data.items ?? [];
  const total = data?.data.total ?? 0;

  const hasActiveFilters = !!list.debouncedSearch || filters.status !== "all";
  const download = async (row: InvoiceRow) => {
    try {
      const { data: invoice } = await queryClient.fetchQuery(getBillingInvoiceQueryOptions(row.id));
      downloadInvoicePdf(invoice);
      toast.success(`Invoice ${invoice.number} downloaded`);
    }
    catch {
      toast.error("Download failed");
    }
  };

  const columns: ColumnDef<InvoiceRow>[] = [
    {
      id: "number", header: "Invoice Number", meta: { className: "font-medium min-w-[130px]" },
      cell: ({ row: { original: r } }) => r.number,
    },
    {
      id: "customer", header: "Customer", meta: { className: "min-w-[180px]" },
      cell: ({ row: { original: r } }) => r.customerName,
    },
    {
      id: "plan", header: "Subscription Plan", meta: { className: "min-w-[180px]" },
      cell: ({ row: { original: r } }) => <PlanChip name={r.productName} />,
    },
    {
      id: "devices", header: "Devices Requested", meta: { className: "font-medium min-w-[140px]" },
      cell: ({ row: { original: r } }) => r.deviceCount,
    },
    {
      // ponytail: needs installationNgn on InvoiceRow (GET /billing/invoices).
      id: "installation", header: "Installation", meta: { className: "min-w-[120px]" },
      cell: () => NO_ENDPOINT,
    },
    {
      id: "total", header: "Total Amount", meta: { className: "font-medium min-w-[120px]" },
      cell: ({ row: { original: r } }) => formatNgn(r.totalNgn),
    },
    {
      id: "status", header: "Status", meta: { className: "min-w-[110px]" },
      cell: ({ row: { original: r } }) => <InvoiceStatusBadge status={r.status} />,
    },
    {
      id: "issued", header: "Issue Date", meta: { className: "text-sm text-muted-foreground min-w-[150px]" },
      cell: ({ row: { original: r } }) => formatDateOnlyTime(r.issueDate),
    },
    {
      id: "due", header: "Due Date", meta: { className: "text-sm text-muted-foreground min-w-[150px]" },
      cell: ({ row: { original: r } }) => formatDateOnlyTime(r.dueDate),
    },
    {
      id: "actions", header: "Actions", meta: { className: "text-right min-w-[220px]" },
      cell: ({ row: { original: r } }) => (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewingId(r.id)}
            aria-label={`View invoice ${r.number}`}
          >
            <Eye className="mr-1.5 h-3.5 w-3.5" />
            View Invoice
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void download(r)}
            aria-label={`Download invoice ${r.number}`}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Download
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label="Total Invoices"
          value={allTotal}
          icon={ReceiptText}
          loading={allCount.isLoading}
        />
        <KpiTile
          label="Paid Invoices"
          value={paidTotal}
          icon={CircleCheck}
          tone="success"
          loading={paidCount.isLoading}
        />
        <KpiTile
          label="Unpaid Invoices"
          value={allTotal - paidTotal}
          icon={Clock}
          tone="warning"
          loading={allCount.isLoading || paidCount.isLoading}
        />
        {/* ponytail: needs an invoiced-amount total from the API (e.g. GET /billing/summary). */}
        <KpiTile
          label="Total Invoiced Amount"
          value={NO_ENDPOINT}
          icon={Wallet}
        />
      </div>
      <BillingCard>
        <BillingCardHeader
          icon={FileText}
          title="Invoices"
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
                placeholder="Search by invoice or customer..."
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
                <SelectItem value="paid">Paid</SelectItem>
                {/* ponytail: needs an unpaid status filter on GET /billing/invoices. */}
                <SelectItem
                  value="unpaid"
                  disabled
                >
                  Unpaid
                </SelectItem>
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
