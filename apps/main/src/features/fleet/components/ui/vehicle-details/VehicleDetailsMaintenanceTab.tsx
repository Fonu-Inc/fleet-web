import type { ColumnDef } from "@tanstack/react-table";
import type {
  MaintenanceRecord, MaintenanceRecordPriority, MaintenanceRecordStatus,
} from "@truckmoov/api/fleet";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import {
  Download, Search, SlidersHorizontal,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import {
  capitalize, CARD_CLASS, downloadViolationsCsv, EXPORT_BUTTON_CLASS,
} from "@/features/fleet/components/ui/violations/violationsUi";
import { cn } from "@/lib/utils";

// Class strings copied verbatim from the design app's Maintenance History card.
const INPUT_CLASS = "flex h-10 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-200 text-foreground pl-10";
const SELECT_TRIGGER_CLASS = "flex h-10 w-full items-center justify-between rounded-xl border border-input bg-background px-3.5 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-150 [&>span]:line-clamp-1 sm:w-44";
const PILL_CLASS = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2";

const PRIORITY_CLASS: Record<MaintenanceRecordPriority, string> = {
  low: "text-foreground border-border",
  medium: "text-foreground border-border",
  high: "border-warning/50 text-warning",
  critical: "border-destructive/50 text-destructive",
};

const STATUS_CLASS: Record<MaintenanceRecordStatus, string> = {
  scheduled: "border-installation-scheduled/20 bg-installation-scheduled/10 text-installation-scheduled hover:bg-installation-scheduled/10 dark:border-installation-scheduled/20 dark:bg-installation-scheduled/10 dark:text-installation-scheduled",
  in_progress: "border-info/20 bg-info/10 text-info hover:bg-info/10 dark:border-info/20 dark:bg-info/10 dark:text-info",
  completed: "border-success/20 bg-success/10 text-success hover:bg-success/10 dark:border-success/20 dark:bg-success/10 dark:text-success",
  cancelled: "border-destructive/20 bg-destructive/10 text-destructive hover:bg-destructive/10 dark:border-destructive/20 dark:bg-destructive/10 dark:text-destructive",
};

const STATUS_OPTIONS: {
  value: MaintenanceRecordStatus | "all"; label: string;
}[] = [
  {
    value: "all", label: "All statuses",
  },
  {
    value: "scheduled", label: "Scheduled",
  },
  {
    value: "in_progress", label: "In Progress",
  },
  {
    value: "completed", label: "Completed",
  },
  {
    value: "cancelled", label: "Cancelled",
  },
];

function statusLabel(s: MaintenanceRecordStatus) {
  return s.replace(
    "_",
    " ",
  );
}
function formatMaintenanceDate(value: string | null) {
  return formatDayMonthYearTime(
    value,
    "-",
  );
}

const columns: ColumnDef<MaintenanceRecord>[] = [
  {
    id: "category",
    header: "Service Category",
    enableSorting: false,
    meta: { className: "font-medium" },
    cell: ({ row }) => row.original.serviceCategory || "-",
  },
  {
    id: "type",
    header: "Maintenance Type",
    enableSorting: false,
    cell: ({ row }) => capitalize(row.original.maintenanceType || "-"),
  },
  {
    id: "priority",
    header: "Priority",
    enableSorting: false,
    cell: ({ row }) => (
      <div className={cn(
        PILL_CLASS,
        PRIORITY_CLASS[row.original.priority],
      )}
      >
        {capitalize(row.original.priority)}
      </div>
    ),
  },
  {
    id: "status",
    header: "Status",
    enableSorting: false,
    cell: ({ row }) => (
      <div className={cn(
        PILL_CLASS,
        "capitalize shadow-none",
        STATUS_CLASS[row.original.status],
      )}
      >
        {statusLabel(row.original.status)}
      </div>
    ),
  },
  {
    id: "notes",
    header: "Notes",
    enableSorting: false,
    meta: { className: "max-w-[260px] truncate text-xs text-muted-foreground" },
    cell: ({ row }) => (
      <span title={row.original.notes ?? undefined}>{row.original.notes || "-"}</span>
    ),
  },
  {
    id: "scheduled",
    header: "Scheduled Date",
    enableSorting: false,
    meta: { className: "text-xs" },
    cell: ({ row }) => formatMaintenanceDate(row.original.scheduledDate),
  },
  {
    id: "completed",
    header: "Date Completed",
    enableSorting: false,
    meta: { className: "text-xs" },
    cell: ({ row }) => formatMaintenanceDate(row.original.completedDate),
  },
];

/** Maintenance tab: this vehicle's scheduled and completed services. */
export function VehicleDetailsMaintenanceTab({
  plate,
  records,
  isLoading,
  isError,
  onRetry,
}: {
  plate: string;
  records: MaintenanceRecord[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState<MaintenanceRecordStatus | "all">("all");
  const [
    priority,
    setPriority,
  ] = useState<MaintenanceRecordPriority | "all">("all");

  const q = search.trim().toLowerCase();
  const filtered = records.filter(r => (status === "all" || r.status === status)
    && (priority === "all" || r.priority === priority)
    && (!q || [
      r.serviceCategory ?? "",
      r.description ?? "",
      r.maintenanceType,
    ].some(f => f.toLowerCase().includes(q))));

  const handleExport = () => downloadViolationsCsv(
    `${plate}_maintenance_history`,
    [
      "Service Category",
      "Maintenance Type",
      "Priority",
      "Status",
      "Notes",
      "Scheduled Date",
      "Date Completed",
    ],
    filtered.map(r => [
      r.serviceCategory || "-",
      capitalize(r.maintenanceType || "-"),
      capitalize(r.priority),
      capitalize(statusLabel(r.status)),
      r.notes || "-",
      formatMaintenanceDate(r.scheduledDate),
      formatMaintenanceDate(r.completedDate),
    ]),
  );

  return (
    <div className={`${CARD_CLASS} min-w-0`}>
      <div className="flex flex-col p-6 pb-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display">Maintenance History</h3>
            <p className="text-sm text-muted-foreground mt-1.5">Scheduled and completed services for this vehicle, with type, priority and status.</p>
          </div>
          <button
            type="button"
            className={EXPORT_BUTTON_CLASS}
            onClick={handleExport}
          >
            <Download className="h-4 w-4 mr-2" />
            Export Data
          </button>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              className={INPUT_CLASS}
              aria-label="Search maintenance history"
              placeholder="Search service or type..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <Select
            value={status}
            onValueChange={v => setStatus(v as MaintenanceRecordStatus | "all")}
          >
            <SelectTrigger
              className={SELECT_TRIGGER_CLASS}
              aria-label="Maintenance status"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map(o => (
                <SelectItem
                  key={o.value}
                  value={o.value}
                >
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <SlidersHorizontal className="h-4 w-4 mr-2" />
                Filter
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Priority</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuRadioGroup
                value={priority}
                onValueChange={v => setPriority(v as MaintenanceRecordPriority | "all")}
              >
                <DropdownMenuRadioItem value="all">All priorities</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="critical">Critical</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="high">High</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="medium">Medium</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="low">Low</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="p-6 pt-0 min-w-0">
        <DataTable
          columns={columns}
          data={filtered}
          isLoading={isLoading}
          isError={isError}
          onRetry={onRetry}
          hasActiveFilters={!!q || status !== "all" || priority !== "all"}
          emptyState="No maintenance records for this vehicle yet."
          filteredEmptyState="No maintenance records match your filters."
        />
      </div>
    </div>
  );
}
