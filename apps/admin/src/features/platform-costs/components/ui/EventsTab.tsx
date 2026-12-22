import type { ColumnDef } from "@tanstack/react-table";
import type {
  PlatformUsageEvent,
  PlatformUsageFilters,
} from "@truckmoov/api/auth/platform-usage";
import { useQuery } from "@tanstack/react-query";
import {
  platformUsageEventsQueryOptions,
  platformUsageRequests,
} from "@truckmoov/api/auth/platform-usage";
import { downloadBlob } from "@truckmoov/app-core/utils/general-utils";
import {
  Download, Eye, Receipt,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import { EventCost } from "@/features/platform-costs/components/ui/EventCost";
import { EventDetailSheet } from "@/features/platform-costs/components/ui/EventDetailSheet";
import { UsageFilters } from "@/features/platform-costs/components/ui/UsageFilters";
import {
  cleanFilters,
  formatDateTime,
  formatUnits,
  humanize,
  kindLabel,
  NONE,
  paidFromLabel,
  who,
} from "@/features/platform-costs/utils/platformCostsFormat";

const PAGE_SIZE = 50;

const COLUMNS: ColumnDef<PlatformUsageEvent>[] = [
  {
    id: "time", header: "Time", meta: { className: "min-w-[170px] text-sm" },
    cell: ({ row: { original: e } }) => formatDateTime(e.occurredAt),
  },
  {
    id: "kind", header: "Kind", meta: { className: "min-w-[110px]" },
    cell: ({ row: { original: e } }) => (
      <div className="flex flex-wrap items-center gap-1">
        {kindLabel(e.kind)}
        {e.reversesEventId && <Badge variant="outline">Reversal</Badge>}
        {e.isRetry && <Badge variant="outline">Retry</Badge>}
      </div>
    ),
  },
  {
    id: "provider", header: "Provider", meta: { className: "min-w-[100px]" },
    cell: ({ row: { original: e } }) => e.provider,
  },
  {
    id: "tenant", header: "Tenant", meta: { className: "min-w-[160px]" },
    cell: ({ row: { original: e } }) => e.tenantName ?? (e.tenantId ? e.tenantId : <span className="text-muted-foreground">Platform</span>),
  },
  {
    id: "who", header: "Who", meta: { className: "min-w-[160px] text-sm" },
    cell: ({ row: { original: e } }) => who(e),
  },
  {
    id: "reason", header: "Reason", meta: { className: "min-w-[120px]" },
    cell: ({ row: { original: e } }) => humanize(e.reasonCode),
  },
  {
    id: "units", header: "Units", meta: { className: "min-w-[130px]" },
    cell: ({ row: { original: e } }) => formatUnits(
      e.units,
      e.unitName,
    ),
  },
  {
    id: "paidFrom", header: "Paid from", meta: { className: "min-w-[120px]" },
    cell: ({ row: { original: e } }) => paidFromLabel(e.paidFrom),
  },
  {
    id: "outcome", header: "Outcome", meta: { className: "min-w-[100px]" },
    cell: ({ row: { original: e } }) => (e.outcome ? humanize(e.outcome) : NONE),
  },
  {
    id: "cost", header: "Cost", meta: { className: "min-w-[120px] font-medium" },
    cell: ({ row: { original: e } }) => <EventCost event={e} />,
  },
];

export function EventsTab({
  filters, onFiltersChange, canManage,
}: {
  filters: PlatformUsageFilters; onFiltersChange: (f: PlatformUsageFilters) => void; canManage: boolean;
}) {
  const [
    page,
    setPage,
  ] = useState(1);
  const [
    openId,
    setOpenId,
  ] = useState<string | null>(null);
  const [
    exporting,
    setExporting,
  ] = useState(false);

  const query = useQuery(platformUsageEventsQueryOptions({
    ...cleanFilters(filters),
    page,
    limit: PAGE_SIZE,
  }));
  const rows = query.data?.items ?? [];

  const applyFilters = (next: PlatformUsageFilters) => {
    setPage(1);
    onFiltersChange(next);
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const blob = await platformUsageRequests.exportCsv(cleanFilters(filters));
      downloadBlob(
        blob,
        `platform-costs_${filters.from ?? "start"}_${filters.to ?? "today"}.csv`,
      );
    }
    catch {
      toast.error("Export failed");
    }
    finally {
      setExporting(false);
    }
  };

  return (
    <div className="surface-sleek rounded-2xl text-card-foreground">
      <div className="flex flex-row items-start justify-between gap-3 p-6 pb-4">
        <div>
          <h3 className="flex items-center gap-2 font-display text-base font-semibold leading-none tracking-tight text-foreground">
            <Receipt className="h-4 w-4 text-primary" />
            Usage events
          </h3>
          <p className="mt-1.5 text-sm text-muted-foreground">Every billable thing the platform did, who caused it and who paid for it. Days are Africa/Lagos.</p>
        </div>
        <Button
          variant="outline"
          onClick={() => void exportCsv()}
          disabled={exporting}
        >
          <Download className="mr-2 h-4 w-4" />
          {exporting ? "Exporting…" : "Export CSV"}
        </Button>
      </div>
      <div className="space-y-4 p-6 pt-0">
        <UsageFilters
          key={JSON.stringify(filters)}
          value={filters}
          onApply={applyFilters}
        />
        <div className="overflow-x-auto rounded-xl border border-border/60">
          <DataTable
            columns={[
              ...COLUMNS,
              {
                id: "actions", header: "", meta: { className: "text-right" },
                cell: ({ row: { original: e } }) => (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setOpenId(e.id);
                    }}
                  >
                    <Eye className="mr-1.5 h-3.5 w-3.5" />
                    View
                  </Button>
                ),
              },
            ]}
            data={rows}
            className="w-max min-w-full"
            onRowClick={e => setOpenId(e.id)}
            pagination={{
              page,
              pageSize: PAGE_SIZE,
              total: query.data?.total ?? 0,
              onPageChange: setPage,
            }}
            isLoading={query.isLoading}
            isError={query.isError}
            errorMessage={query.error?.message ?? "Couldn't load usage events."}
            onRetry={() => void query.refetch()}
            hasActiveFilters
            emptyState="No usage recorded yet."
            filteredEmptyState="No usage events match these filters."
          />
        </div>
      </div>
      <EventDetailSheet
        eventId={openId}
        canManage={canManage}
        onClose={() => setOpenId(null)}
        onOpenEvent={setOpenId}
      />
    </div>
  );
}
