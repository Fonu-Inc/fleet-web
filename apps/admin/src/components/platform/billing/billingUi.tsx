import type {
  InvoiceStatus,
  PaymentStatus,
  PlanView,
} from "@truckmoov/api/billing";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type {
  StatusMeta,
  Tone,
} from "./billingFormat";
import { cn } from "@/lib/utils";
import {
  ACTIVE_STATUS,
  DRAFT_STATUS,
  INACTIVE_STATUS,
  invoiceIsPaid,
  paidMeta,
  PAYMENT_STATUS,
} from "./billingFormat";

// Billing tabs mirror the design app's markup class-for-class, so the card shell
// and badges below are plain elements: the shared Card/Badge carry other bases.

export function BillingCard({ children }: { children: ReactNode }) {
  return <div className="surface-sleek text-card-foreground rounded-2xl">{children}</div>;
}

export function BillingCardHeader({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="p-6 pb-4 flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
      <div className="min-w-0">
        <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
          <Icon className="h-4 w-4 text-primary" />
          {title}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function BillingCardBody({ children }: { children: ReactNode }) {
  return <div className="p-6 pt-0 space-y-4">{children}</div>;
}

/** Select trigger classes the design app uses (shared trigger is h-9 px-3). */
export const FILTER_TRIGGER = "h-10 px-3.5 rounded-xl";

const BADGE_BASE = "inline-flex items-center border transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 rounded-full px-2.5 py-0.5 text-xs font-medium";

const TONE_CLASS: Record<Tone, string> = {
  success: "bg-success/10 text-success border-success/20",
  warning: "bg-warning/10 text-warning border-warning/20",
  destructive: "bg-destructive/10 text-destructive border-destructive/20",
  muted: "bg-muted text-muted-foreground border-transparent",
  info: "bg-info/10 text-info border-info/20",
  primary: "bg-primary/10 text-primary border-primary/20",
};

export function StatusBadge({
  meta, className,
}: {
  meta: StatusMeta; className?: string;
}) {
  return (
    <div className={cn(
      BADGE_BASE,
      TONE_CLASS[meta.tone],
      className,
    )}
    >
      {meta.label}
    </div>
  );
}

/** The design's plan chip in the billing tables; a muted "-" when there is no plan. */
export function PlanChip({ name }: { name: string | null | undefined }) {
  if (!name)
    return <span className="text-muted-foreground">-</span>;
  return (
    // whitespace-nowrap: the design app's chips hold short plan codes; ours get
    // the plan's full name from the API, which would otherwise wrap.
    <div className={cn(
      BADGE_BASE,
      TONE_CLASS.primary,
      "whitespace-nowrap",
    )}
    >
      {name}
    </div>
  );
}

export function PaymentCompleteBadge({ complete }: { complete: boolean }) {
  return <StatusBadge meta={paidMeta(complete)} />;
}

export function PlanStatusBadge({ plan }: { plan: Pick<PlanView, "isActive" | "isDraft"> }) {
  return <StatusBadge meta={plan.isDraft ? DRAFT_STATUS : plan.isActive ? ACTIVE_STATUS : INACTIVE_STATUS} />;
}

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return <StatusBadge meta={paidMeta(invoiceIsPaid(status))} />;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <StatusBadge meta={PAYMENT_STATUS[status]} />;
}
