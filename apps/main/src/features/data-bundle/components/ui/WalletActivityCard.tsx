import type { ColumnDef } from "@tanstack/react-table";
import type { DataBundleLedgerEntry } from "@truckmoov/api/auth";
import {
  keepPreviousData, useQuery,
} from "@tanstack/react-query";
import { getDataBundleWalletLedgerQueryOptions } from "@truckmoov/api/auth";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import { DataTable } from "@/components/shadcn/data-table";
import { formatNgn } from "@/features/data-bundle/utils/dataBundle";

const columns: ColumnDef<DataBundleLedgerEntry>[] = [
  {
    accessorKey: "createdAt",
    header: "Date",
    cell: ({ row }) => <span className="whitespace-nowrap text-sm">{new Date(row.original.createdAt).toLocaleString()}</span>,
  },
  {
    accessorKey: "reason",
    header: "Description",
    cell: ({ row }) => (
      <div className="min-w-0">
        <p className="truncate text-sm">{row.original.reason}</p>
        {row.original.reference && <p className="truncate text-xs text-muted-foreground">{row.original.reference}</p>}
      </div>
    ),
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
    accessorKey: "balanceAfter",
    header: "Balance",
    cell: ({ row }) => <span className="whitespace-nowrap text-sm tabular-nums">{formatNgn(row.original.balanceAfter)}</span>,
  },
];

/** Every movement on the shared wallet (top-ups, bundle and message charges, refunds), so the balance can be traced. */
export function WalletActivityCard() {
  const {
    page, pageSize, pagination,
  } = useServerPagination([]);
  const ledger = useQuery({
    ...getDataBundleWalletLedgerQueryOptions({
      params: {
        page,
        limit: pageSize,
      },
    }),
    placeholderData: keepPreviousData,
  });
  return (
    <Card className="rounded-2xl surface-sleek bg-card/50 border-border/50">
      <CardHeader className="space-y-1.5 p-6 pb-4">
        <CardTitle>Wallet activity</CardTitle>
        <CardDescription>Every top-up and charge on the wallet shared by bundles and communications, with the balance after each one.</CardDescription>
      </CardHeader>
      <CardContent className="p-6 pt-0">
        <DataTable
          columns={columns}
          data={ledger.data?.data.items ?? []}
          isLoading={ledger.isLoading}
          isError={ledger.isError}
          errorMessage={ledger.error?.message}
          onRetry={() => ledger.refetch()}
          emptyState="No wallet activity yet"
          pagination={pagination(ledger.data?.data.total ?? 0)}
        />
      </CardContent>
    </Card>
  );
}
