import type { LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/shadcn/skeleton";
import { cn } from "@/lib/utils";

export type KpiTone = "default" | "success" | "warning" | "destructive";

const TONE_ICON: Record<KpiTone, string> = {
  default: "text-primary",
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
};

/**
 * The design app's compact KPI tile (`kpi-modern`): a tinted icon well, a small
 * label over a display figure, and an optional month-on-month change chip.
 */
export function KpiTile({
  label,
  value,
  icon: Icon,
  tone = "default",
  change,
  changeLabel,
  loading = false,
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone?: KpiTone;
  /** Null or undefined hides the chip (no previous-period base). */
  change?: number | null;
  changeLabel?: string;
  loading?: boolean;
}) {
  return (
    <div className="kpi-modern relative overflow-hidden rounded-2xl p-4 sm:p-5">
      <div className="flex items-start gap-3 sm:gap-4">
        <div className={cn(
          "kpi-icon flex h-10 w-10 items-center justify-center rounded-xl shrink-0",
          TONE_ICON[tone],
        )}
        >
          <Icon
            className="h-[18px] w-[18px]"
            strokeWidth={1.75}
          />
        </div>
        <div className="space-y-1.5 min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          {loading
            ? <Skeleton className="h-7 w-16" />
            : <p className="break-words font-display text-xl font-semibold tabular-nums text-foreground">{value}</p>}
          {change != null && !loading && (
            <div className="flex items-center gap-1.5 pt-1">
              <span className={cn(
                "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold",
                change >= 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
              )}
              >
                {`${change >= 0 ? "+" : ""}${change}%`}
              </span>
              {changeLabel && <span className="text-xs text-muted-foreground">{changeLabel}</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
