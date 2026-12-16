import type { LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/shadcn/skeleton";
import { cn } from "@/lib/utils";

type StatCardProps = {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon: LucideIcon;
  variant?: "default" | "success" | "warning" | "danger";
  className?: string;
  loading?: boolean;
};

export function StatCard({
  title,
  value,
  change,
  changeLabel,
  icon: Icon,
  variant = "default",
  className,
  loading = false,
}: StatCardProps) {
  // The design's KPI tile: a flat `kpi-modern` card, only the icon takes the variant colour.
  const iconStyles = {
    default: "text-primary",
    success: "text-success",
    warning: "text-warning",
    danger: "text-warning",
  };

  return (
    <div className={cn(
      "kpi-modern relative overflow-hidden rounded-2xl p-4 sm:p-5",
      className,
    )}
    >
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:gap-4">
        <div className={cn(
          "kpi-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
          iconStyles[variant],
        )}
        >
          <Icon
            className="h-[18px] w-[18px]"
            strokeWidth={1.75}
          />
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-xs font-medium leading-tight text-muted-foreground">{title}</p>
          {loading
            ? <Skeleton className="h-7 w-20" />
            : <p className="break-words font-display text-xl font-semibold tabular-nums text-foreground">{value}</p>}
          {change !== undefined && !loading && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold",
                  change >= 0
                    ? "bg-success/10 text-success"
                    : "bg-destructive/10 text-destructive",
                )}
              >
                {change >= 0 ? "+" : ""}
                {change}
                %
              </span>
              {changeLabel && (
                <span className="text-xs text-muted-foreground">{changeLabel}</span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
