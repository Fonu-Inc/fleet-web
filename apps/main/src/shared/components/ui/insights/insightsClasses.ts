// Class strings copied verbatim from the design app's Vehicle / Driver Insights tabs.
export const CARD_HEADER_CLASS = "flex flex-col space-y-1.5 p-6 pb-4";
export const CARD_TITLE_CLASS = "text-base font-semibold leading-none tracking-tight text-foreground font-display";
export const CARD_DESCRIPTION_CLASS = "text-sm text-muted-foreground";
export const CARD_CONTENT_CLASS = "p-6 pt-0";
export const SELECT_TRIGGER_CLASS = "px-3.5 rounded-xl transition-colors duration-150 h-9";
export const CARD_CLASS = "rounded-2xl surface-sleek text-card-foreground";
export const TR_CLASS = "border-b transition-colors data-[state=selected]:bg-muted hover:bg-muted/50";
export const TH_CLASS = "h-12 px-4 text-left align-middle font-medium text-muted-foreground [&:has([role=checkbox])]:pr-0";
export const TD_CLASS = "p-4 align-middle [&:has([role=checkbox])]:pr-0";
export const ROW_BUTTON_CLASS = "inline-flex items-center justify-center whitespace-nowrap font-semibold tracking-[-0.01em] ring-offset-background transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-secondary hover:text-foreground h-8 rounded-lg px-3 text-xs gap-2";
const TREND_BADGE_BASE = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 shadow-none";
export const TREND_BADGE_CLASS = {
  improving: `${TREND_BADGE_BASE} border-success/20 bg-success/10 text-success hover:bg-success/10 dark:border-success/20 dark:bg-success/10 dark:text-success`,
  stable: `${TREND_BADGE_BASE} border-muted-foreground/20 bg-muted-foreground/10 text-muted-foreground hover:bg-muted-foreground/10 dark:border-muted-foreground/20 dark:bg-muted-foreground/10 dark:text-muted-foreground`,
  declining: `${TREND_BADGE_BASE} border-destructive/20 bg-destructive/10 text-destructive hover:bg-destructive/10 dark:border-destructive/20 dark:bg-destructive/10 dark:text-destructive`,
};
export const INSIGHT_ROW_CLASS = "flex items-start gap-3 rounded-xl border border-border/60 p-3";

export const KPI_TONE = {
  default: "text-primary",
  success: "text-success",
  warning: "text-warning",
};
