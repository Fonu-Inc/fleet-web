import type {
  TenantQuotation, TenantQuotationDetail,
} from "@truckmoov/api/billing";
import type { FilterValues } from "@/components/shadcn/table-toolbar";
import type { ExportColumn } from "@/lib/exportTable";
import { useQuery } from "@tanstack/react-query";
import {
  getTenantInvoicesQueryOptions, getTenantQuotationQueryOptions, useTenantQuotation, useTenantQuotations,
} from "@truckmoov/api/billing";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  endOfDay, startOfDay,
} from "@truckmoov/app-core/utils/time-utils";
import {
  CreditCard, Download,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { ExportButton } from "@/components/shadcn/export-button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { useDebouncedValue } from "@/features/data-bundle/utils/dataBundle";
import { FleetTablePager } from "@/features/fleet/components/ui/FleetTablePager";
import { quotationDocument } from "../../utils/billingDocuments";
import {
  formatDate, formatLongDate, ngn, planRowLabel, quotationPaymentStatus,
} from "../../utils/billingHelpers";
import {
  BILLING_CARD, BILLING_CARD_TITLE, BILLING_PAGE_SIZE, BILLING_TABLE, DialogSkeleton, LabelValue, PlanPill,
  QuotationSummary, RowActions, SectionError, StatusPill, TableStateRows,
} from "../../utils/billingShared";
import { useBillingDownload } from "../../utils/useBillingDownload";
import { PayInvoiceButton } from "./PayInvoiceButton";

function PaymentStatus({ paid }: { paid: boolean }) {
  return (
    <StatusPill
      label={paid ? "Paid" : "Unpaid"}
      tone={paid ? "positive" : "warning"}
    />
  );
}

/** The quotation's linked invoice, for its due date and the Make Payment action. */
function useLinkedInvoice(quotation: TenantQuotationDetail | undefined) {
  const number = quotation?.invoiceNumber ?? "";
  const invoices = useQuery({
    ...getTenantInvoicesQueryOptions({
      params: {
        status: "all", q: number, page: 1, pageSize: BILLING_PAGE_SIZE,
      },
    }),
    enabled: !!number,
  });
  return number ? invoices.data?.data.items.find(inv => inv.number === number) : undefined;
}

function QuotationDialog({
  id, deviceCount, onClose, onDownload,
}: {
  id: string | null; deviceCount: number; onClose: () => void; onDownload: (id: string) => void;
}) {
  const query = useTenantQuotation(id ?? "");
  const quotation = query.data?.data;
  const invoice = useLinkedInvoice(quotation);
  const paid = quotation?.status === "paid";

  return (
    <Dialog
      open={!!id}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent
        aria-describedby={undefined}
        className="max-w-3xl"
      >
        <DialogHeader>
          <DialogTitle>{quotation ? `Quotation ${quotation.number}` : "Quotation"}</DialogTitle>
        </DialogHeader>
        {query.isLoading && <DialogSkeleton />}
        {query.isError && (
          <SectionError
            message="Could not load this quotation."
            onRetry={() => query.refetch()}
          />
        )}
        {quotation && (
          <div className="space-y-6">
            <QuotationSummary
              lines={quotation.lines}
              totals={quotation}
              deviceCount={deviceCount}
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <LabelValue
                label="Date issued"
                value={formatLongDate(quotation.date)}
              />
              <LabelValue
                label="Due date"
                value={invoice?.dueDate ? formatLongDate(invoice.dueDate) : "Not set"}
              />
              <LabelValue
                label="Status"
                value={<PaymentStatus paid={paid} />}
              />
              <LabelValue
                label="Related payment"
                value={paid ? (quotation.paymentRef ?? "-") : "-"}
              />
              <LabelValue
                label="Related invoice"
                value={paid ? (quotation.invoiceNumber ?? "-") : "-"}
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                className="rounded-xl"
                onClick={() => onDownload(quotation.id)}
              >
                <Download className="h-4 w-4 mr-2" />
                {" Download quotation"}
              </Button>
              {!paid && (invoice?.payable
                ? (
                    <PayInvoiceButton
                      invoice={invoice}
                      label=" Make Payment"
                      icon={CreditCard}
                      size="default"
                      className="rounded-xl"
                    />
                  )
                : (
                    // ponytail: a quotation with no payable linked invoice can't be paid here;
                    // needs a pay-quotation endpoint (POST /auth/billing/quotations/:id/pay).
                    <Button
                      className="rounded-xl"
                      disabled
                    >
                      <CreditCard className="h-4 w-4 mr-2" />
                      {" Make Payment"}
                    </Button>
                  ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

const COLUMNS = 8;

const EXPORT_COLUMNS: ExportColumn<TenantQuotation>[] = [
  {
    header: "Quotation Number", accessor: q => q.number,
  },
  {
    header: "Subscription Plan", accessor: q => planRowLabel(q.planName) ?? "",
  },
  {
    header: "Devices Requested", accessor: q => q.deviceCount || "",
  },
  // ponytail: the quotations list carries no installation amount (needs installationNgn).
  {
    header: "Installation", accessor: () => "",
  },
  {
    header: "Total Amount", accessor: q => q.totalNgn,
  },
  {
    header: "Payment Status", accessor: q => quotationPaymentStatus(q.status),
  },
  {
    header: "Date", accessor: q => formatDate(q.date),
  },
];

function inDateRange(iso: string, from?: string, to?: string) {
  const at = Date.parse(iso);
  const start = from ? startOfDay(from) : null;
  const end = to ? endOfDay(to) : null;
  return (!start || at >= start.getTime()) && (!end || at <= end.getTime());
}

export function BillingQuotationsTab() {
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const [
    page,
    setPage,
  ] = useState(1);
  const [
    selected,
    setSelected,
  ] = useState<TenantQuotation | null>(null);
  const q = useDebouncedValue(search.trim());

  const quotations = useTenantQuotations({
    params: {
      status: status === "Paid" ? "paid" : undefined,
      q: q || undefined,
      page,
      pageSize: BILLING_PAGE_SIZE,
    },
  });
  const {
    download, busyId,
  } = useBillingDownload(
    id => queryClient.fetchQuery(getTenantQuotationQueryOptions(id)).then(r => r.data),
    quotationDocument,
  );
  const list = quotations.data?.data;
  const created = filters.created;
  // ponytail: the quotations endpoint filters one exact status and no dates, so Unpaid and
  // Date Created narrow the loaded page only; needs `unpaid` and `from`/`to` on GET /auth/billing/quotations.
  const rows = (list?.items ?? []).filter(qt =>
    (status !== "Unpaid" || qt.status !== "paid")
    && (!created?.enabled || inDateRange(
      qt.date,
      created.dateFrom,
      created.dateTo,
    )));

  return (
    <div className={BILLING_CARD}>
      <div className="flex flex-col p-6 pb-4 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className={BILLING_CARD_TITLE}>Quotation History</h3>
            <p className="text-sm text-muted-foreground mt-1">Every quotation issued to your organization, including your original onboarding quotation.</p>
          </div>
          <ExportButton
            filename="quotation-history"
            rows={rows}
            columns={EXPORT_COLUMNS}
          />
        </div>
        <TableToolbar
          search={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          searchPlaceholder="Search quotation number, purpose or request"
          status={status}
          onStatusChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          statusOptions={[
            "Paid",
            "Unpaid",
          ].map(v => ({
            value: v, label: v,
          }))}
          filterEntity="quotations"
          filterFields={[
            {
              type: "daterange", key: "created", label: "Date Created",
            },
          ]}
          filterValues={filters}
          onFiltersApply={setFilters}
        />
      </div>
      <div className="p-6 pt-0">
        <div className="rounded-2xl border border-border overflow-x-auto">
          <Table className={BILLING_TABLE}>
            <TableHeader>
              <TableRow>
                <TableHead>Quotation Number</TableHead>
                <TableHead>Subscription Plan</TableHead>
                <TableHead>Devices Requested</TableHead>
                <TableHead>Installation</TableHead>
                <TableHead>Total Amount</TableHead>
                <TableHead>Payment Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableStateRows
                colSpan={COLUMNS}
                isLoading={quotations.isLoading}
                isError={quotations.isError}
                errorMessage="Could not load your quotations."
                onRetry={() => quotations.refetch()}
                isEmpty={rows.length === 0}
                emptyMessage="No quotations match your filters."
              />
              {!quotations.isLoading && !quotations.isError && rows.map(qt => (
                <TableRow key={qt.id}>
                  <TableCell className="font-medium whitespace-nowrap">{qt.number}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    <PlanPill name={planRowLabel(qt.planName)} />
                  </TableCell>
                  <TableCell className="font-medium tabular-nums">{qt.deviceCount || "-"}</TableCell>
                  {/* ponytail: the quotations list carries no installation amount (needs installationNgn on GET /auth/billing/quotations). */}
                  <TableCell className="tabular-nums">-</TableCell>
                  <TableCell className="font-medium tabular-nums">{ngn(qt.totalNgn)}</TableCell>
                  <TableCell>
                    <PaymentStatus paid={qt.status === "paid"} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(qt.date)}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <RowActions
                      onView={() => setSelected(qt)}
                      viewAria={`View quotation ${qt.number}`}
                      onDownload={() => download(qt.id)}
                      downloadAria={`Download quotation ${qt.number}`}
                      downloadDisabled={busyId === qt.id}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {list && (
          <FleetTablePager
            page={page}
            pageSize={BILLING_PAGE_SIZE}
            total={list.total}
            onPageChange={setPage}
          />
        )}
      </div>

      <QuotationDialog
        id={selected?.id ?? null}
        deviceCount={selected?.deviceCount ?? 0}
        onClose={() => setSelected(null)}
        onDownload={download}
      />
    </div>
  );
}
