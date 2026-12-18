import type {
  BillingLine, TenantInvoice, TenantInvoiceDetail, TenantInvoiceFilter,
} from "@truckmoov/api/billing";
import {
  getTenantInvoiceQueryOptions, useTenantInvoice, useTenantInvoices,
} from "@truckmoov/api/billing";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  CheckCircle2, Download, Search,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { useDebouncedValue } from "@/features/data-bundle/utils/dataBundle";
import { FleetTablePager } from "@/features/fleet/components/ui/FleetTablePager";
import { shortReference } from "@/lib/shortReference";
import { invoiceDocument } from "../../utils/billingDocuments";
import {
  formatDate, formatLongDate, INVOICE_STATUS_LABEL, invoiceStatusKey, methodLabel, ngn, planLineLabel, planRowLabel, taxRateLabel, toneForStatus,
} from "../../utils/billingHelpers";
import {
  BILLING_CARD, BILLING_CARD_SUBTITLE, BILLING_CARD_TITLE, BILLING_PAGE_SIZE, BILLING_TABLE, DialogSkeleton, PlanPill,
  RowActions, SectionError, StatusPill, TableStateRows,
} from "../../utils/billingShared";
import { useBillingDownload } from "../../utils/useBillingDownload";

function InvoiceStatus({ invoice }: { invoice: TenantInvoice }) {
  const key = invoiceStatusKey(invoice.status);
  return (
    <StatusPill
      label={INVOICE_STATUS_LABEL[key]}
      tone={toneForStatus(key)}
    />
  );
}

/** The latest recorded payment: an invoice only lists payments that went through. */
function lastPayment(invoice: TenantInvoiceDetail) {
  return invoice.payments
    .filter(p => p.paidAt)
    .sort((a, b) => b.paidAt!.localeCompare(a.paidAt!))[0];
}

function lineTitle(line: BillingLine, renewal: boolean) {
  if (line.kind === "plan")
    return `${planLineLabel(line)} · ${renewal ? "renewal" : "first year"}`;
  return line.quantity > 1 ? `${line.name} (${line.quantity} × ${ngn(line.unitPriceNgn)})` : line.name;
}

function lineNote(line: BillingLine) {
  if (line.kind === "plan")
    return "Platform licence, SIM and data connectivity";
  if (line.kind === "tracking_device")
    return "One-time purchase, yours to keep";
  return null;
}

function TotalRow({
  label, value, strong,
}: {
  label: string; value: string; strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className={strong ? "font-semibold text-foreground" : "text-muted-foreground"}>{label}</dt>
      <dd className={strong ? "text-lg font-bold text-foreground" : "font-medium text-foreground"}>{value}</dd>
    </div>
  );
}

function InvoiceDialog({
  id, onClose, onDownload,
}: {
  id: string | null; onClose: () => void; onDownload: (id: string) => void;
}) {
  const query = useTenantInvoice(id ?? "");
  const invoice = query.data?.data;
  const payment = invoice ? lastPayment(invoice) : undefined;
  const renewal = invoice?.kind === "renewal";
  const sameDay = invoice && invoice.issueDate.slice(
    0,
    10,
  ) === invoice.dueDate.slice(
    0,
    10,
  );

  return (
    <Dialog
      open={!!id}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="space-y-1.5">
          <DialogTitle className="flex items-center gap-3">
            {invoice ? invoice.number : "Invoice"}
            {invoice && <InvoiceStatus invoice={invoice} />}
          </DialogTitle>
          {invoice && (
            <DialogDescription>
              {sameDay
                ? `Issued and due ${formatLongDate(invoice.issueDate)}`
                : `Issued ${formatLongDate(invoice.issueDate)} · Due ${formatLongDate(invoice.dueDate)}`}
            </DialogDescription>
          )}
        </DialogHeader>
        {query.isLoading && <DialogSkeleton />}
        {query.isError && (
          <SectionError
            message="Could not load this invoice."
            onRetry={() => query.refetch()}
          />
        )}
        {invoice && (
          <>
            <div className="rounded-xl border border-border/60">
              <ul className="divide-y divide-border/60">
                {invoice.lines.map(line => (
                  <li
                    key={`${line.kind}-${line.name}`}
                    className="flex items-start justify-between gap-4 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">
                        {lineTitle(
                          line,
                          renewal,
                        )}
                      </p>
                      {lineNote(line) && <p className="mt-0.5 text-xs text-muted-foreground">{lineNote(line)}</p>}
                    </div>
                    <p className="shrink-0 font-medium text-foreground">{ngn(line.lineTotalNgn)}</p>
                  </li>
                ))}
              </ul>
              <dl className="space-y-2 border-t border-border/60 bg-muted/20 px-4 py-3 text-sm">
                {invoice.discountNgn > 0 && (
                  <TotalRow
                    label="Discount"
                    value={`- ${ngn(invoice.discountNgn)}`}
                  />
                )}
                {(invoice.taxNgn > 0 || invoice.discountNgn > 0) && (
                  <TotalRow
                    label="Subtotal"
                    value={ngn(invoice.subtotalNgn)}
                  />
                )}
                {invoice.taxNgn > 0 && (
                  <TotalRow
                    label={`VAT (${taxRateLabel(invoice.taxRateBp)}%)`}
                    value={ngn(invoice.taxNgn)}
                  />
                )}
                <TotalRow
                  label="Total"
                  value={ngn(invoice.totalNgn)}
                  strong
                />
              </dl>
            </div>
            {payment && (
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <span>
                  {`Paid ${ngn(payment.amountNgn)} by ${methodLabel(payment.method).toLowerCase()} on ${formatLongDate(payment.paidAt!)}`}
                  <span className="block text-xs">{`Reference ${shortReference(payment.reference)}`}</span>
                </span>
              </p>
            )}
            <DialogFooter>
              <Button
                onClick={() => onDownload(invoice.id)}
                className="w-full rounded-xl sm:w-auto"
              >
                <Download className="mr-1.5 h-4 w-4" />
                Download invoice
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

const COLUMNS = 9;

export function BillingInvoicesTab() {
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState("all");
  const [
    page,
    setPage,
  ] = useState(1);
  const [
    selectedId,
    setSelectedId,
  ] = useState<string | null>(null);
  const q = useDebouncedValue(search.trim());

  // ponytail: the server's "pending" means nothing paid yet, so an older part-paid invoice shows
  // as Pending but only lists under All statuses.
  const invoices = useTenantInvoices({
    params: {
      status: status as TenantInvoiceFilter, q: q || undefined, page, pageSize: BILLING_PAGE_SIZE,
    },
  });
  const {
    download, busyId,
  } = useBillingDownload(
    id => queryClient.fetchQuery(getTenantInvoiceQueryOptions(id)).then(r => r.data),
    invoiceDocument,
  );
  const list = invoices.data?.data;
  const rows = list?.items ?? [];

  return (
    <div className={BILLING_CARD}>
      <div className="flex flex-col p-6 pb-4 space-y-4">
        <div>
          <h3 className={BILLING_CARD_TITLE}>Invoice History</h3>
          <p className="text-sm text-muted-foreground mt-1.5">{BILLING_CARD_SUBTITLE}</p>
          <p className="text-sm text-muted-foreground mt-1">Invoices are issued automatically by the platform for each billing period and approved request.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by invoice number..."
              className="pl-9 rounded-xl"
            />
          </div>
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-10 px-3.5 w-full sm:w-52 rounded-xl">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {Object.entries(INVOICE_STATUS_LABEL).map(([
                k,
                v,
              ]) => (
                <SelectItem
                  key={k}
                  value={k}
                >
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="p-6 pt-0">
        <div className="rounded-2xl border border-border overflow-x-auto">
          <Table className={BILLING_TABLE}>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice Number</TableHead>
                <TableHead>Subscription Plan</TableHead>
                <TableHead>Devices Requested</TableHead>
                <TableHead>Installation</TableHead>
                <TableHead>Total Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableStateRows
                colSpan={COLUMNS}
                isLoading={invoices.isLoading}
                isError={invoices.isError}
                errorMessage="Could not load your invoices."
                onRetry={() => invoices.refetch()}
                isEmpty={rows.length === 0}
                emptyMessage="No invoices match your filters."
              />
              {!invoices.isLoading && !invoices.isError && rows.map(inv => (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium whitespace-nowrap">{inv.number}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    <PlanPill name={planRowLabel(inv.planName)} />
                  </TableCell>
                  <TableCell className="font-medium tabular-nums">{inv.deviceCount || "-"}</TableCell>
                  {/* ponytail: the invoices list carries no installation amount (needs installationNgn on GET /auth/billing/invoices). */}
                  <TableCell className="tabular-nums">-</TableCell>
                  <TableCell className="font-medium tabular-nums">{ngn(inv.totalNgn)}</TableCell>
                  <TableCell>
                    <InvoiceStatus invoice={inv} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(inv.issueDate)}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(inv.dueDate)}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <RowActions
                      onView={() => setSelectedId(inv.id)}
                      viewLabel="View Invoice"
                      viewAria={`View invoice ${inv.number}`}
                      onDownload={() => download(inv.id)}
                      downloadAria={`Download invoice ${inv.number}`}
                      downloadDisabled={busyId === inv.id}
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

      <InvoiceDialog
        id={selectedId}
        onClose={() => setSelectedId(null)}
        onDownload={download}
      />
    </div>
  );
}
