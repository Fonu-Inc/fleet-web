import type { PlatformCostReconciliation } from "@truckmoov/api/auth/platform-usage";
import {
  formatKobo,
  formatMonth,
  formatUnits,
  kindLabel,
  NONE,
  UNIT_COST_DIGITS,
} from "@/features/platform-costs/utils/platformCostsFormat";

export function ReconciliationSummary({ reconciliation: r }: { reconciliation: PlatformCostReconciliation }) {
  const items = [
    {
      label: "Effective unit cost", value: r.effectiveUnitCostKobo == null ? NONE : `${formatKobo(
        r.effectiveUnitCostKobo,
        UNIT_COST_DIGITS,
      )} per ${r.unitName}`,
    },
    {
      label: "Invoice total", value: formatKobo(r.invoiceTotalKobo),
    },
    {
      label: "Units logged", value: formatUnits(
        r.unitsLogged,
        r.unitName,
      ),
    },
    {
      label: "Units billed", value: formatUnits(
        r.billedUnits,
        r.unitName,
      ),
    },
    {
      label: "Gap (logged vs billed)", value: formatUnits(
        r.gapUnits,
        r.unitName,
      ),
    },
  ];
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {`${r.provider} · ${kindLabel(r.costKind)} · ${formatMonth(r.month)}`}
      </p>
      <dl className="grid gap-3 sm:grid-cols-2">
        {items.map(i => (
          <div
            key={i.label}
            className="rounded-xl border border-border/60 p-3"
          >
            <dt className="text-xs text-muted-foreground">{i.label}</dt>
            <dd className={`mt-1 font-semibold ${i.label.startsWith("Gap") && r.gapUnits ? "text-warning" : ""}`}>{i.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
