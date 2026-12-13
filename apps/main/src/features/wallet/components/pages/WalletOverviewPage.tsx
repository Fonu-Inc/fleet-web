import { useQuery } from "@tanstack/react-query";
import {
  getCommunicationsWalletRatesQueryOptions,
  getCommunicationsWalletSpendBreakdownQueryOptions,
  getDataBundleAutoTopupQueryOptions,
  getDataBundleWalletBalanceQueryOptions,
  getDataBundleWalletLedgerQueryOptions,
} from "@truckmoov/api/auth";
import {
  startOfMonth, toDateParam,
} from "@truckmoov/app-core/utils/time-utils";
import {
  AlertTriangle, ArrowDownRight, ArrowUpRight, CreditCard, TrendingUp, Wallet,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/shadcn/badge";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { AutoTopupSettings } from "@/features/wallet/components/ui/AutoTopupSettings";
import { ChannelIcon } from "@/features/wallet/components/ui/ChannelIcon";
import { SpendingLimitSettings } from "@/features/wallet/components/ui/SpendingLimitSettings";
import { UsageAnalyticsChart } from "@/features/wallet/components/ui/UsageAnalyticsChart";
import {
  CHANNEL_BY_CATEGORY, LEDGER_QUERY, toTransaction,
} from "@/features/wallet/utils/walletLedger";

type UsageRange = "today" | "yesterday" | "last_7_days" | "last_30_days" | "last_90_days";
const USAGE_RANGE_OPTIONS: {
  value: UsageRange; label: string;
}[] = [
  {
    value: "today", label: "Today",
  },
  {
    value: "yesterday", label: "Yesterday",
  },
  {
    value: "last_7_days", label: "Last 7 days",
  },
  {
    value: "last_30_days", label: "Last 30 days",
  },
  {
    value: "last_90_days", label: "Last 90 days",
  },
];

function usageRangeBounds(range: UsageRange): {
  start: Date; end: Date;
} {
  const end = new Date();
  const start = new Date(end);
  start.setHours(
    0,
    0,
    0,
    0,
  );
  switch (range) {
    case "today":
      return {
        start, end,
      };
    case "yesterday": {
      const yesterdayStart = new Date(start);
      yesterdayStart.setDate(yesterdayStart.getDate() - 1);
      const yesterdayEnd = new Date(start);
      yesterdayEnd.setMilliseconds(-1);
      return {
        start: yesterdayStart, end: yesterdayEnd,
      };
    }
    case "last_7_days":
      start.setDate(start.getDate() - 6);
      return {
        start, end,
      };
    case "last_30_days":
      start.setDate(start.getDate() - 29);
      return {
        start, end,
      };
    case "last_90_days":
      start.setDate(start.getDate() - 89);
      return {
        start, end,
      };
  }
}

type ServerRate = {
  channel: string; unit: string; rateKobo: number; enabled: boolean;
};

// Voice and AI are not live yet, so nothing is charged for them.
const COMING_SOON_CHANNELS = new Set([
  "call",
  "voice",
  "ai",
]);

const BREAKDOWN_CHANNEL: Record<string, string> = {
  voice: "call", data_bundle: "data bundles",
};

const PANEL = "bg-card/50 border-border/50";

function naira(amount: number): string {
  return `₦${amount.toLocaleString()}`;
}

/** Balance and this month first, then the controls that keep it funded, then where it went. */
export function WalletOverviewPage() {
  const tenantId = useAuthStore(s => s.user?.tenantId) || "default";
  const [
    {
      monthStart, today,
    },
  ] = useState(() => {
    const now = new Date();
    return {
      monthStart: startOfMonth(now)!.toISOString(), today: toDateParam(now),
    };
  });
  const [
    usageRange,
    setUsageRange,
  ] = useState<UsageRange>("last_30_days");
  const [
    rateFilter,
    setRateFilter,
  ] = useState("all");

  const balanceQuery = useQuery(getDataBundleWalletBalanceQueryOptions());
  const autoTopupQuery = useQuery(getDataBundleAutoTopupQueryOptions());
  const ledgerQuery = useQuery(getDataBundleWalletLedgerQueryOptions(LEDGER_QUERY));
  const monthSpendQuery = useQuery(getCommunicationsWalletSpendBreakdownQueryOptions({
    params: {
      range: "custom", startDate: toDateParam(monthStart), endDate: today,
    },
  }));
  const monthDebitsQuery = useQuery(getDataBundleWalletLedgerQueryOptions({
    params: {
      direction: "debit", from: monthStart, limit: 1,
    },
  }));
  // shortcut: sums at most 100 top-ups in a month; add a server sum if a tenant tops up more often.
  const monthTopupsQuery = useQuery(getDataBundleWalletLedgerQueryOptions({
    params: {
      category: "top_up", from: monthStart, limit: 100,
    },
  }));
  const ratesQuery = useQuery(getCommunicationsWalletRatesQueryOptions());
  const bounds = usageRangeBounds(usageRange);
  const usageQuery = useQuery(getCommunicationsWalletSpendBreakdownQueryOptions({
    params: {
      range: "custom", startDate: toDateParam(bounds.start), endDate: toDateParam(bounds.end),
    },
  }));

  const refetchAll = () => {
    void balanceQuery.refetch();
    void autoTopupQuery.refetch();
    void ledgerQuery.refetch();
  };

  const balance = balanceQuery.data?.data.balance ?? 0;
  const lowBalanceThreshold = autoTopupQuery.data?.data.thresholdAmount ?? 0;
  const transactions = (ledgerQuery.data?.data.items ?? []).map(toTransaction);
  const monthTopups = monthTopupsQuery.data?.data.items ?? [];
  const usageByType = (usageQuery.data?.data.breakdown ?? []).filter(b => b.amount > 0);
  const usageRangeLabel = USAGE_RANGE_OPTIONS.find(o => o.value === usageRange)?.label.toLowerCase();
  const rates = ((ratesQuery.data?.data ?? []) as ServerRate[])
    .filter(r => r.enabled && r.channel !== "iot_sim")
    .map(r => ({
      type: CHANNEL_BY_CATEGORY[r.channel] ?? r.channel, naira: r.rateKobo / 100, unit: r.unit,
    }));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="md:col-span-2 bg-gradient-to-br from-primary/10 via-primary/5 to-background border-primary/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Wallet className="h-4 w-4" />
              Current Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            {balanceQuery.isPending
              ? <Skeleton className="h-10 w-40" />
              : <p className={`text-4xl font-bold ${balance < 0 ? "text-destructive" : ""}`}>{naira(balance)}</p>}
            {balanceQuery.data && balance < lowBalanceThreshold && (
              <div className="mt-4 flex items-center gap-2 text-warning bg-warning/10 rounded-lg px-3 py-2">
                <AlertTriangle className="h-4 w-4" />
                <span className="text-sm">Low balance. Top up to keep messages and bundles running.</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className={PANEL}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <ArrowDownRight className="h-4 w-4 text-destructive" />
              Spent This Month
            </CardTitle>
          </CardHeader>
          <CardContent>
            {monthSpendQuery.isPending
              ? <Skeleton className="h-8 w-28" />
              : <p className="text-2xl font-bold">{naira(monthSpendQuery.data?.data.total ?? 0)}</p>}
            <p className="text-xs text-muted-foreground mt-1">
              {monthDebitsQuery.isPending ? <Skeleton className="h-3 w-20" /> : `${monthDebitsQuery.data?.data.total ?? 0} charges`}
            </p>
          </CardContent>
        </Card>

        <Card className={PANEL}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <ArrowUpRight className="h-4 w-4 text-success" />
              Topped Up This Month
            </CardTitle>
          </CardHeader>
          <CardContent>
            {monthTopupsQuery.isPending
              ? <Skeleton className="h-8 w-28" />
              : (
                  <p className="text-2xl font-bold text-success">
                    {naira(monthTopups.reduce(
                      (sum, tx) => sum + tx.amount,
                      0,
                    ))}
                  </p>
                )}
            <p className="text-xs text-muted-foreground mt-1">
              {monthTopupsQuery.isPending ? <Skeleton className="h-3 w-20" /> : `${monthTopupsQuery.data?.data.total ?? 0} top-ups`}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <AutoTopupSettings
          tenantId={tenantId}
          onSettingsUpdated={refetchAll}
        />
        <SpendingLimitSettings
          tenantId={tenantId}
          onUpdate={refetchAll}
        />
      </div>

      <UsageAnalyticsChart transactions={transactions} />

      <div className="grid gap-4 md:grid-cols-2">
        <Card className={PANEL}>
          <CardHeader>
            <div className="flex flex-nowrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="h-4 w-4 text-primary shrink-0" />
                  Usage Breakdown
                </CardTitle>
                <CardDescription className="text-xs">
                  Spend by channel for the
                  {" "}
                  {usageRangeLabel}
                </CardDescription>
              </div>
              <Select
                value={usageRange}
                onValueChange={v => setUsageRange(v as UsageRange)}
              >
                <SelectTrigger className="h-8 w-[130px] shrink-0 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {USAGE_RANGE_OPTIONS.map(opt => (
                    <SelectItem
                      key={opt.value}
                      value={opt.value}
                      className="text-xs"
                    >
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {usageQuery.isPending && <Skeleton className="h-14 w-full" />}
            {!usageQuery.isPending && usageByType.length === 0 && (
              <p className="text-muted-foreground text-center py-4">No spend in this range</p>
            )}
            {usageByType.map(({
              channel, amount, percentage,
            }) => {
              const type = BREAKDOWN_CHANNEL[channel] ?? CHANNEL_BY_CATEGORY[channel] ?? channel;
              return (
                <div
                  key={channel}
                  className="flex items-center justify-between rounded-lg bg-muted/50 p-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-primary/10 p-2 text-primary">
                      <ChannelIcon channel={channel} />
                    </div>
                    <div>
                      <p className="font-medium capitalize">{type}</p>
                      <p className="text-sm text-muted-foreground">
                        {percentage}
                        % of spend
                      </p>
                    </div>
                  </div>
                  <p className="font-semibold">{naira(amount)}</p>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className={PANEL}>
          <CardHeader>
            <div className="flex flex-nowrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CreditCard className="h-4 w-4 text-primary shrink-0" />
                  Current Rates
                </CardTitle>
                <CardDescription className="text-xs">What each message or minute costs</CardDescription>
              </div>
              <Select
                value={rateFilter}
                onValueChange={setRateFilter}
              >
                <SelectTrigger className="h-8 w-[130px] shrink-0 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All channels</SelectItem>
                  {rates.map(rate => (
                    <SelectItem
                      key={rate.type}
                      value={rate.type}
                      className="capitalize"
                    >
                      {rate.type.replace(
                        /_/g,
                        " ",
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {ratesQuery.isPending && <Skeleton className="h-14 w-full" />}
            {!ratesQuery.isPending && rates.length === 0 && (
              <p className="text-muted-foreground text-center py-4">No rates configured</p>
            )}
            {rates
              .filter(rate => rateFilter === "all" || rate.type === rateFilter)
              .map(rate => (
                <div
                  key={rate.type}
                  className="flex items-center justify-between rounded-lg border border-border/50 p-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-primary/10 p-2 text-primary">
                      <ChannelIcon channel={rate.type} />
                    </div>
                    <span className="font-medium capitalize">{rate.type}</span>
                  </div>
                  {COMING_SOON_CHANNELS.has(rate.type)
                    ? (
                        <Badge
                          variant="outline"
                          className="text-[10px] uppercase"
                        >
                          Coming soon
                        </Badge>
                      )
                    : (
                        <div className="text-right">
                          <p className="font-semibold">{naira(rate.naira)}</p>
                          <p className="text-xs text-muted-foreground">{rate.unit === "per_minute" ? "per minute" : "per message"}</p>
                        </div>
                      )}
                </div>
              ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
