import type { ColumnDef } from "@tanstack/react-table";
import type { Transaction } from "@/features/wallet/utils/walletLedger";
import { useQuery } from "@tanstack/react-query";
import {
  exportDataBundleWalletLedger,
  getDataBundleWalletBalanceQueryOptions,
  getDataBundleWalletLedgerQueryOptions,
} from "@truckmoov/api/auth";
import {
  downloadBlob, escapeHtml as esc,
} from "@truckmoov/app-core/utils/general-utils";
import {
  formatDate, formatTime, toDateParam,
} from "@truckmoov/app-core/utils/time-utils";
import {
  ArrowDownRight, ArrowUpRight, Download, FileText, SlidersHorizontal as Filter, History, Search,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import { Checkbox } from "@/components/shadcn/checkbox";
import { DataTable } from "@/components/shadcn/data-table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/shadcn/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { ChannelIcon } from "@/features/wallet/components/ui/ChannelIcon";
import {
  LEDGER_QUERY, toTransaction, TYPE_LABEL,
} from "@/features/wallet/utils/walletLedger";

function transactionColumns(): ColumnDef<Transaction>[] {
  return [
    {
      id: "date",
      header: "Date",
      accessorFn: tx => tx.created_at,
      meta: { className: "text-sm" },
      cell: ({ row }) => (
        <>
          <div>{formatDate(row.original.created_at)}</div>
          <div className="text-xs text-muted-foreground">
            {formatTime(row.original.created_at)}
          </div>
        </>
      ),
    },
    {
      accessorKey: "transaction_type",
      header: "Type",
      cell: ({ row }) => {
        const tx = row.original;
        return (
          <Badge
            variant={tx.transaction_type === "debit" ? "destructive" : "default"}
            className={
              tx.transaction_type === "topup" ? "bg-success/10 text-success border-success/20" : ""
            }
          >
            {tx.transaction_type === "debit"
              ? (
                  <ArrowDownRight className="h-3 w-3 mr-1" />
                )
              : (
                  <ArrowUpRight className="h-3 w-3 mr-1" />
                )}
            {TYPE_LABEL[tx.transaction_type] ?? tx.transaction_type}
          </Badge>
        );
      },
    },
    {
      accessorKey: "communication_type",
      header: "Channel",
      cell: ({ row }) => row.original.communication_type && (
        <div className="flex items-center gap-1 capitalize">
          <ChannelIcon channel={row.original.communication_type} />
          {row.original.communication_type}
        </div>
      ),
    },
    {
      id: "details",
      header: "Details",
      enableSorting: false,
      meta: { className: "text-sm text-muted-foreground max-w-[200px] truncate" },
      cell: ({ row }) => {
        const tx = row.original;
        return (
          <>
            {tx.quantity && (
              <span className="mr-2">
                {tx.quantity}
                {" "}
                {tx.communication_type === "call" ? "min" : "msg"}
                {tx.unit_rate_ngn && ` × ₦${tx.unit_rate_ngn}`}
              </span>
            )}
            {tx.description}
          </>
        );
      },
    },
    {
      accessorKey: "amount_ngn",
      header: "Amount",
      meta: { className: "text-right font-medium" },
      cell: ({ row }) => {
        const tx = row.original;
        return (
          <span className={tx.transaction_type === "debit" ? "text-destructive" : "text-success"}>
            {tx.transaction_type === "debit" ? "-" : "+"}
            ₦
            {tx.amount_ngn.toLocaleString()}
          </span>
        );
      },
    },
    {
      accessorKey: "balance_after_ngn",
      header: "Balance",
      meta: { className: "text-right" },
      cell: ({ row }) => `₦${row.original.balance_after_ngn.toLocaleString()}`,
    },
  ];
}

const COLUMNS = transactionColumns();

/** Every top-up and charge, searchable and filterable, with CSV and PDF export. */
export function WalletTransactionsPage() {
  const balanceQuery = useQuery(getDataBundleWalletBalanceQueryOptions());
  const ledgerQuery = useQuery(getDataBundleWalletLedgerQueryOptions(LEDGER_QUERY));
  const transactions = (ledgerQuery.data?.data.items ?? []).map(toTransaction);
  const walletInfo = balanceQuery.data ? { balance: balanceQuery.data.data.balance } : null;

  const [
    txSearch,
    setTxSearch,
  ] = useState("");
  // Applied filter values
  const [
    txTypeEnabled,
    setTxTypeEnabled,
  ] = useState(false);
  const [
    txTypeValue,
    setTxTypeValue,
  ] = useState<string>("all");
  const [
    txChannelEnabled,
    setTxChannelEnabled,
  ] = useState(false);
  const [
    txChannelValue,
    setTxChannelValue,
  ] = useState<string>("all");
  const [
    txAmountEnabled,
    setTxAmountEnabled,
  ] = useState(false);
  const [
    txAmountFrom,
    setTxAmountFrom,
  ] = useState<string>("");
  const [
    txAmountTo,
    setTxAmountTo,
  ] = useState<string>("");
  const [
    txDateEnabled,
    setTxDateEnabled,
  ] = useState(false);
  const [
    txDateFrom,
    setTxDateFrom,
  ] = useState<string>("");
  const [
    txDateTo,
    setTxDateTo,
  ] = useState<string>("");
  // Draft state (used inside the popover before Apply)
  const [
    filterPopoverOpen,
    setFilterPopoverOpen,
  ] = useState(false);
  const [
    draftTypeEnabled,
    setDraftTypeEnabled,
  ] = useState(false);
  const [
    draftType,
    setDraftType,
  ] = useState<string>("all");
  const [
    draftChannelEnabled,
    setDraftChannelEnabled,
  ] = useState(false);
  const [
    draftChannel,
    setDraftChannel,
  ] = useState<string>("all");
  const [
    draftAmountEnabled,
    setDraftAmountEnabled,
  ] = useState(false);
  const [
    draftAmountFrom,
    setDraftAmountFrom,
  ] = useState("");
  const [
    draftAmountTo,
    setDraftAmountTo,
  ] = useState("");
  const [
    draftDateEnabled,
    setDraftDateEnabled,
  ] = useState(false);
  const [
    draftDateFrom,
    setDraftDateFrom,
  ] = useState("");
  const [
    draftDateTo,
    setDraftDateTo,
  ] = useState("");

  const activeFilterCount
    = (txTypeEnabled ? 1 : 0)
      + (txChannelEnabled ? 1 : 0)
      + (txAmountEnabled ? 1 : 0)
      + (txDateEnabled ? 1 : 0);

  const syncDraftsFromApplied = () => {
    setDraftTypeEnabled(txTypeEnabled);
    setDraftType(txTypeValue);
    setDraftChannelEnabled(txChannelEnabled);
    setDraftChannel(txChannelValue);
    setDraftAmountEnabled(txAmountEnabled);
    setDraftAmountFrom(txAmountFrom);
    setDraftAmountTo(txAmountTo);
    setDraftDateEnabled(txDateEnabled);
    setDraftDateFrom(txDateFrom);
    setDraftDateTo(txDateTo);
  };

  const handleApplyFilters = () => {
    setTxTypeEnabled(draftTypeEnabled);
    setTxTypeValue(draftType);
    setTxChannelEnabled(draftChannelEnabled);
    setTxChannelValue(draftChannel);
    setTxAmountEnabled(draftAmountEnabled);
    setTxAmountFrom(draftAmountFrom);
    setTxAmountTo(draftAmountTo);
    setTxDateEnabled(draftDateEnabled);
    setTxDateFrom(draftDateFrom);
    setTxDateTo(draftDateTo);
    setFilterPopoverOpen(false);
  };

  const handleShowAllFilters = () => {
    setTxTypeEnabled(false);
    setTxTypeValue("all");
    setTxChannelEnabled(false);
    setTxChannelValue("all");
    setTxAmountEnabled(false);
    setTxAmountFrom("");
    setTxAmountTo("");
    setTxDateEnabled(false);
    setTxDateFrom("");
    setTxDateTo("");
    setDraftTypeEnabled(false);
    setDraftType("all");
    setDraftChannelEnabled(false);
    setDraftChannel("all");
    setDraftAmountEnabled(false);
    setDraftAmountFrom("");
    setDraftAmountTo("");
    setDraftDateEnabled(false);
    setDraftDateFrom("");
    setDraftDateTo("");
    setFilterPopoverOpen(false);
  };

  const q = txSearch.trim().toLowerCase();
  const amtFrom = txAmountEnabled && txAmountFrom !== "" ? Number.parseFloat(txAmountFrom) : null;
  const amtTo = txAmountEnabled && txAmountTo !== "" ? Number.parseFloat(txAmountTo) : null;
  const dateFrom = txDateEnabled && txDateFrom ? new Date(txDateFrom) : null;
  const dateTo = txDateEnabled && txDateTo ? new Date(`${txDateTo}T23:59:59`) : null;
  const filteredTransactions = transactions.filter((tx) => {
    const type = (tx.transaction_type || "").toLowerCase();
    if (txTypeEnabled && txTypeValue !== "all" && type !== txTypeValue)
      return false;
    const ch = (tx.communication_type || "").toLowerCase();
    if (txChannelEnabled && txChannelValue !== "all") {
      const matchKey = ch && [
        "call",
        "sms",
        "whatsapp",
        "email",
      ].includes(ch)
        ? ch
        : "other";
      if (matchKey !== txChannelValue)
        return false;
    }
    if (amtFrom !== null && tx.amount_ngn < amtFrom)
      return false;
    if (amtTo !== null && tx.amount_ngn > amtTo)
      return false;
    if (dateFrom || dateTo) {
      const d = new Date(tx.created_at);
      if (dateFrom && d < dateFrom)
        return false;
      if (dateTo && d > dateTo)
        return false;
    }
    if (q) {
      const hay = `${tx.description || ""} ${tx.communication_type || ""} ${tx.transaction_type || ""}`.toLowerCase();
      if (!hay.includes(q))
        return false;
    }
    return true;
  });

  const exportToCSV = async () => {
    const channel = txChannelEnabled && txChannelValue !== "all" ? txChannelValue : null;
    const category = txTypeEnabled && txTypeValue === "topup"
      ? "top_up"
      : channel === "call" ? "voice" : channel === "sms" || channel === "whatsapp" ? channel : undefined;
    try {
      downloadBlob(
        await exportDataBundleWalletLedger({
          category,
          direction: txTypeEnabled && txTypeValue !== "all" ? (txTypeValue === "debit" ? "debit" : "credit") : undefined,
          from: dateFrom?.toISOString(),
          to: dateTo?.toISOString(),
        }),
        `wallet-transactions-${toDateParam(new Date())}.csv`,
      );
      toast.success("CSV exported successfully");
    }
    catch {
      toast.error("CSV export failed. Try again.");
    }
  };

  const exportToPDF = () => {
    if (transactions.length === 0) {
      toast.error("No transactions to export");
      return;
    }

    // Create a printable HTML document
    const totalDebits = transactions.filter(tx => tx.transaction_type === "debit").reduce(
      (sum, tx) => sum + tx.amount_ngn,
      0,
    );
    const totalCredits = transactions.filter(tx => tx.transaction_type !== "debit").reduce(
      (sum, tx) => sum + tx.amount_ngn,
      0,
    );

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Wallet Transaction History</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; color: #333; }
            h1 { color: #1e293b; border-bottom: 2px solid #3b82f6; padding-bottom: 10px; }
            .summary { display: flex; gap: 20px; margin: 20px 0; }
            .summary-card { background: #f8fafc; padding: 15px; border-radius: 8px; flex: 1; }
            .summary-card h3 { margin: 0 0 5px 0; font-size: 12px; color: #64748b; text-transform: uppercase; }
            .summary-card p { margin: 0; font-size: 24px; font-weight: bold; }
            .debit { color: #ef4444; }
            .credit { color: #22c55e; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px; }
            th { background: #f1f5f9; padding: 10px; text-align: left; border-bottom: 2px solid #e2e8f0; }
            td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
            .text-right { text-align: right; }
            .footer { margin-top: 30px; text-align: center; color: #64748b; font-size: 11px; }
            @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
          </style>
        </head>
        <body>
          <h1>Wallet Transaction History</h1>
          <p style="color: #64748b;">Generated on ${esc(new Date().toLocaleString())}</p>
          
          <div class="summary">
            <div class="summary-card">
              <h3>Current Balance</h3>
              <p>₦${esc((walletInfo?.balance || 0).toLocaleString())}</p>
            </div>
            <div class="summary-card">
              <h3>Total Spent</h3>
              <p class="debit">₦${esc(totalDebits.toLocaleString())}</p>
            </div>
            <div class="summary-card">
              <h3>Total Top-ups</h3>
              <p class="credit">₦${esc(totalCredits.toLocaleString())}</p>
            </div>
          </div>
          
          <table>
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Type</th>
                <th>Channel</th>
                <th>Details</th>
                <th class="text-right">Amount</th>
                <th class="text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              ${transactions.map(tx => `
                <tr>
                  <td>${esc(new Date(tx.created_at).toLocaleString())}</td>
                  <td>${esc(TYPE_LABEL[tx.transaction_type] ?? tx.transaction_type)}</td>
                  <td>${esc(tx.communication_type || "-")}</td>
                  <td>${tx.quantity ? `${esc(tx.quantity)} ${tx.communication_type === "call" ? "min" : "msg"}` : ""} ${esc(tx.description)}</td>
                  <td class="text-right ${tx.transaction_type === "debit" ? "debit" : "credit"}">
                    ${tx.transaction_type === "debit" ? "-" : "+"}₦${esc(tx.amount_ngn.toLocaleString())}
                  </td>
                  <td class="text-right">₦${esc(tx.balance_after_ngn.toLocaleString())}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
          
          <div class="footer">
            <p>FleetPro Fleet Management System - Wallet Statement</p>
          </div>
        </body>
      </html>
    `;

    const printWindow = window.open(
      "",
      "_blank",
    );
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(
        () => {
          printWindow.print();
        },
        250,
      );
      toast.success("PDF export opened - use Print to save as PDF");
    }
    else {
      toast.error("Please allow popups to export PDF");
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Transaction History
            </CardTitle>
            <CardDescription>Latest 100 entries. Export as CSV for the full history.</CardDescription>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
              >
                <Download className="h-4 w-4 mr-2" />
                Export Data
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={exportToCSV}>
                <FileText className="h-4 w-4 mr-2" />
                Export as CSV
              </DropdownMenuItem>
              <DropdownMenuItem onClick={exportToPDF}>
                <FileText className="h-4 w-4 mr-2" />
                Export as PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex items-center gap-2 mt-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search transactions..."
              value={txSearch}
              onChange={e => setTxSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Popover
            open={filterPopoverOpen}
            onOpenChange={(o) => {
              if (o)
                syncDraftsFromApplied();
              setFilterPopoverOpen(o);
            }}
          >
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
              >
                <Filter className="h-4 w-4 mr-2" />
                Filter
                {activeFilterCount > 0 && (
                  <Badge
                    variant="secondary"
                    className="ml-2 h-5 px-1.5"
                  >
                    {activeFilterCount}
                  </Badge>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-80 space-y-4 max-h-[70vh] overflow-y-auto"
            >
              <h4 className="text-xs font-medium text-foreground px-0.5">Only show transactions by...</h4>

              {/* Type */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="flt-tx-type"
                    checked={draftTypeEnabled}
                    onCheckedChange={c => setDraftTypeEnabled(c === true)}
                  />
                  <Label
                    htmlFor="flt-tx-type"
                    className="text-sm cursor-pointer"
                  >
                    Type
                  </Label>
                </div>
                <Select
                  value={draftType}
                  onValueChange={setDraftType}
                  disabled={!draftTypeEnabled}
                >
                  <SelectTrigger><SelectValue placeholder="Any type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Any type</SelectItem>
                    <SelectItem value="topup">Top-up</SelectItem>
                    <SelectItem value="credit">Credit</SelectItem>
                    <SelectItem value="debit">Debit</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Channel */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="flt-tx-ch"
                    checked={draftChannelEnabled}
                    onCheckedChange={c => setDraftChannelEnabled(c === true)}
                  />
                  <Label
                    htmlFor="flt-tx-ch"
                    className="text-sm cursor-pointer"
                  >
                    Channel
                  </Label>
                </div>
                <Select
                  value={draftChannel}
                  onValueChange={setDraftChannel}
                  disabled={!draftChannelEnabled}
                >
                  <SelectTrigger><SelectValue placeholder="Any channel" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Any channel</SelectItem>
                    <SelectItem value="call">Call</SelectItem>
                    <SelectItem value="sms">SMS</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Amount */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="flt-tx-amt"
                    checked={draftAmountEnabled}
                    onCheckedChange={c => setDraftAmountEnabled(c === true)}
                  />
                  <Label
                    htmlFor="flt-tx-amt"
                    className="text-sm cursor-pointer"
                  >
                    Amount (₦)
                  </Label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    placeholder="From"
                    disabled={!draftAmountEnabled}
                    value={draftAmountFrom}
                    onChange={e => setDraftAmountFrom(e.target.value)}
                  />
                  <Input
                    type="number"
                    placeholder="To"
                    disabled={!draftAmountEnabled}
                    value={draftAmountTo}
                    onChange={e => setDraftAmountTo(e.target.value)}
                  />
                </div>
              </div>

              {/* Date */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="flt-tx-date"
                    checked={draftDateEnabled}
                    onCheckedChange={c => setDraftDateEnabled(c === true)}
                  />
                  <Label
                    htmlFor="flt-tx-date"
                    className="text-sm cursor-pointer"
                  >
                    Date
                  </Label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="date"
                    disabled={!draftDateEnabled}
                    value={draftDateFrom}
                    onChange={e => setDraftDateFrom(e.target.value)}
                  />
                  <Input
                    type="date"
                    disabled={!draftDateEnabled}
                    value={draftDateTo}
                    onChange={e => setDraftDateTo(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2 border-t border-border">
                <Button
                  onClick={handleApplyFilters}
                  className="flex-1"
                >
                  Apply
                </Button>
                <Button
                  variant="outline"
                  onClick={handleShowAllFilters}
                  className="flex-1"
                >
                  Show All
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </CardHeader>
      <CardContent>
        <DataTable
          columns={COLUMNS}
          data={filteredTransactions}
          hasActiveFilters={transactions.length > 0}
          emptyState="No transactions yet"
          filteredEmptyState="No transactions match your filters"
        />
      </CardContent>
    </Card>
  );
}
