import type {
  ElementType, ReactNode,
} from "react";
import type { InsightItem } from "@/features/fleet/utils/vehicleInsights";
import { cn } from "@/lib/utils";

// Class strings copied verbatim from the design app's Vehicle Insights tab.
export const CARD_HEADER_CLASS = "flex flex-col space-y-1.5 p-6 pb-4";
export const CARD_TITLE_CLASS = "text-base font-semibold leading-none tracking-tight text-foreground font-display";
export const CARD_DESCRIPTION_CLASS = "text-sm text-muted-foreground";
export const CARD_CONTENT_CLASS = "p-6 pt-0";
export const SELECT_TRIGGER_CLASS = "px-3.5 rounded-xl transition-colors duration-150 h-9";

/** The design app's Card, with its header. */
export function InsightCard({
  title, description, className, contentClassName, children,
}: {
  title: ReactNode;
  description: ReactNode;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn(
      "rounded-2xl surface-sleek text-card-foreground",
      className,
    )}
    >
      <div className={CARD_HEADER_CLASS}>
        <h3 className={CARD_TITLE_CLASS}>{title}</h3>
        <p className={CARD_DESCRIPTION_CLASS}>{description}</p>
      </div>
      <div className={cn(
        CARD_CONTENT_CLASS,
        contentClassName,
      )}
      >
        {children}
      </div>
    </div>
  );
}

/** The design app's KPI tile (`kpi-modern`). */
export function InsightKpi({
  title, value, icon: Icon, warning = false,
}: {
  title: string;
  value: string;
  icon: ElementType;
  warning?: boolean;
}) {
  return (
    <div className="kpi-modern relative overflow-hidden rounded-2xl p-5">
      <div className="flex items-start gap-4">
        <div className={cn(
          "kpi-icon flex h-10 w-10 items-center justify-center rounded-xl shrink-0",
          warning ? "text-warning" : "text-primary",
        )}
        >
          <Icon
            className="h-[18px] w-[18px]"
            strokeWidth={1.75}
          />
        </div>
        <div className="space-y-1.5 min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <p className="truncate font-display text-xl font-semibold tabular-nums text-foreground">{value}</p>
        </div>
      </div>
    </div>
  );
}

export const INSIGHT_ROW_CLASS = "flex items-start gap-3 rounded-xl border border-border/60 p-3";

/** A highlight's icon chip and text; the caller supplies the row element. */
export function InsightRowBody({
  item, icon: Icon, tone,
}: {
  item: InsightItem;
  icon: ElementType;
  tone: string;
}) {
  return (
    <>
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{item.title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{item.detail}</p>
      </div>
    </>
  );
}

/** A list of highlights, or the empty line. */
export function InsightList({
  items, empty, icon, tone,
}: {
  items: InsightItem[];
  empty: string;
  icon: ElementType;
  tone: string;
}) {
  if (items.length === 0)
    return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-3">
      {items.map(item => (
        <li
          key={item.id}
          className={INSIGHT_ROW_CLASS}
        >
          <InsightRowBody
            item={item}
            icon={icon}
            tone={tone}
          />
        </li>
      ))}
    </ul>
  );
}
