import {
  useTenantBillingActivity, useTenantInvoice, useTenantInvoices, useTenantLicence,
} from "@truckmoov/api/billing";
import { cycleOfValidity } from "@truckmoov/app-core/apply/subscriptionPlan";
import { Search } from "lucide-react";
import { useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Input } from "@/components/shadcn/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { CurrentPlanCard } from "@/features/billing/components/ui/CurrentPlanCard";
import { SubscriptionLifecycleCard } from "@/features/billing/components/ui/SubscriptionLifecycleCard";
import { useDebouncedValue } from "@/features/data-bundle/utils/dataBundle";
import { FleetTablePager } from "@/features/fleet/components/ui/FleetTablePager";
import { shortReference } from "@/lib/shortReference";
import { cn } from "@/lib/utils";
import {
  formatDate, formatDay, ngn, planBaseName, planLineOf,
} from "../../utils/billingHelpers";
import {
  BILLING_CARD, BILLING_CARD_TITLE, BILLING_PAGE_SIZE, BILLING_TABLE, TableStateRows,
} from "../../utils/billingShared";

const thousands = (v: number) => `${Math.round(v / 1000)}k`;
const DAY_MS = 86_400_000;

function InsightCard({
  title, description, className, children,
}: {
  title: string; description: string; className?: string; children: React.ReactNode;
}) {
  return (
    <div className={cn(
      BILLING_CARD,
      className,
    )}
    >
      <div className="flex flex-col space-y-1.5 p-6">
        <h3 className={BILLING_CARD_TITLE}>{title}</h3>
        <p className="text-sm text-muted-foreground mt-1">{description}</p>
      </div>
      <div className="p-6 pt-0 h-[280px] overflow-hidden">{children}</div>
    </div>
  );
}

/**
 * The design's current-subscription insights: the current plan's charge at full price (the
 * plan line and its VAT, never the devices or installation on the same invoice), and how much
 * of the paid period is left. Validity shows only once that invoice is paid in full.
 */
function CurrentSubscriptionInsights() {
  const licence = useTenantLicence();
  const plan = licence.data?.data;
  const invoices = useTenantInvoices({
    params: {
      status: "all", q: plan?.invoiceNumber ?? undefined, page: 1, pageSize: BILLING_PAGE_SIZE,
    },
  });
  const invoice = plan?.invoiceNumber
    ? invoices.data?.data.items.find(inv => inv.number === plan.invoiceNumber)
    : undefined;
  const detail = useTenantInvoice(invoice?.id ?? "").data?.data;

  if (licence.isLoading || (plan?.invoiceNumber && invoices.isLoading))
    return <Skeleton className="h-[380px] w-full rounded-2xl" />;
  if (!plan)
    return null;

  const planLine = detail ? planLineOf(detail.lines) : undefined;
  const planCharge = planLine
    ? planLine.lineTotalNgn + Math.round(planLine.lineTotalNgn * detail!.taxRateBp / 10_000)
    : undefined;

  const cycle = cycleOfValidity(plan.validityDays) === "annual" ? "Annual" : "Monthly";
  const fullyPaid = invoice?.status === "paid";
  const duration = Math.max(
    0,
    Math.round((Date.parse(plan.periodEnd) - Date.parse(plan.periodStart)) / DAY_MS),
  );
  const remaining = Math.max(
    0,
    Math.min(
      duration,
      plan.daysLeft,
    ),
  );
  const billed = invoice && planCharge != null ? [
    {
      period: `${cycle} subscription`, billed: planCharge,
    },
  ] : [];
  const days = fullyPaid
    ? [
        {
          name: "Days elapsed", value: duration - remaining, color: "hsl(var(--muted-foreground))",
        },
        {
          name: "Days remaining", value: remaining, color: "hsl(var(--primary))",
        },
      ].filter(d => d.value > 0)
    : [];

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <InsightCard
        title="Current Subscription Payment"
        description={invoice
          ? `${planBaseName(plan.planName)} · ${cycle} · ${invoice.number}. Full price for the selected billing cycle. Payment status: ${fullyPaid ? "Paid in full" : "Awaiting full payment"}.`
          : "No current subscription invoice is available."}
        className="lg:col-span-2"
      >
        {billed.length
          ? (
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart data={billed}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="hsl(var(--border))"
                  />
                  <XAxis
                    dataKey="period"
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    width={70}
                    tickFormatter={thousands}
                  />
                  <Tooltip formatter={v => ngn(Number(v))} />
                  <Legend />
                  <Bar
                    dataKey="billed"
                    name="Full subscription price"
                    fill="hsl(var(--primary))"
                    radius={[
                      6,
                      6,
                      0,
                      0,
                    ]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )
          : <p className="text-sm text-muted-foreground">No current subscription payment data.</p>}
      </InsightCard>

      <InsightCard
        title="Current Subscription Validity"
        description={invoice
          ? `${cycle} period: ${formatDay(plan.periodStart)} to ${formatDay(plan.periodEnd)}. ${remaining} of ${duration} days remaining.`
          : "No current subscription period is available."}
      >
        {days.length
          ? (
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <PieChart>
                  <Pie
                    data={days}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                    isAnimationActive={false}
                  >
                    {days.map(d => (
                      <Cell
                        key={d.name}
                        fill={d.color}
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={v => `${v} days`} />
                  <Legend
                    verticalAlign="bottom"
                    height={48}
                    iconSize={8}
                  />
                </PieChart>
              </ResponsiveContainer>
            )
          : <p className="text-sm text-muted-foreground">Subscription validity begins after full payment is confirmed.</p>}
      </InsightCard>
    </div>
  );
}

function Impact({ value }: { value: number | null }) {
  if (value === null)
    return <span className="text-muted-foreground">No charge</span>;
  return value < 0
    ? <span className="text-emerald-600">{`−${ngn(Math.abs(value))}`}</span>
    : <span>{`+${ngn(value)}`}</span>;
}

function SubscriptionActivity() {
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    eventFilter,
    setEventFilter,
  ] = useState("all");
  const [
    page,
    setPage,
  ] = useState(1);
  const q = useDebouncedValue(search.trim());

  const activity = useTenantBillingActivity({
    params: {
      q: q || undefined, event: eventFilter === "all" ? undefined : eventFilter, page, pageSize: BILLING_PAGE_SIZE,
    },
  });
  const list = activity.data?.data;
  const rows = list?.items ?? [];

  return (
    <div className={BILLING_CARD}>
      <div className="flex flex-col p-6 pb-4 space-y-4">
        <h3 className={BILLING_CARD_TITLE}>Subscription Activity</h3>
        <p className="text-sm text-muted-foreground">Renewals, billing cycle changes and payments on your subscription.</p>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search activity, billing cycle or invoice"
              className="pl-9 rounded-xl"
            />
          </div>
          <Select
            value={eventFilter}
            onValueChange={(v) => {
              setEventFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-10 px-3.5 w-full sm:w-56 rounded-xl">
              <SelectValue placeholder="All events" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All events</SelectItem>
              {[...(list?.events ?? [])].sort().map(e => (
                <SelectItem
                  key={e}
                  value={e}
                >
                  {e}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="p-6 pt-0">
        <div className="rounded-2xl border border-border overflow-x-auto">
          <Table className={BILLING_TABLE}>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Event</TableHead>
                <TableHead>Billing cycle</TableHead>
                <TableHead>Related resource</TableHead>
                <TableHead className="text-right">Financial impact</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableStateRows
                colSpan={5}
                isLoading={activity.isLoading}
                isError={activity.isError}
                errorMessage="Could not load your billing activity."
                onRetry={() => activity.refetch()}
                isEmpty={rows.length === 0}
                emptyMessage="No activity matches your filters."
              />
              {!activity.isLoading && !activity.isError && rows.map(a => (
                <TableRow key={a.id}>
                  <TableCell className="whitespace-nowrap">{formatDate(a.date)}</TableCell>
                  <TableCell className="font-medium">{a.event}</TableCell>
                  {/* ponytail: activity rows carry no billing cycle (needs cycle on GET /auth/billing/activity). */}
                  <TableCell>-</TableCell>
                  <TableCell className="text-muted-foreground">{shortReference(a.resource)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    <Impact value={a.impactNgn} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {list && (
          <FleetTablePager
            page={page}
            pageSize={BILLING_PAGE_SIZE}
            total={list.total}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  );
}

export function BillingOverviewTab() {
  return (
    <div className="space-y-6">
      <CurrentPlanCard />
      <SubscriptionLifecycleCard />
      <CurrentSubscriptionInsights />
      <SubscriptionActivity />
    </div>
  );
}
