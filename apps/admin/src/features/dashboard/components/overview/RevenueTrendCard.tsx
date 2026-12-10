import { useQuery } from "@tanstack/react-query";
import {
  getSystemRevenueByMonthQueryOptions,
  getSystemTenantGrowthQueryOptions,
} from "@truckmoov/api/auth";
import {
  Calendar,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import {
  CHART_TOOLTIP_STYLE,
  formatMonthLabel,
} from "./overviewFormat";
import { WidgetBody } from "./WidgetBody";

const MONTH_OPTIONS = [
  3,
  6,
  12,
] as const;

/** Revenue & Tenant Growth — cash collected and tenants onboarded per Africa/Lagos month. */
export function RevenueTrendCard() {
  const [
    months,
    setMonths,
  ] = useState<number>(12);
  const revenue = useQuery(getSystemRevenueByMonthQueryOptions(months));
  // One extra month so the first plotted month has a base to subtract.
  const growth = useQuery(getSystemTenantGrowthQueryOptions(months + 1));
  const cumulative = new Map((growth.data?.data.months ?? []).map(m => [
    m.month,
    m.tenants,
  ]));
  const growthMonths = growth.data?.data.months ?? [];
  const newTenants = new Map(growthMonths.slice(1).map((m, i) => [
    m.month,
    m.tenants - (growthMonths[i]?.tenants ?? 0),
  ]));
  const revenueData = (revenue.data?.data.months ?? []).map(entry => ({
    month: formatMonthLabel(entry.month),
    revenueNGN: entry.collectedNgn,
    newTenants: cumulative.has(entry.month) ? (newTenants.get(entry.month) ?? 0) : null,
  }));

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Revenue & Tenant Growth
            </CardTitle>
            <CardDescription>Cash collected (NGN) and tenants onboarded per month</CardDescription>
          </div>
          <Select
            value={String(months)}
            onValueChange={v => setMonths(Number(v))}
          >
            <SelectTrigger
              className="w-[160px] h-8"
              aria-label="Months shown"
            >
              <Calendar className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTH_OPTIONS.map(m => (
                <SelectItem
                  key={m}
                  value={String(m)}
                >
                  {`Last ${m} Months`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <WidgetBody
          isLoading={revenue.isLoading || growth.isLoading}
          isError={revenue.isError || growth.isError}
          onRetry={() => {
            void revenue.refetch();
            void growth.refetch();
          }}
          skeletonClassName="h-[300px] w-full"
        >
          <ResponsiveContainer
            width="100%"
            height={300}
          >
            <AreaChart data={revenueData}>
              <defs>
                <linearGradient
                  id="colorRevenue"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="5%"
                    stopColor="hsl(var(--primary))"
                    stopOpacity={0.3}
                  />
                  <stop
                    offset="95%"
                    stopColor="hsl(var(--primary))"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(var(--border))"
              />
              <XAxis
                dataKey="month"
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
              />
              <YAxis
                yAxisId="revenue"
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickFormatter={(value: number) => `₦${(value / 1000000).toFixed(1)}M`}
              />
              <YAxis
                yAxisId="tenants"
                orientation="right"
                allowDecimals={false}
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                formatter={(value: number, name: string) => name === "revenueNGN"
                  ? [
                      `₦${value.toLocaleString()}`,
                      "Revenue",
                    ]
                  : [
                      value,
                      "New tenants",
                    ]}
              />
              <Area
                yAxisId="revenue"
                type="monotone"
                dataKey="revenueNGN"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorRevenue)"
              />
              <Area
                yAxisId="tenants"
                type="monotone"
                dataKey="newTenants"
                stroke="hsl(var(--chart-3))"
                strokeWidth={2}
                fillOpacity={0}
              />
            </AreaChart>
          </ResponsiveContainer>
        </WidgetBody>
      </CardContent>
    </Card>
  );
}
