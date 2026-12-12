import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router";
import { Button } from "@/components/shadcn/button";
import { Skeleton } from "@/components/shadcn/skeleton";
import { cn } from "@/lib/utils";
import {
  clearSectionError, reportSectionError,
} from "../../lib/sectionErrors";

/**
 * The design app's card shell. Plain element on purpose: the shared `Card`
 * adds `border-border bg-card shadow-enterprise`, which override the softer
 * `surface-sleek` border and shadow the reference renders.
 */
export function SleekCard({
  className, children,
}: {
  className?: string; children: ReactNode;
}) {
  return (
    <div className={cn(
      "rounded-2xl surface-sleek text-card-foreground",
      className,
    )}
    >
      {children}
    </div>
  );
}

/** Header of every titled overview card: stacks on mobile, a row from `sm`. */
export const SLEEK_HEADER = "p-6 pb-4 flex flex-col items-start justify-between gap-3 space-y-0 sm:flex-row sm:flex-wrap";

/** Card title (`CardTitle` adds `leading-none`, which the reference doesn't). */
export const SLEEK_TITLE = "font-semibold tracking-tight text-foreground font-display text-base";

/** A vehicle as the overview rows show it: make and model first, registration beneath. */
export type VehicleLabel = {
  plate: string;
  /** "Toyota Hilux"; the plate when the vehicle has no make or model. */
  name: string;
};

/** Shown where no endpoint returns the data yet. */
export const NO_ENDPOINT = "-";

type QueryStatus = {
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  isEmpty?: boolean;
  emptyText?: string;
};

/**
 * The overview's titled list card: tinted icon tile, title with a muted count,
 * a "View …" link, then rows. Carries the loading / error / empty states so
 * each section's own query can fail on its own without blanking the page.
 */
export function DashboardListCard({
  icon: Icon,
  tint,
  title,
  count,
  description,
  actionLabel,
  actionHref,
  status,
  children,
}: {
  icon: LucideIcon;
  /** Tile classes, e.g. `bg-destructive/10 text-destructive`. */
  tint: string;
  title: string;
  count?: number | string;
  description: string;
  actionLabel: string;
  actionHref: string;
  status: QueryStatus;
  children: ReactNode;
}) {
  const failed = !status.isLoading && !!status.isError;
  const retry = status.onRetry;
  useEffect(
    () => {
      if (!failed)
        return;
      reportSectionError(
        title,
        retry ?? (() => {}),
      );
      return () => clearSectionError(title);
    },
    [
      failed,
      retry,
      title,
    ],
  );

  return (
    <SleekCard className="flex min-w-0 flex-col">
      <div className={SLEEK_HEADER}>
        <div className="flex items-center gap-3 min-w-0">
          <div className={cn(
            "h-10 w-10 rounded-lg flex items-center justify-center shrink-0",
            tint,
          )}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className={SLEEK_TITLE}>
              {title}
              {count !== undefined && (
                <>
                  {" "}
                  <span className="text-muted-foreground font-normal">{`(${count})`}</span>
                </>
              )}
            </h3>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
        <Button
          asChild
          variant="outline"
          size="sm"
        >
          <Link to={actionHref}>
            {actionLabel}
            <ArrowRight className="h-3.5 w-3.5 ml-1" />
          </Link>
        </Button>
      </div>
      <div className="p-6 pt-0 space-y-2 flex-1">
        {status.isLoading
          ? Array.from({ length: 3 }).map((_, i) => (
              <Skeleton
                key={i}
                className="h-[62px] w-full rounded-lg"
              />
            ))
          : status.isError
            ? <p className="py-6 text-center text-sm text-muted-foreground">-</p>
            : status.isEmpty
              ? <p className="py-6 text-center text-sm text-muted-foreground">{status.emptyText}</p>
              : children}
      </div>
    </SleekCard>
  );
}

/** The design app's row icon tile (`B7`): a primary-tinted square around a small icon. */
export function RowIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
      <Icon className="h-4 w-4 text-primary" />
    </div>
  );
}

/**
 * One bordered row (the design app's `NT`): an optional visual (icon tile or driver
 * portrait), title + muted subtitle, and a `right` slot.
 */
export function DashboardListRow({
  visual,
  title,
  subtitle,
  right,
}: {
  visual?: ReactNode;
  title: ReactNode;
  subtitle: ReactNode;
  right: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center">
      <div className="flex items-center gap-3 min-w-0 max-w-full">
        {visual}
        <div className="min-w-0">
          <p className="text-sm font-medium break-words sm:truncate">{title}</p>
          <p className="text-xs text-muted-foreground break-words sm:truncate">{subtitle}</p>
        </div>
      </div>
      <div className="shrink-0">{right}</div>
    </div>
  );
}

/** The outline pill the reference uses for row status ("In 2 days", "Active", …). */
export function RowPill({
  className, children,
}: {
  className: string; children: ReactNode;
}) {
  return (
    <div className={cn(
      "inline-flex items-center border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 rounded-full",
      className,
    )}
    >
      {children}
    </div>
  );
}
