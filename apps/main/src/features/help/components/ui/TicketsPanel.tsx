import type { ColumnDef } from "@tanstack/react-table";
import type {
  SupportTicket, SupportTicketPriority, SupportTicketStatus,
} from "@truckmoov/api/auth";
import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import {
  keepPreviousData, useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  getSupportTicketOptionsQueryOptions,
  getSupportTicketsExportQueryOptions,
  getSupportTicketsQueryOptions,
  getSupportTicketsSummaryQueryOptions,
} from "@truckmoov/api/auth";
import {
  debounce, getInitials,
} from "@truckmoov/app-core/utils/general-utils";
import { browserTimeZone } from "@truckmoov/app-core/utils/time-utils";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  ArrowUpRight,
  CheckCircle2,
  CircleDot,
  Clock,
  Download,
  Eye,
  Loader2,
  MessageSquare,
  Ticket as TicketIcon,
} from "lucide-react";
import {
  useEffect, useMemo, useState,
} from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import { Skeleton } from "@/components/shadcn/skeleton";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { ViewTicketDialog } from "@/features/help/components/ui/ViewTicketDialog";
import {
  channelName, formatTicketCategory, TICKET_BADGE, TICKET_PRIORITY, TICKET_STATUS,
} from "@/features/help/utils/ticketBadges";
import { useSupportTicketLiveUpdates } from "@/hooks/useSupportTicketLiveUpdates";
import { cn } from "@/lib/utils";

const statusOptions = [
  {
    value: "all", label: "All Statuses",
  },
  ...Object.entries(TICKET_STATUS).map(([
    value,
    config,
  ]) => ({
    value,
    label: config.label,
  })),
];

function reporterName(ticket: SupportTicket) {
  return ticket.reporterName ?? "Former user";
}

export function TicketsPanel({ showReporter }: {
  /** The design shows the Reporter column to enterprise roles, not to an owner-operator. */
  showReporter: boolean;
}) {
  useSupportTicketLiveUpdates();
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    debouncedSearch,
    setDebouncedSearch,
  ] = useState("");
  const [
    statusFilter,
    setStatusFilter,
  ] = useState("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const [
    selectedTicketId,
    setSelectedTicketId,
  ] = useState<string | null>(null);
  const updateSearch = useMemo(
    () => debounce(
      setDebouncedSearch,
      300,
    ),
    [],
  );

  useEffect(
    () => () => updateSearch.cancel(),
    [updateSearch],
  );

  const query = useMemo(
    () => ({
      params: {
        search: debouncedSearch.trim() || undefined,
        status: statusFilter === "all" ? undefined : statusFilter as SupportTicketStatus,
        category: filters.category?.enabled ? filters.category.value : undefined,
        priority: filters.priority?.enabled
          ? filters.priority.value as SupportTicketPriority
          : undefined,
      },
    }),
    [
      debouncedSearch,
      filters,
      statusFilter,
    ],
  );

  const {
    page, pageSize, pagination,
  } = useServerPagination([query]);
  const queryClient = useQueryClient();
  const {
    data, error, isLoading, refetch,
  } = useQuery({
    ...getSupportTicketsQueryOptions({
      params: {
        ...query.params,
        page,
        limit: Math.min(
          pageSize,
          100,
        ),
      },
    }),
    placeholderData: keepPreviousData,
  });
  const tickets = data?.data.tickets ?? [];
  const summaryQuery = useQuery(getSupportTicketsSummaryQueryOptions());
  const summary = summaryQuery.data?.data;
  const optionsQuery = useQuery(getSupportTicketOptionsQueryOptions());
  const options = optionsQuery.data?.data;

  const kpis = [
    {
      label: "Total Tickets", value: summary?.total, icon: TicketIcon, accent: "text-foreground",
    },
    {
      label: "Open", value: summary?.open, icon: CircleDot, accent: "text-chart-5",
    },
    {
      label: "In Progress", value: summary?.inProgress, icon: Loader2, accent: "text-primary",
    },
    {
      label: "Escalated", value: summary?.escalated, icon: ArrowUpRight, accent: "text-destructive",
    },
    {
      label: "Awaiting Response", value: summary?.awaitingResponse, icon: Clock, accent: "text-warning",
    },
    {
      label: "Resolved / Closed", value: summary?.closed, icon: CheckCircle2, accent: "text-muted-foreground",
    },
  ];

  const filterFields: FilterField[] = useMemo(
    () => [
      {
        type: "select",
        key: "category",
        label: "Category",
        options: options?.categories ?? [],
      },
      {
        type: "select",
        key: "priority",
        label: "Priority",
        options: options?.priorities ?? Object.entries(TICKET_PRIORITY).map(([
          value,
          config,
        ]) => ({
          value, label: config.label,
        })),
      },
    ],
    [options],
  );

  const [
    isExporting,
    setIsExporting,
  ] = useState(false);
  const handleExport = async () => {
    setIsExporting(true);
    try {
      const blob = await queryClient.fetchQuery(getSupportTicketsExportQueryOptions({
        params: {
          ...query.params, timezone: browserTimeZone(),
        },
      }));
      const url = URL.createObjectURL(blob as Blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "support-tickets.csv";
      a.click();
      URL.revokeObjectURL(url);
    }
    catch {
      toast.error("Export failed");
    }
    finally {
      setIsExporting(false);
    }
  };

  // No early returns: KPIs, toolbar and table each show their own loading
  // state, so a slow tickets call (or a filter change) never unmounts the
  // search input.
  const hasFilters = !!search.trim() || statusFilter !== "all"
    || Object.values(filters).some(filter => filter.enabled);

  // Column classes copied from the design's <td>s. No "text-sm" in meta: the
  // table is already text-sm, and meta also styles the header cell.
  const ticketColumns: ColumnDef<SupportTicket>[] = [
    {
      accessorKey: "subject",
      header: "Title",
      enableSorting: false,
      meta: { className: "font-medium max-w-[200px] truncate" },
    },
    {
      accessorKey: "description",
      header: "Message",
      enableSorting: false,
      meta: { className: "max-w-[260px] truncate text-muted-foreground" },
    },
    ...(showReporter
      ? [
          {
            id: "reporter",
            header: "Reporter",
            enableSorting: false,
            cell: ({ row }) => {
              const reporter = reporterName(row.original);
              return (
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                    {getInitials(reporter)}
                  </div>
                  <span className="text-sm truncate">{reporter}</span>
                </div>
              );
            },
          } satisfies ColumnDef<SupportTicket>,
        ]
      : []),
    {
      id: "channel",
      header: "Channel",
      enableSorting: false,
      cell: ({ row }) => channelName(row.original),
    },
    {
      accessorKey: "category",
      header: "Category",
      enableSorting: false,
      cell: ({ row }) => formatTicketCategory(
        row.original.category,
        options?.categories,
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => {
        const status = TICKET_STATUS[row.original.status];
        return (
          <Badge
            variant="outline"
            className={cn(
              TICKET_BADGE,
              status.className,
            )}
          >
            {status.label}
          </Badge>
        );
      },
    },
    {
      accessorKey: "priority",
      header: "Priority",
      enableSorting: false,
      cell: ({ row }) => {
        const priority = TICKET_PRIORITY[row.original.priority];
        return (
          <Badge
            variant="outline"
            className={cn(
              TICKET_BADGE,
              priority.className,
            )}
          >
            {priority.label}
          </Badge>
        );
      },
    },
    {
      id: "action",
      header: "Action",
      enableSorting: false,
      meta: { className: "text-right" },
      cell: ({ row }) => (
        <Button
          variant="ghost"
          size="sm"
          className="h-8"
          onClick={(event) => {
            event.stopPropagation();
            setSelectedTicketId(row.original.id);
          }}
        >
          <Eye className="h-4 w-4 mr-1.5" />
          View
        </Button>
      ),
    },
  ];

  const emptyState = (
    <div className="py-12 text-center">
      <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
      <h3 className="text-lg font-medium mb-2">No tickets found</h3>
      <p className="text-sm text-muted-foreground">
        {hasFilters ? "Try adjusting your search or filters" : "No support tickets have been logged yet"}
      </p>
    </div>
  );

  return (
    <>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="rounded-2xl surface-sleek text-card-foreground"
              >
                <div className="flex items-center gap-3 p-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted">
                    <Icon className={`h-4 w-4 ${kpi.accent}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground truncate">{kpi.label}</p>
                    {summaryQuery.isPending
                      ? <Skeleton className="mt-1 h-6 w-10" />
                      : <p className="text-xl font-semibold leading-tight">{kpi.value ?? "-"}</p>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl surface-sleek text-card-foreground">
          <div className="flex flex-col space-y-1.5 p-6 pb-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display">All Tickets</h3>
                <p className="text-sm text-muted-foreground">
                  Browse, filter, and manage every support ticket your organisation has logged.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="bg-transparent border-input"
                onClick={handleExport}
                loading={isExporting}
              >
                <Download className="h-4 w-4 mr-2" />
                Export Data
              </Button>
            </div>
            <div className="pt-4">
              <TableToolbar
                search={search}
                onSearchChange={(value) => {
                  setSearch(value);
                  updateSearch(value);
                }}
                searchPlaceholder="Search by ID, title, or description..."
                status={statusFilter}
                onStatusChange={setStatusFilter}
                statusOptions={statusOptions}
                filterEntity="tickets"
                filterFields={filterFields}
                filterValues={filters}
                onFiltersApply={setFilters}
              />
            </div>
          </div>
          <div className="p-6 pt-0">
            <div className="overflow-x-auto">
              <DataTable
                columns={ticketColumns}
                data={tickets}
                pagination={pagination(data?.data.total ?? 0)}
                isLoading={isLoading}
                isError={!!error}
                errorMessage="Unable to load support tickets."
                onRetry={() => void refetch()}
                hasActiveFilters={hasFilters}
                emptyState={emptyState}
                filteredEmptyState={emptyState}
                onRowClick={ticket => setSelectedTicketId(ticket.id)}
              />
            </div>
          </div>
        </div>
      </div>

      <ViewTicketDialog
        ticketId={selectedTicketId}
        onClose={() => setSelectedTicketId(null)}
      />
    </>
  );
}
