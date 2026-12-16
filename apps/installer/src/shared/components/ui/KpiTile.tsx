import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ICON_TONE = {
  default: "text-primary",
  success: "text-success",
  warning: "text-warning",
  danger: "text-warning",
} as const;

/** The design app's KPI tile (`StatCard`): icon well, small label, display-font value. */
export function KpiTile({
  title, value, icon: Icon, variant = "default", className,
}: {
  title: string;
  value: string | number;
  icon: LucideIcon;
  variant?: keyof typeof ICON_TONE;
  className?: string;
}) {
  return (
    <div className={cn(
      "kpi-modern relative overflow-hidden rounded-2xl p-4 sm:p-5",
      className,
    )}
    >
      <div className="flex items-start gap-3 sm:gap-4">
        <div className={cn(
          "kpi-icon flex h-10 w-10 items-center justify-center rounded-xl shrink-0",
          ICON_TONE[variant],
        )}
        >
          <Icon
            className="h-[18px] w-[18px]"
            strokeWidth={1.75}
          />
        </div>
        <div className="space-y-1.5 min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <p className="break-words font-display text-xl font-semibold tabular-nums text-foreground">{value}</p>
        </div>
      </div>
    </div>
  );
}
