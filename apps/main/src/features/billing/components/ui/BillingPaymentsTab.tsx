import type {
  TenantPayment, TenantPaymentStatus,
} from "@truckmoov/api/billing";
import {
  getTenantPaymentQueryOptions, useTenantPayment, useTenantPayments,
} from "@truckmoov/api/billing";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  Download, Search,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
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
import {
  loadBilledTo, receiptDocument,
} from "../../utils/billingDocuments";
import {
  downloadDocument, formatDate, formatLongDate, methodLabel, ngn, PAYMENT_STATUS_LABEL, planRowLabel, toneForStatus,
} from "../../utils/billingHelpers";
import {
  BILLING_CARD, BILLING_CARD_SUBTITLE, BILLING_CARD_TITLE, BILLING_PAGE_SIZE, BILLING_TABLE, ChargeSummary, DetailTile, DialogSkeleton, PlanPill,
  RowActions, SectionError, StatusPill, TableStateRows,
} from "../../utils/billingShared";

function PaymentStatus({ status }: { status: TenantPaymentStatus }) {
  return (
    <StatusPill
      label={PAYMENT_STATUS_LABEL[status]}
      tone={toneForStatus(status)}
    />
  );
}

async function downloadReceipt(p: TenantPayment) {
  const [
    detail,
    billedTo,
  ] = await Promise.all([
    queryClient.fetchQuery(getTenantPaymentQueryOptions(p.id)).then(r => r.data).catch(() => p),
    loadBilledTo(),
  ]);
  await downloadDocument(receiptDocument(
    detail,
    billedTo,
  ));
}

function receipt(p: TenantPayment) {
  downloadReceipt(p).catch(() => toast.error("Could not prepare the download. Try again."));
}

function PaymentDialog({
  payment, onClose,
}: {
  payment: TenantPayment | null; onClose: () => void;
}) {
  const query = useTenantPayment(payment?.id ?? "");
  const detail = query.data?.data;
  const lines = detail?.relatedQuotation?.lines ?? detail?.relatedInvoice?.lines ?? [];

  return (
    <Dialog
      open={!!payment}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent
        aria-describedby={undefined}
        className="max-w-2xl"
      >
        {payment && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                {payment.reference}
                <PaymentStatus status={payment.status} />
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              <DetailTile
                compact
                label="Amount"
                value={ngn(payment.amountNgn)}
              />
              <DetailTile
                compact
                label="Payment date"
                value={formatLongDate(payment.date)}
              />
              <DetailTile
                compact
                label="Method"
                value={methodLabel(payment.method)}
              />
              <DetailTile
                compact
                label="Linked quotation"
                value={payment.quotationNumber ?? "-"}
              />
            </div>
            {query.isLoading && <DialogSkeleton />}
            {query.isError && (
              <SectionError
                message="Could not load the charge summary."
                onRetry={() => query.refetch()}
              />
            )}
            {lines.length > 0 && (
              <ChargeSummary
                lines={lines}
                deviceCount={payment.deviceCount}
                totalNgn={payment.amountNgn}
                paid={payment.status === "successful"}
              />
            )}
            {payment.status === "successful" && (
              <DialogFooter>
                <Button
                  onClick={() => receipt(payment)}
                  className="rounded-xl"
                >
                  <Download className="mr-1.5 h-4 w-4" />
                  {" Download Receipt"}
                </Button>
              </DialogFooter>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

const COLUMNS = 9;

export function BillingPaymentsTab() {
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
    selected,
    setSelected,
  ] = useState<TenantPayment | null>(null);
  const q = useDebouncedValue(search.trim());

  const payments = useTenantPayments({
    params: {
      status: status === "all" ? undefined : status as TenantPaymentStatus,
      q: q || undefined,
      page,
      pageSize: BILLING_PAGE_SIZE,
    },
  });
  const list = payments.data?.data;
  const rows = list?.items ?? [];

  return (
    <div className={BILLING_CARD}>
      <div className="flex flex-col p-6 pb-4 space-y-4">
        <div>
          <h3 className={BILLING_CARD_TITLE}>Payments History</h3>
          <p className="text-sm text-muted-foreground mt-1.5">{BILLING_CARD_SUBTITLE}</p>
          <p className="text-sm text-muted-foreground mt-1">Every payment made by your organization and what it settled.</p>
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
              placeholder="Search payment reference, invoice or quotation"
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
            <SelectTrigger className="h-10 px-3.5 w-full sm:w-48 rounded-xl">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {Object.entries(PAYMENT_STATUS_LABEL).map(([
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
                <TableHead>Payment Reference</TableHead>
                <TableHead>Subscription Plan</TableHead>
                <TableHead>Linked Quotation</TableHead>
                <TableHead>Devices Requested</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableStateRows
                colSpan={COLUMNS}
                isLoading={payments.isLoading}
                isError={payments.isError}
                errorMessage="Could not load your payments."
                onRetry={() => payments.refetch()}
                isEmpty={rows.length === 0}
                emptyMessage="No payments match your filters."
              />
              {!payments.isLoading && !payments.isError && rows.map(p => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium whitespace-nowrap">{p.reference}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    <PlanPill name={planRowLabel(p.planName)} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.quotationNumber ?? "-"}</TableCell>
                  <TableCell className="font-medium tabular-nums">{p.deviceCount || "-"}</TableCell>
                  <TableCell className="font-medium tabular-nums">{ngn(p.amountNgn)}</TableCell>
                  <TableCell>{methodLabel(p.method)}</TableCell>
                  <TableCell>
                    <PaymentStatus status={p.status} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(p.date)}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <RowActions
                      onView={() => setSelected(p)}
                      viewAria={`View payment ${p.reference}`}
                      onDownload={p.status === "successful" ? () => receipt(p) : undefined}
                      downloadLabel="Receipt"
                      downloadAria={`Download receipt ${p.reference}`}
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

      <PaymentDialog
        payment={selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
