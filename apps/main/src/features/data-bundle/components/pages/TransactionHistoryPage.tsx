import type { ColumnDef } from "@tanstack/react-table";
import type {
  DataBundleHistoryEntry, DataBundleHistoryQuery, DataBundleHistoryStatus, DataBundleHistoryType,
} from "@truckmoov/api/auth";
import {
  keepPreviousData, useQuery,
} from "@tanstack/react-query";
import {
  exportDataBundleHistory,
  getDataBundleCarriersQueryOptions,
  getDataBundleHistoryQueryOptions,
} from "@truckmoov/api/auth";
import { downloadBlob } from "@truckmoov/app-core/utils/general-utils";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  Download, Search, SlidersHorizontal,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import { Checkbox } from "@/components/shadcn/checkbox";
import { DataTable } from "@/components/shadcn/data-table";
import { Input } from "@/components/shadcn/input";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/shadcn/popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import {
  bundleReceiptFilename, canDownloadReceipt, generateBundleTransactionReceipt,
} from "@/features/data-bundle/utils/bundleReceipt";
import {
  formatMobile,
  formatNgn,
  useDataBundleCatalog,
  useDebouncedValue,
} from "@/features/data-bundle/utils/dataBundle";

function subLine(entry: DataBundleHistoryEntry) {
  if (entry.mobileNumbers.length === 0)
    return entry.reference;
  const [first] = entry.mobileNumbers;
  const more = entry.mobileNumbers.length - 1;
  return more > 0 ? `${formatMobile(first)} +${more} more` : formatMobile(first);
}

const hasReceipt = (entry: DataBundleHistoryEntry) => entry.type === "bundle" && entry.mobileNumbers.length > 0 && canDownloadReceipt(entry);

function downloadReceipt(entry: DataBundleHistoryEntry) {
  const id = entry.transactionIds.length === 1 ? entry.transactionIds[0] : entry.id;
  try {
    downloadBlob(
      generateBundleTransactionReceipt(
        {
          id,
          created_at: entry.createdAt,
          msisdn: entry.mobileNumbers.join(", "),
          bundle_code: entry.bundle?.code || entry.bundle?.id || "",
          status: entry.status.toUpperCase(),
          amount_ngn: entry.amount,
          payment_reference: entry.paymentReference,
        },
        entry.bundle?.name,
      ),
      bundleReceiptFilename(id),
    );
  }
  catch {
    toast.error("Unable to download this receipt. Please try again.");
  }
}

const columns: ColumnDef<DataBundleHistoryEntry>[] = [
  {
    accessorKey: "createdAt",
    header: "Date",
    cell: ({ row }) => <span className="whitespace-nowrap text-sm">{new Date(row.original.createdAt).toLocaleString()}</span>,
  },
  {
    accessorKey: "description",
    header: "Description",
    cell: ({ row }) => {
      const detail = subLine(row.original);
      return (
        <div className="min-w-0">
          <p className="truncate text-sm">{row.original.description}</p>
          {detail && <p className="truncate text-xs text-muted-foreground">{detail}</p>}
        </div>
      );
    },
  },
  {
    accessorKey: "amount",
    header: "Amount",
    cell: ({ row }) => {
      const credit = row.original.direction === "credit";
      return (
        <span className={`whitespace-nowrap text-sm font-medium tabular-nums ${credit ? "text-success" : ""}`}>
          {`${credit ? "+" : "−"}${formatNgn(row.original.amount)}`}
        </span>
      );
    },
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const { status } = row.original;
      return (
        <Badge
          variant={status === "success" ? "default" : status === "failed" ? "destructive" : "secondary"}
          title={row.original.failureReason ?? undefined}
        >
          {status.toUpperCase()}
        </Badge>
      );
    },
  },
  {
    accessorKey: "balanceAfter",
    header: "Balance",
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-sm tabular-nums">
        {row.original.balanceAfter == null ? "—" : formatNgn(row.original.balanceAfter)}
      </span>
    ),
  },
  {
    id: "receipt",
    header: "Receipt",
    enableSorting: false,
    meta: { className: "text-right" },
    cell: ({ row }) => hasReceipt(row.original) && (
      <Button
        variant="outline"
        size="sm"
        className="whitespace-nowrap"
        onClick={() => downloadReceipt(row.original)}
      >
        <Download className="mr-2 h-4 w-4" />
        {" "}
        Download Receipt
      </Button>
    ),
  },
];

export function TransactionHistoryPage() {
  const { catalog } = useDataBundleCatalog();
  const carriersQuery = useQuery(getDataBundleCarriersQueryOptions());

  const [
    txSearch,
    setTxSearch,
  ] = useState("");
  const [
    txStatus,
    setTxStatus,
  ] = useState<"all" | DataBundleHistoryStatus>("all");
  const [
    txType,
    setTxType,
  ] = useState<"all" | DataBundleHistoryType>("all");
  const [
    txCarriers,
    setTxCarriers,
  ] = useState<string[]>([]);
  const [
    txDraftCarriers,
    setTxDraftCarriers,
  ] = useState<string[]>([]);

  const debouncedTransactionSearch = useDebouncedValue(txSearch.trim());
  const {
    page, pageSize, pagination,
  } = useServerPagination([
    debouncedTransactionSearch,
    txStatus,
    txType,
    txCarriers,
  ]);
  // Filters only — the export takes every matching row, not the visible page.
  const historyFilters = useMemo<DataBundleHistoryQuery>(
    () => ({
      params: {
        search: debouncedTransactionSearch || undefined,
        status: txStatus === "all" ? undefined : txStatus,
        type: txType === "all" ? undefined : txType,
        carriers: txCarriers.length > 0 ? txCarriers : undefined,
      },
    }),
    [
      debouncedTransactionSearch,
      txStatus,
      txType,
      txCarriers,
    ],
  );

  const historyQuery = useQuery({
    ...getDataBundleHistoryQueryOptions({
      params: {
        ...historyFilters.params,
        page,
        limit: pageSize,
      },
    }),
    placeholderData: keepPreviousData,
  });

  const dataBundleCarriers = useMemo(
    () => {
      const liveCarriers = carriersQuery.data?.data.carriers ?? [];
      if (liveCarriers.length > 0) {
        return liveCarriers.filter(carrier => carrier.active).map(carrier => ({
          value: carrier.id,
          label: carrier.displayName || carrier.name,
        }));
      }
      return Array.from(new Map(catalog.map(b => [
        b.carrierId,
        b.carrier,
      ]))).map(([
        value,
        label,
      ]) => ({
        value, label,
      }));
    },
    [
      carriersQuery.data,
      catalog,
    ],
  );

  const applyTxFilter = () => {
    setTxCarriers(txDraftCarriers);
  };
  const clearTxFilter = () => {
    setTxDraftCarriers([]);
    setTxCarriers([]);
  };

  const exportHistoryCsv = () => {
    if (!historyQuery.data?.data.total) {
      toast.info("Nothing to export");
      return;
    }
    exportDataBundleHistory(historyFilters)
      .then(blob => downloadBlob(
        blob,
        `transaction-history-${Date.now()}.csv`,
      ))
      .catch((error: Error) => toast.error(error.message));
  };

  return (
    <div className="space-y-4">
      <Card className="rounded-2xl surface-sleek bg-card/50 border-border/50">
        <CardHeader className="space-y-1.5 p-6 pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <CardTitle>Transaction History</CardTitle>
              <CardDescription>Every wallet top-up, bundle purchase, message charge and refund, newest first, with the balance after each one. Failed bundle attempts are listed too.</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 self-start"
              onClick={exportHistoryCsv}
            >
              <Download className="h-4 w-4 mr-2" />
              {" "}
              Export Data
            </Button>
          </div>
          <div className="flex flex-wrap gap-2 pt-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search mobile number, bundle, reference or description..."
                value={txSearch}
                onChange={e => setTxSearch(e.target.value)}
              />
            </div>
            <Select
              value={txStatus}
              onValueChange={value => setTxStatus(value as typeof txStatus)}
            >
              <SelectTrigger className="h-10 rounded-xl px-3.5 w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="success">Success</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={txType}
              onValueChange={value => setTxType(value as typeof txType)}
            >
              <SelectTrigger className="h-10 rounded-xl px-3.5 w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="top_up">Top-ups</SelectItem>
                <SelectItem value="bundle">Bundles</SelectItem>
                <SelectItem value="message">Messages</SelectItem>
                <SelectItem value="refund">Refunds</SelectItem>
              </SelectContent>
            </Select>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">
                  <SlidersHorizontal className="h-4 w-4 mr-2" />
                  {" "}
                  Filter
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-80 p-3 rounded-xl space-y-3"
                align="end"
                sideOffset={8}
              >
                <h4 className="text-xs font-medium text-foreground px-0.5">Only show bundle purchases by...</h4>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium">Carrier</p>
                  <div className="space-y-1.5 pl-0.5">
                    {dataBundleCarriers.map(carrier => (
                      <label
                        key={carrier.value}
                        className="flex items-center gap-2 cursor-pointer select-none"
                      >
                        <Checkbox
                          checked={txDraftCarriers.includes(carrier.value)}
                          onCheckedChange={chk => setTxDraftCarriers(prev => chk
                            ? [
                                ...prev,
                                carrier.value,
                              ]
                            : prev.filter(x => x !== carrier.value))}
                          className="h-3.5 w-3.5"
                        />
                        <span className="text-xs">{carrier.label}</span>
                      </label>
                    ))}
                    {dataBundleCarriers.length === 0 && <p className="text-xs text-muted-foreground">No carriers</p>}
                  </div>
                </div>
                <div className="flex gap-2 pt-2 border-t border-border">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={applyTxFilter}
                  >
                    Apply
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={clearTxFilter}
                  >
                    Show All
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </CardHeader>
        <CardContent className="p-6 pt-0">
          <DataTable
            columns={columns}
            data={historyQuery.data?.data.items ?? []}
            isLoading={historyQuery.isLoading}
            isError={historyQuery.isError}
            errorMessage={historyQuery.error?.message}
            onRetry={() => historyQuery.refetch()}
            emptyState="No transactions match your filters"
            pagination={pagination(historyQuery.data?.data.total ?? 0)}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export default TransactionHistoryPage;
