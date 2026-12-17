import type { BillingLine } from "@truckmoov/api/billing";
import {
  AlertCircle, Download, Eye, ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  TableCell, TableRow,
} from "@/components/shadcn/table";
import { cn } from "@/lib/utils";
import {
  ngn, planBaseName, planLineLabel, planLineOf, taxRateLabel, TONE,
} from "./billingHelpers";

/**
 * The design app's billing pill: its Badge base with `rounded-full font-medium`
 * and a tone. A plain div because the shared Badge base is `rounded-md px-2`.
 */
export function StatusPill({
  label, tone,
}: {
  label: string; tone: keyof typeof TONE;
}) {
  return (
    <div className={cn(
      "inline-flex items-center border px-2.5 py-0.5 text-xs transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 rounded-full font-medium",
      TONE[tone],
    )}
    >
      {label}
    </div>
  );
}

/** The design app's billing card surface (its Card base + `surface-sleek rounded-2xl`). */
export const BILLING_CARD = "surface-sleek text-card-foreground surface-sleek rounded-2xl";

/** The design app's billing CardTitle. */
/** The design's automatic description under a billing card's title. */
export const BILLING_CARD_SUBTITLE = "Account charges, billing records, and payment information.";
export const BILLING_CARD_TITLE = "text-base font-semibold leading-none tracking-tight text-foreground font-display";

/** The design app's billing `<Table>` className: one line per cell, scrolls sideways. */
export const BILLING_TABLE = "min-w-max table-auto whitespace-nowrap [&_th]:whitespace-nowrap";

/** Server page size for the billing tables; the pager stays hidden until a list outgrows it. */
export const BILLING_PAGE_SIZE = 25;

/**
 * Loading / error / empty rows for the billing tables, so the table chrome
 * stays the design app's while there are no data rows. Renders nothing once
 * there are rows to show.
 */
export function TableStateRows({
  colSpan, isLoading, isError, errorMessage, onRetry, isEmpty, emptyMessage,
}: {
  colSpan: number;
  isLoading: boolean;
  isError: boolean;
  errorMessage: string;
  onRetry: () => void;
  isEmpty: boolean;
  emptyMessage: string;
}) {
  if (isLoading) {
    return [
      "a",
      "b",
      "c",
      "d",
      "e",
    ].map(row => (
      <TableRow key={row}>
        {Array.from(
          { length: colSpan },
          (_, j) => `${row}${j}`,
        ).map(cell => (
          <TableCell key={cell}>
            <Skeleton className="h-4 w-full" />
          </TableCell>
        ))}
      </TableRow>
    ));
  }
  if (isError) {
    return (
      <TableRow>
        <TableCell
          colSpan={colSpan}
          className="text-center py-8"
        >
          <p className="text-destructive">{errorMessage}</p>
          <Button
            variant="link"
            className="mt-1"
            onClick={onRetry}
          >
            Try again
          </Button>
        </TableCell>
      </TableRow>
    );
  }
  if (isEmpty) {
    return (
      <TableRow>
        <TableCell
          colSpan={colSpan}
          className="text-center text-muted-foreground py-8"
        >
          {emptyMessage}
        </TableCell>
      </TableRow>
    );
  }
  return null;
}

/** The design app's row actions: a ghost "View …" and a ghost labelled download. */
export function RowActions({
  onView, viewLabel = "View", viewAria, onDownload, downloadLabel = "Download", downloadAria, downloadDisabled,
}: {
  onView: () => void;
  viewLabel?: string;
  viewAria: string;
  onDownload?: () => void;
  downloadLabel?: string;
  downloadAria?: string;
  downloadDisabled?: boolean;
}) {
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={onView}
        aria-label={viewAria}
      >
        <Eye className="h-4 w-4 mr-1" />
        {` ${viewLabel}`}
      </Button>
      {onDownload && (
        <Button
          variant="ghost"
          size="sm"
          disabled={downloadDisabled}
          onClick={onDownload}
          aria-label={downloadAria}
        >
          <Download className="h-4 w-4 mr-1" />
          {` ${downloadLabel}`}
        </Button>
      )}
    </>
  );
}

/** A plan name as the design's info pill, or a dash. */
export function PlanPill({ name }: { name: string | null | undefined }) {
  return name
    ? (
        <StatusPill
          label={name}
          tone="info"
        />
      )
    : <span className="text-muted-foreground">-</span>;
}

export function LabelValue({
  label, value,
}: {
  label: string; value: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="text-sm font-medium">{value}</div>
    </div>
  );
}

/** The design's bordered detail tile (invoice and payment windows). */
export function DetailTile({
  label, value, note, compact,
}: {
  label: string; value: React.ReactNode; note?: string; compact?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border/60 p-3">
      <p className={cn(
        "uppercase tracking-wide text-muted-foreground",
        compact ? "text-[11px]" : "text-xs",
      )}
      >
        {label}
      </p>
      <p className={cn(
        "mt-1 font-medium",
        !compact && "text-sm",
      )}
      >
        {value}
      </p>
      {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

export function SectionError({
  message, onRetry,
}: {
  message: string; onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm"
    >
      <span className="flex items-center gap-2 text-destructive">
        <AlertCircle className="h-4 w-4" />
        {message}
      </span>
      <Button
        variant="outline"
        size="sm"
        className="rounded-xl"
        onClick={onRetry}
      >
        Try again
      </Button>
    </div>
  );
}

export function DialogSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

export type SummaryTotals = {
  subtotalNgn: number;
  discountNgn: number;
  taxNgn: number;
  taxRateBp: number;
  totalNgn: number;
};

function SummaryRow({
  label, value,
}: {
  label: string; value: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="min-w-0 text-muted-foreground">{label}</dt>
      <dd className="shrink-0 text-right font-medium text-foreground">{value}</dd>
    </div>
  );
}

function sum(lines: BillingLine[]) {
  return lines.reduce(
    (total, l) => total + l.lineTotalNgn,
    0,
  );
}

/**
 * The design's onboarding-style quotation summary (its `mK`): the selected plan and
 * its price, tracking devices, installation and other recorded charges, then
 * discount, subtotal, VAT and grand total. Amounts are the recorded line totals.
 */
export function QuotationSummary({
  lines, totals, deviceCount, renewal, title = "Quotation",
}: {
  lines: BillingLine[];
  totals: SummaryTotals;
  /** Devices on the document, from the row: the API sends no device lines. */
  deviceCount?: number;
  /** An invoice the API marks as a renewal. Inferred from the lines when left out. */
  renewal?: boolean;
  title?: string;
}) {
  const plan = planLineOf(lines);
  const installation = lines.filter(l => l.kind === "installation");
  const other = lines.filter(l => l.kind !== "plan" && l.kind !== "installation");
  const devices = deviceCount ?? plan?.quantity ?? 0;
  const planOnly = renewal ?? (!!plan && !installation.length && !other.length && !deviceCount);

  return (
    <section
      className="rounded-2xl border border-border/70 bg-card/60 p-5 sm:p-6"
      data-testid="onboarding-quotation-summary"
    >
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <div className="mt-4 rounded-xl border border-border/60 bg-muted/20 p-4">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {plan ? "Selected Subscription Plan" : "Subscription Plan"}
        </p>
        {plan
          ? (
              <>
                <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
                  <p className="text-lg font-semibold text-foreground">{planLineLabel(plan)}</p>
                  <p className="text-sm text-muted-foreground">{`License plan price: ${ngn(plan.lineTotalNgn)}`}</p>
                </div>
                <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  {planOnly
                    ? "Subscription renewal: only the subscription plan is charged. Tracking devices and installation are not charged again."
                    : "The license plan covers the platform licence, SIM and data connectivity. Tracking devices and installation are listed separately below."}
                </p>
              </>
            )
          : (
              <>
                <p className="mt-1 text-lg font-semibold text-foreground">Not charged on this quotation</p>
                <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  The existing subscription plan is not charged again. Only the additional items below are included.
                </p>
              </>
            )}
      </div>
      <dl className="mt-4 space-y-2 text-sm">
        {devices > 0 && !planOnly && (
          // ponytail: BillingLine has no device kind or unit price, so the tracking-device
          // charge reads "-" until the quotation/invoice detail sends device lines.
          <SummaryRow
            label={`Tracking devices (${devices})`}
            value="-"
          />
        )}
        {plan && (
          <SummaryRow
            label={`${planBaseName(plan.name)} plan`}
            value={ngn(plan.lineTotalNgn)}
          />
        )}
        {!planOnly && (
          <SummaryRow
            label="Installation"
            value={installation.length ? ngn(sum(installation)) : "-"}
          />
        )}
        {other.map(l => (
          <SummaryRow
            key={`${l.kind}-${l.name}`}
            label={`${l.name}${l.quantity > 1 ? ` (${l.quantity} × ${ngn(l.unitPriceNgn)})` : ""}`}
            value={ngn(l.lineTotalNgn)}
          />
        ))}
        <SummaryRow
          label="Discount"
          value={`- ${ngn(totals.discountNgn)}`}
        />
        <SummaryRow
          label="Subtotal"
          value={ngn(totals.subtotalNgn)}
        />
        <SummaryRow
          label={`VAT (${taxRateLabel(totals.taxRateBp)}%)`}
          value={ngn(totals.taxNgn)}
        />
        <div className="flex items-center justify-between gap-4 border-t border-border/60 pt-3">
          <dt className="text-sm font-semibold text-foreground">Grand Total</dt>
          <dd className="text-lg font-bold text-foreground">{ngn(totals.totalNgn)}</dd>
        </div>
      </dl>
    </section>
  );
}

/**
 * The design's recorded charge summary on a payment (its `tZe`): plan, tracking
 * devices and installation, each separate, then the recorded total.
 */
export function ChargeSummary({
  lines, deviceCount, totalNgn, paid,
}: {
  lines: BillingLine[]; deviceCount: number; totalNgn: number; paid: boolean;
}) {
  const plan = planLineOf(lines);
  const installation = sum(lines.filter(l => l.kind === "installation"));
  const rows: [string, string, string][] = [
    [
      "Subscription plan",
      plan ? planLineLabel(plan) : "Not charged",
      plan ? ngn(plan.lineTotalNgn) : "-",
    ],
    // ponytail: no device lines or device unit price on the payment's documents, so the
    // device charge reads "-" until the API sends them.
    [
      "Tracking devices",
      `${deviceCount} device${deviceCount === 1 ? "" : "s"}`,
      "-",
    ],
    [
      "Installation",
      installation ? "One fee" : "None",
      installation ? ngn(installation) : "-",
    ],
  ];
  return (
    <div
      className="rounded-xl border border-primary/30 bg-primary/5 p-4"
      data-testid="subscription-charge-summary"
    >
      <dl className="divide-y divide-primary/15">
        {rows.map(([
          label,
          detail,
          value,
        ]) => (
          <div
            key={label}
            className="flex items-center justify-between gap-3 py-2 first:pt-0"
          >
            <div className="min-w-0">
              <dt className="text-sm font-medium">{label}</dt>
              <dd className="text-xs text-muted-foreground">{detail}</dd>
            </div>
            <dd className="shrink-0 text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-1 flex items-end justify-between border-t border-primary/20 pt-3">
        <span className="text-sm font-medium">Total amount</span>
        <span className="text-lg font-semibold text-primary">{ngn(totalNgn)}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {plan
          ? `${paid ? "Paid in full. " : ""}The plan runs for ${plan.validityDays ?? 365} days and is priced separately from the devices.`
          : "Additional devices only. Your subscription plan is already paid and is not charged again."}
      </p>
    </div>
  );
}
