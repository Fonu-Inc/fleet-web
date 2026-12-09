import type {
  InvoiceStatus,
  PaymentStatus,
} from "@truckmoov/api/billing";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type {
  StatusMeta,
  Tone,
} from "./billingFormat";
import { CreditCard } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  INVOICE_STATUS,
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
  subtitle,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  description: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="p-6 pb-4 flex flex-row items-start justify-between gap-3 space-y-0">
      <div>
        <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
          <Icon className="h-4 w-4 text-primary" />
          {title}
        </h3>
        <p className="text-sm text-muted-foreground mt-1.5">{subtitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function BillingCardBody({ children }: { children: ReactNode }) {
  return <div className="p-6 pt-0 space-y-4">{children}</div>;
}

/** Installation / Delivery price card: title, two muted lines, then the form. */
export function PriceCardFrame({
  icon: Icon, title, subtitle, description, children,
}: {
  icon: LucideIcon; title: string; subtitle: string; description: ReactNode; children: ReactNode;
}) {
  return (
    <BillingCard>
      <div className="flex flex-col p-6 pb-4 space-y-1">
        <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
          <Icon className="h-4 w-4 text-primary" />
          {title}
        </h3>
        <p className="text-sm text-muted-foreground mt-1.5">{subtitle}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <BillingCardBody>{children}</BillingCardBody>
    </BillingCard>
  );
}

/** Select trigger classes the design app uses (shared trigger is h-9 px-3). */
/** The design's first-column cell: a credit-card icon tile before the row's name. */
export function RowIcon({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        aria-hidden="true"
      >
        <CreditCard className="h-5 w-5" />
      </span>
      {children}
    </div>
  );
}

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

function StatusBadge({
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

export function ProductChip({ children }: { children: ReactNode }) {
  return (
    // whitespace-nowrap: the design app's chips hold short plan codes; ours get
    // the plan's full name from the API, which would otherwise wrap.
    <div className={cn(
      BADGE_BASE,
      TONE_CLASS.primary,
      "whitespace-nowrap",
    )}
    >
      {children}
    </div>
  );
}

export function PaymentCompleteBadge({ complete }: { complete: boolean }) {
  return (
    <StatusBadge
      meta={complete
        ? {
            label: "Payment Completed", tone: "success",
          }
        : {
            label: "Payment Incomplete", tone: "warning",
          }}
    />
  );
}

const PLAN_STATUS: Record<"active" | "inactive", StatusMeta> = {
  active: {
    label: "Active", tone: "success",
  },
  inactive: {
    label: "Inactive", tone: "muted",
  },
};

export function PlanStatusBadge({ isActive }: { isActive: boolean }) {
  return <StatusBadge meta={PLAN_STATUS[isActive ? "active" : "inactive"]} />;
}

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return <StatusBadge meta={INVOICE_STATUS[status]} />;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <StatusBadge meta={PAYMENT_STATUS[status]} />;
}
