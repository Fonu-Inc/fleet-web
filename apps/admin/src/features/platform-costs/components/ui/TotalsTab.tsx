import type { ColumnDef } from "@tanstack/react-table";
import type {
  PlatformUsageFilters,
  PlatformUsageGroupBy,
  PlatformUsageInterval,
  PlatformUsageTotalsRow,
} from "@truckmoov/api/auth/platform-usage";
import { useQuery } from "@tanstack/react-query";
import { getSystemTenantsQueryOptions } from "@truckmoov/api/auth";
import {
  PLATFORM_USAGE_GROUP_BY,
  platformUsageTotalsQueryOptions,
} from "@truckmoov/api/auth/platform-usage";
import {
  ChevronDown, Sigma,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import { DataTable } from "@/components/shadcn/data-table";
import { Label } from "@/components/shadcn/label";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/shadcn/popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Switch } from "@/components/shadcn/switch";
import { UsageFilters } from "@/features/platform-costs/components/ui/UsageFilters";
import {
  cleanFilters,
  formatDay,
  formatKobo,
  formatUnits,
  GROUP_BY_LABEL,
  humanize,
  kindLabel,
  NONE,
  paidFromLabel,
} from "@/features/platform-costs/utils/platformCostsFormat";

const INTERVALS: {
  value: PlatformUsageInterval; label: string;
}[] = [
  {
    value: "day", label: "Day",
  },
  {
    value: "week", label: "Week",
  },
  {
    value: "month", label: "Month",
  },
  {
    value: "none", label: "No interval",
  },
];

function formatPeriod(period: string | null, interval: PlatformUsageInterval) {
  if (!period)
    return "All";
  if (interval === "month") {
    return formatDay(
      period,
      {
        month: "short", year: "numeric",
      },
    );
  }
  const day = formatDay(
    period,
    {
      day: "2-digit", month: "short", year: "numeric",
    },
  );
  return interval === "week" ? `Week of ${day}` : day;
}

export function TotalsTab({
  filters, onFiltersChange,
}: {
  filters: PlatformUsageFilters; onFiltersChange: (f: PlatformUsageFilters) => void;
}) {
  const [
    groupBy,
    setGroupBy,
  ] = useState<PlatformUsageGroupBy[]>(["kind"]);
  const [
    bucket,
    setBucket,
  ] = useState<PlatformUsageInterval>("month");
  const [
    gross,
    setGross,
  ] = useState(false);

  const query = useQuery(platformUsageTotalsQueryOptions({
    ...cleanFilters(filters),
    groupBy,
    interval: bucket,
    gross,
  }));
  const tenants = useQuery(getSystemTenantsQueryOptions()).data?.data?.tenants;
  const tenantName = useMemo(
    () => new Map((tenants ?? []).map(t => [
      t.id,
      t.name,
    ])),
    [tenants],
  );

  const toggleGroup = (field: PlatformUsageGroupBy, on: boolean) => setGroupBy(prev =>
    on
      ? PLATFORM_USAGE_GROUP_BY.filter(f => f === field || prev.includes(f))
      : prev.filter(f => f !== field));

  const groupValue = (field: PlatformUsageGroupBy, value: string | null | undefined) => {
    if (value == null || value === "")
      return field === "tenantId" ? "Platform" : NONE;
    if (field === "tenantId")
      return tenantName.get(value) ?? value;
    if (field === "kind")
      return kindLabel(value);
    if (field === "paidFrom")
      return paidFromLabel(value);
    if (field === "reasonCode" || field === "outcome" || field === "actorType")
      return humanize(value);
    return value;
  };

  const columns: ColumnDef<PlatformUsageTotalsRow>[] = [
    ...(bucket === "none"
      ? []
      : [
{
  id: "period", header: "Period", meta: { className: "min-w-[140px]" },
  cell: ({ row: { original: r } }) => formatPeriod(
    r.period,
    bucket,
  ),
} satisfies ColumnDef<PlatformUsageTotalsRow>,
        ]),
    ...groupBy.map(field => ({
      id: field, header: GROUP_BY_LABEL[field], meta: { className: "min-w-[130px]" },
      cell: ({ row: { original: r } }) => groupValue(
        field,
        r.group[field],
      ),
    } satisfies ColumnDef<PlatformUsageTotalsRow>)),
    {
      id: "count", header: "Count", meta: { className: "min-w-[80px]" },
      cell: ({ row: { original: r } }) => r.count.toLocaleString("en-NG"),
    },
    {
      id: "units", header: "Units", meta: { className: "min-w-[100px]" },
      cell: ({ row: { original: r } }) => formatUnits(
        r.units,
        groupBy.includes("unitName") ? r.group.unitName : null,
      ),
    },
    {
      id: "cost", header: "Cost", meta: { className: "min-w-[120px] font-medium" },
      cell: ({ row: { original: r } }) => formatKobo(r.costKobo),
    },
    {
      id: "unreconciled", header: "Unreconciled units", meta: { className: "min-w-[150px]" },
      cell: ({ row: { original: r } }) => (
        <span className={r.unreconciledUnits ? "text-warning" : "text-muted-foreground"}>
          {r.unreconciledUnits.toLocaleString("en-NG")}
        </span>
      ),
    },
    {
      id: "tenantPaid", header: "Tenant paid", meta: { className: "min-w-[120px]" },
      cell: ({ row: { original: r } }) => formatKobo(r.tenantPaidKobo),
    },
    {
      id: "margin", header: "Fonu margin", meta: { className: "min-w-[140px] font-medium" },
      cell: ({ row: { original: r } }) => {
        if (r.tenantPaidKobo == null || r.costKobo == null)
          return NONE;
        const margin = r.tenantPaidKobo - r.costKobo;
        return (
          <span
            className={margin < 0 ? "text-destructive" : "text-success"}
            title={r.unreconciledUnits ? "Cost covers reconciled units only" : undefined}
          >
            {formatKobo(margin)}
            {r.unreconciledUnits > 0 && <span className="ml-1 text-xs text-muted-foreground">(partial)</span>}
          </span>
        );
      },
    },
  ];

  return (
    <div className="surface-sleek rounded-2xl text-card-foreground">
      <div className="p-6 pb-4">
        <h3 className="flex items-center gap-2 font-display text-base font-semibold leading-none tracking-tight text-foreground">
          <Sigma className="h-4 w-4 text-primary" />
          Totals
        </h3>
        <p className="mt-1.5 text-sm text-muted-foreground">Usage rows only, net of corrections unless you show them as first logged. Cost covers reconciled units; the rest show as unreconciled.</p>
      </div>
      <div className="space-y-4 p-6 pt-0">
        <UsageFilters
          key={JSON.stringify(filters)}
          value={filters}
          onApply={onFiltersChange}
        />
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <Label className="block">Group by</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="min-w-[220px] justify-between"
                >
                  <span className="truncate">{groupBy.length ? groupBy.map(f => GROUP_BY_LABEL[f]).join(", ") : "Nothing (one row per period)"}</span>
                  <ChevronDown className="ml-2 h-4 w-4 shrink-0" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-60 space-y-2"
                align="start"
              >
                {PLATFORM_USAGE_GROUP_BY.map(field => (
                  <label
                    key={field}
                    className="flex cursor-pointer items-center gap-2 text-sm"
                  >
                    <Checkbox
                      checked={groupBy.includes(field)}
                      onCheckedChange={v => toggleGroup(
                        field,
                        v === true,
                      )}
                    />
                    {GROUP_BY_LABEL[field]}
                  </label>
                ))}
              </PopoverContent>
            </Popover>
          </div>
          <div className="space-y-1.5">
            <Label>Interval</Label>
            <Select
              value={bucket}
              onValueChange={v => setBucket(v as PlatformUsageInterval)}
            >
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {INTERVALS.map(i => (
                  <SelectItem
                    key={i.value}
                    value={i.value}
                  >
                    {i.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex h-10 items-center gap-2">
            <Switch
              id="pc-gross"
              checked={gross}
              onCheckedChange={setGross}
            />
            <Label htmlFor="pc-gross">Show as first logged (ignore corrections)</Label>
          </div>
        </div>
        <div className="overflow-x-auto rounded-xl border border-border/60">
          <DataTable
            columns={columns}
            data={query.data?.rows ?? []}
            className="w-max min-w-full"
            pagination={false}
            isLoading={query.isLoading}
            isError={query.isError}
            errorMessage={query.error?.message ?? "Couldn't load totals."}
            onRetry={() => void query.refetch()}
            hasActiveFilters
            emptyState="No usage in this range."
            filteredEmptyState="No usage matches these filters."
          />
        </div>
      </div>
    </div>
  );
}
