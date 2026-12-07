import type {
  ElementType, ReactNode,
} from "react";
import type { InsightItem } from "@/shared/utils/insights";
import { cn } from "@/lib/utils";
import {
  CARD_CONTENT_CLASS, CARD_DESCRIPTION_CLASS, CARD_HEADER_CLASS, CARD_TITLE_CLASS,
  INSIGHT_ROW_CLASS,
  KPI_TONE,
} from "@/shared/components/ui/insights/insightsClasses";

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
  title, value, icon: Icon, tone = "default",
}: {
  title: string;
  value: string;
  icon: ElementType;
  tone?: keyof typeof KPI_TONE;
}) {
  return (
    <div className="kpi-modern relative overflow-hidden rounded-2xl p-5">
      <div className="flex items-start gap-4">
        <div className={cn(
          "kpi-icon flex h-10 w-10 items-center justify-center rounded-xl shrink-0",
          KPI_TONE[tone],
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
