import type { ColumnDef } from "@tanstack/react-table";
import type {
  PlatformCostInvoice,
  PlatformCostLookup,
  PlatformCostReconciliation,
} from "@truckmoov/api/auth/platform-usage";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  PLATFORM_COST_KINDS,
  platformCostInvoicesQueryOptions,
  platformCostReconciliationsQueryOptions,
} from "@truckmoov/api/auth/platform-usage";
import {
  FileText, Network, Plus, Scale,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { AddIngestIpDialog } from "@/features/platform-costs/components/forms/AddIngestIpDialog";
import { AddInvoiceDialog } from "@/features/platform-costs/components/forms/AddInvoiceDialog";
import { RunReconciliationDialog } from "@/features/platform-costs/components/forms/RunReconciliationDialog";
import { Suggestions } from "@/features/platform-costs/components/ui/Suggestions";
import {
  cleanFilters,
  formatDateTime,
  formatKobo,
  formatMonth,
  formatUnits,
  KIND_LABEL,
  kindLabel,
  KNOWN_PROVIDERS,
  NONE,
  UNIT_COST_DIGITS,
} from "@/features/platform-costs/utils/platformCostsFormat";

const ALL = "all";

const INVOICE_COLUMNS: ColumnDef<PlatformCostInvoice>[] = [
  {
    id: "month", header: "Month", meta: { className: "min-w-[100px]" },
    cell: ({ row: { original: i } }) => formatMonth(i.month),
  },
  {
    id: "provider", header: "Provider", meta: { className: "min-w-[100px]" },
    cell: ({ row: { original: i } }) => i.provider,
  },
  {
    id: "kind", header: "Cost kind", meta: { className: "min-w-[100px]" },
    cell: ({ row: { original: i } }) => kindLabel(i.costKind),
  },
  {
    id: "unit", header: "Unit", meta: { className: "min-w-[110px]" },
    cell: ({ row: { original: i } }) => i.unitName,
  },
  {
    id: "reference", header: "Invoice reference", meta: { className: "min-w-[150px] font-medium" },
    cell: ({ row: { original: i } }) => i.invoiceReference,
  },
  {
    id: "amount", header: "Amount", meta: { className: "min-w-[120px] font-medium" },
    cell: ({ row: { original: i } }) => formatKobo(i.amountKobo),
  },
  {
    id: "billed", header: "Billed units", meta: { className: "min-w-[110px]" },
    cell: ({ row: { original: i } }) => formatUnits(i.billedUnits),
  },
  {
    id: "recorded", header: "Recorded", meta: { className: "min-w-[170px] text-sm text-muted-foreground" },
    cell: ({ row: { original: i } }) => `${formatDateTime(i.recordedAt)}${i.actorId ? ` · ${i.actorId}` : ""}`,
  },
  {
    id: "status", header: "Status", meta: { className: "min-w-[100px]" },
    cell: ({ row: { original: i } }) => (i.reversed ? <Badge variant="outline">Reversed</Badge> : <Badge variant="secondary">Active</Badge>),
  },
];

const RECONCILIATION_COLUMNS: ColumnDef<PlatformCostReconciliation>[] = [
  {
    id: "month", header: "Month", meta: { className: "min-w-[100px]" },
    cell: ({ row: { original: r } }) => formatMonth(r.month),
  },
  {
    id: "provider", header: "Provider", meta: { className: "min-w-[100px]" },
    cell: ({ row: { original: r } }) => r.provider,
  },
  {
    id: "kind", header: "Cost kind", meta: { className: "min-w-[100px]" },
    cell: ({ row: { original: r } }) => kindLabel(r.costKind),
  },
  {
    id: "unit", header: "Unit", meta: { className: "min-w-[110px]" },
    cell: ({ row: { original: r } }) => r.unitName,
  },
  {
    id: "invoice", header: "Invoice total", meta: { className: "min-w-[120px]" },
    cell: ({ row: { original: r } }) => formatKobo(r.invoiceTotalKobo),
  },
  {
    id: "logged", header: "Units logged", meta: { className: "min-w-[110px]" },
    cell: ({ row: { original: r } }) => formatUnits(r.unitsLogged),
  },
  {
    id: "billed", header: "Units billed", meta: { className: "min-w-[110px]" },
    cell: ({ row: { original: r } }) => formatUnits(r.billedUnits),
  },
  {
    id: "gap", header: "Gap", meta: { className: "min-w-[90px]" },
    cell: ({ row: { original: r } }) => (
      <span className={r.gapUnits ? "text-warning" : undefined}>{formatUnits(r.gapUnits)}</span>
    ),
  },
  {
    id: "unitCost", header: "Effective unit cost", meta: { className: "min-w-[150px] font-medium" },
    cell: ({ row: { original: r } }) => (r.effectiveUnitCostKobo == null ? NONE : formatKobo(
      r.effectiveUnitCostKobo,
      UNIT_COST_DIGITS,
    )),
  },
  {
    id: "recorded", header: "Recorded", meta: { className: "min-w-[170px] text-sm text-muted-foreground" },
    cell: ({ row: { original: r } }) => `${formatDateTime(r.recordedAt)}${r.actorId ? ` · ${r.actorId}` : ""}`,
  },
  {
    id: "current", header: "Status", meta: { className: "min-w-[100px]" },
    cell: ({ row: { original: r } }) => (r.current ? <Badge variant="secondary">Current</Badge> : <Badge variant="outline">Replaced</Badge>),
  },
];

function Panel({
  icon: Icon, title, description, action, children,
}: {
  icon: LucideIcon; title: string; description: string; action?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="surface-sleek rounded-2xl text-card-foreground">
      <div className="flex flex-row items-start justify-between gap-3 p-6 pb-4">
        <div>
          <h3 className="flex items-center gap-2 font-display text-base font-semibold leading-none tracking-tight text-foreground">
            <Icon className="h-4 w-4 text-primary" />
            {title}
          </h3>
          <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
        </div>
        {action}
      </div>
      <div className="space-y-4 p-6 pt-0">{children}</div>
    </div>
  );
}

function LookupFilters({
  value, onChange,
}: {
  value: PlatformCostLookup; onChange: (v: PlatformCostLookup) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1.5">
        <Label htmlFor="pc-lookup-provider">Provider</Label>
        <Input
          id="pc-lookup-provider"
          className="w-[180px]"
          list="pc-lookup-providers"
          placeholder="All providers"
          value={value.provider ?? ""}
          onChange={e => onChange({
            ...value, provider: e.target.value.trim() || undefined,
          })}
        />
        <Suggestions
          id="pc-lookup-providers"
          values={KNOWN_PROVIDERS}
        />
      </div>
      <div className="space-y-1.5">
        <Label>Cost kind</Label>
        <Select
          value={value.costKind ?? ALL}
          onValueChange={v => onChange({
            ...value, costKind: v === ALL ? undefined : v as PlatformCostLookup["costKind"],
          })}
        >
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All kinds</SelectItem>
            {PLATFORM_COST_KINDS.map(k => (
              <SelectItem
                key={k}
                value={k}
              >
                {KIND_LABEL[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pc-lookup-month">Month</Label>
        <Input
          id="pc-lookup-month"
          type="month"
          className="w-[170px]"
          value={value.month ?? ""}
          onChange={e => onChange({
            ...value, month: e.target.value || undefined,
          })}
        />
      </div>
    </div>
  );
}

export function InvoicesTab({ canManage }: { canManage: boolean }) {
  const [
    lookup,
    setLookup,
  ] = useState<PlatformCostLookup>({});
  const [
    dialog,
    setDialog,
  ] = useState<"invoice" | "ip" | "reconciliation" | null>(null);
  const params = cleanFilters(lookup);
  const invoices = useQuery(platformCostInvoicesQueryOptions(params));
  const reconciliations = useQuery(platformCostReconciliationsQueryOptions(params));
  const filtered = Object.keys(params).length > 0;
  const closeDialog = (open: boolean) => !open && setDialog(null);

  return (
    <div className="space-y-6">
      <div className="surface-sleek flex flex-wrap items-end justify-between gap-3 rounded-2xl p-6 text-card-foreground">
        <LookupFilters
          value={lookup}
          onChange={setLookup}
        />
        {canManage && (
          <Button
            variant="outline"
            onClick={() => setDialog("ip")}
          >
            <Network className="mr-2 h-4 w-4" />
            Add ingest IP
          </Button>
        )}
      </div>

      <Panel
        icon={FileText}
        title="Provider invoices"
        description="Monthly bills from each provider. Reversed invoices stay listed but no longer count."
        action={canManage && (
          <Button onClick={() => setDialog("invoice")}>
            <Plus className="mr-2 h-4 w-4" />
            Add invoice
          </Button>
        )}
      >
        <div className="overflow-x-auto rounded-xl border border-border/60">
          <DataTable
            columns={INVOICE_COLUMNS}
            data={invoices.data?.items ?? []}
            className="w-max min-w-full"
            pagination={false}
            isLoading={invoices.isLoading}
            isError={invoices.isError}
            errorMessage={invoices.error?.message ?? "Couldn't load invoices."}
            onRetry={() => void invoices.refetch()}
            hasActiveFilters={filtered}
            emptyState="No provider invoices recorded yet."
            filteredEmptyState="No invoices match these filters."
          />
        </div>
      </Panel>

      <Panel
        icon={Scale}
        title="Reconciliations"
        description="Each run sets the effective unit cost for one provider, cost kind, unit and month. A re-run replaces the current one."
        action={canManage && (
          <Button onClick={() => setDialog("reconciliation")}>
            <Scale className="mr-2 h-4 w-4" />
            Run reconciliation
          </Button>
        )}
      >
        <div className="overflow-x-auto rounded-xl border border-border/60">
          <DataTable
            columns={RECONCILIATION_COLUMNS}
            data={reconciliations.data?.items ?? []}
            className="w-max min-w-full"
            pagination={false}
            isLoading={reconciliations.isLoading}
            isError={reconciliations.isError}
            errorMessage={reconciliations.error?.message ?? "Couldn't load reconciliations."}
            onRetry={() => void reconciliations.refetch()}
            hasActiveFilters={filtered}
            emptyState="No reconciliations run yet."
            filteredEmptyState="No reconciliations match these filters."
          />
        </div>
      </Panel>

      {canManage && (
        <>
          <AddInvoiceDialog
            open={dialog === "invoice"}
            onOpenChange={closeDialog}
          />
          <AddIngestIpDialog
            open={dialog === "ip"}
            onOpenChange={closeDialog}
          />
          <RunReconciliationDialog
            open={dialog === "reconciliation"}
            onOpenChange={closeDialog}
          />
        </>
      )}
    </div>
  );
}
