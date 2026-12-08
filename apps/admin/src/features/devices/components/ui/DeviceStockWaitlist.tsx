import type {
  StockOffer, StockStatus, StockWaitlistRow,
} from "@truckmoov/api/auth/device-stock";
import type {
  FilterField, FilterValues,
} from "@/components/shadcn/table-toolbar";
import {
  useMutation, useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  assignPaidStock, deviceStockSummary, getStockWaitlist, resendStockEmail,
  STOCK_WAITLIST_STATUSES, stockWaitlistDetail,
} from "@truckmoov/api/auth/device-stock";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import {
  ClipboardCheck, Package, PackageCheck, Users,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { StatCard } from "@/components/dashboard/StatCard";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/shadcn/card";
import { Checkbox } from "@/components/shadcn/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { ExportButton } from "@/components/shadcn/export-button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";

const stockKey = ["platform-device-stock"] as const;
const queueKey = ["platform-stock-waitlist"] as const;
const model = (r: Pick<StockWaitlistRow, "manufacturer" | "model">) => `${r.manufacturer} ${r.model}`;
function errorText(error: unknown) {
  const msg = (error as { message?: string } | null)?.message;
  return msg || "Could not complete that action. Try again.";
}
function Kpi({
  label, value,
}: {
  label: string; value: number;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

export function DeviceStockInventorySummary() {
  const {
    data, isPending, isError, refetch,
  } = useQuery({
    queryKey: stockKey, queryFn: deviceStockSummary, refetchInterval: 30_000,
  });
  if (isPending)
    return <p className="py-3 text-sm text-muted-foreground">Loading stock counts…</p>;
  if (isError || !data) {
    return (
      <div
        className="flex items-center gap-3 py-3 text-sm"
        role="alert"
      >
        Could not load stock counts.
        {" "}
        <Button
          variant="outline"
          onClick={() => void refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }
  return (
    <section
      className="space-y-3"
      aria-label="Stock summary"
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi
          label="Available Units"
          value={data.totals.available}
        />
        <Kpi
          label="Held for Payment"
          value={data.totals.held}
        />
        <Kpi
          label="Paid, Awaiting Assignment"
          value={data.totals.paid}
        />
      </div>
      <h2 className="font-semibold">Stock by Model</h2>
      {data.models.length === 0 && <p className="text-sm text-muted-foreground">No supported models.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.models.map(m => (
          <div
            className="rounded-lg border bg-card p-4"
            key={m.id}
          >
            <h3 className="font-medium">{model(m)}</h3>
            <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
              <div>
                <dt>Available</dt>
                <dd>{m.available}</dd>
              </div>
              <div>
                <dt>Held</dt>
                <dd>{m.held}</dd>
              </div>
              <div>
                <dt>Paid</dt>
                <dd>{m.paid}</dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}

// The design app's badge tones, mapped onto the API's waitlist statuses.
const STATUS_TONE: Record<StockStatus, string> = {
  "Waiting for stock": "bg-muted text-muted-foreground",
  "Stock offered": "bg-primary/15 text-primary",
  "Payment pending": "bg-warning/15 text-warning",
  "Paid, assigning devices": "bg-primary/15 text-primary",
  "Auto-assignment failed": "bg-destructive/15 text-destructive",
  "Partially fulfilled": "bg-warning/15 text-warning",
  "Fulfilled": "bg-success/15 text-success",
  "Opted out": "bg-destructive/15 text-destructive",
};
const OFFER_LABEL: Record<StockOffer["state"], string> = {
  held: "Reserved",
  paid: "Paid",
  cancelled: "Released",
};
const waitlistModel = (r: Pick<StockWaitlistRow, "manufacturer" | "model">) => `${r.manufacturer} / ${r.model}`;
function joined(iso: string | null) {
  return formatDayMonthYearTime(
    iso,
    "—",
  );
}

function StatusBadge({ status }: { status: StockStatus }) {
  return <Badge className={`rounded-full whitespace-nowrap hover:bg-inherit ${STATUS_TONE[status] ?? "bg-muted text-muted-foreground"}`}>{status}</Badge>;
}

export function DeviceStockWaitlist() {
  const {
    data, isPending, isError, refetch,
  } = useQuery({
    queryKey: queueKey, queryFn: getStockWaitlist, refetchInterval: 30_000,
  });
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterValues>({});
  const [
    selected,
    setSelected,
  ] = useState<string>();
  const counts = data?.counts;
  // Oldest first.
  const all = useMemo(
    () => [...(data?.requests ?? [])].sort((a, b) => (a.joinedAt ?? "").localeCompare(b.joinedAt ?? "")),
    [data],
  );
  const models = [...new Set(all.map(waitlistModel))].sort();
  const filterFields: FilterField[] = [
    {
      key: "model",
      label: "Model",
      type: "select",
      options: models.map(m => ({
        value: m, label: m,
      })),
    },
    {
      key: "joined",
      label: "Date joined",
      type: "daterange",
    },
  ];
  const modelFilter = filters.model?.enabled ? filters.model.value : "";
  const from = filters.joined?.enabled ? filters.joined.dateFrom ?? "" : "";
  const to = filters.joined?.enabled ? filters.joined.dateTo ?? "" : "";
  const rows = all.filter((r) => {
    const day = r.joinedAt?.slice(
      0,
      10,
    ) ?? "";
    return (status === "all" || r.status === status)
      && (!modelFilter || waitlistModel(r) === modelFilter)
      && (!from || day >= from)
      && (!to || day <= to)
      && `${r.organisation} ${r.reference} ${waitlistModel(r)}`.toLowerCase().includes(search.toLowerCase());
  });

  let emptyText = "No waitlist requests match these filters.";
  if (isPending)
    emptyText = "Loading the stock waitlist…";
  else if (isError)
    emptyText = "Could not load the stock waitlist.";

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Customers Waiting"
          value={counts?.customersWaiting ?? 0}
          icon={Users}
          loading={isPending}
        />
        <StatCard
          title="Units Still Needed"
          value={counts?.unitsStillNeeded ?? 0}
          icon={Package}
          variant="warning"
          loading={isPending}
        />
        <StatCard
          title="Units Reserved"
          value={all.reduce(
            (n, r) => n + r.offered,
            0,
          )}
          icon={PackageCheck}
          variant="success"
          loading={isPending}
        />
        <StatCard
          title="Requests Fully Reserved"
          value={all.filter(r => !r.optedOut && r.waiting === 0).length}
          icon={ClipboardCheck}
          variant="success"
          loading={isPending}
        />
      </div>
      <Card className="rounded-2xl">
        <CardHeader className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Stock Waitlist</CardTitle>
              <CardDescription>
                Customers who chose to wait for an unavailable device model, oldest first. New stock is reserved for them automatically so the shortage is settled before approval.
              </CardDescription>
            </div>
            <ExportButton
              rows={rows}
              filename="stock-waitlist"
              label="Export"
              columns={[
                {
                  header: "Tenant", accessor: (r: StockWaitlistRow) => r.organisation,
                },
                {
                  header: "Reference", accessor: (r: StockWaitlistRow) => r.reference,
                },
                {
                  header: "Manufacturer/Model", accessor: (r: StockWaitlistRow) => waitlistModel(r),
                },
                {
                  header: "Requested", accessor: (r: StockWaitlistRow) => String(r.requested),
                },
                {
                  header: "Reserved", accessor: (r: StockWaitlistRow) => String(r.offered),
                },
                {
                  header: "Still Waiting", accessor: (r: StockWaitlistRow) => String(r.waiting),
                },
                {
                  header: "Status", accessor: (r: StockWaitlistRow) => r.status,
                },
                {
                  header: "Date Joined", accessor: (r: StockWaitlistRow) => joined(r.joinedAt),
                },
              ]}
            />
          </div>
          <TableToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by tenant, reference or model…"
            status={status}
            onStatusChange={setStatus}
            statusOptions={STOCK_WAITLIST_STATUSES.map(s => ({
              value: s, label: s,
            }))}
            filterEntity="waitlist requests"
            filterFields={filterFields}
            filterValues={filters}
            onFiltersApply={setFilters}
          />
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table className="[&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
            <TableHeader>
              <TableRow>
                <TableHead>Tenant</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Manufacturer/Model</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead>Reserved</TableHead>
                <TableHead>Still Waiting</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date Joined</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(r => (
                <TableRow key={r.id}>
                  <TableCell>
                    <p className="font-medium">{r.organisation}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{r.reference}</TableCell>
                  <TableCell className="whitespace-nowrap">{waitlistModel(r)}</TableCell>
                  <TableCell>{r.requested}</TableCell>
                  <TableCell>{r.offered}</TableCell>
                  <TableCell>{r.waiting}</TableCell>
                  <TableCell><StatusBadge status={r.status} /></TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{joined(r.joinedAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelected(r.id)}
                    >
                      View Details
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!rows.length && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {emptyText}
              {isError && (
                <>
                  {" "}
                  <Button
                    variant="link"
                    className="h-auto p-0"
                    onClick={() => void refetch()}
                  >
                    Try again
                  </Button>
                </>
              )}
            </p>
          )}
        </CardContent>
      </Card>
      {selected && (
        <WaitlistWindow
          key={selected}
          id={selected}
          onClose={() => setSelected(undefined)}
        />
      )}
    </div>
  );
}

function WaitlistWindow({
  id, onClose,
}: {
  id: string; onClose: () => void;
}) {
  const key = [
    ...queueKey,
    id,
  ];
  const qc = useQueryClient();
  const [
    picking,
    setPicking,
  ] = useState(false);
  const [
    picked,
    setPicked,
  ] = useState<string[]>([]);
  const {
    data, isPending, isError, refetch,
  } = useQuery({
    queryKey: key, queryFn: () => stockWaitlistDetail(id), refetchInterval: 30_000,
  });
  const refresh = () => Promise.all([
    qc.invalidateQueries({ queryKey: queueKey }),
    qc.invalidateQueries({ queryKey: stockKey }),
    qc.invalidateQueries({ queryKey: key }),
  ]);
  const resend = useMutation({
    mutationFn: (emailId: string) => resendStockEmail(
      id,
      emailId,
    ), onSuccess: refresh,
  });
  const assign = useMutation({
    mutationFn: () => assignPaidStock(
      id,
      picked.filter(id => data?.paidUnits.some(unit => unit.id === id)),
    ), onSuccess: async () => {
      setPicked([]);
      setPicking(false);
      await refresh();
    },
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open)
          onClose();
      }}
    >
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{data?.organisation ?? "Stock waitlist request"}</DialogTitle>
          <DialogDescription>{data ? `${data.reference} · ${waitlistModel(data)}` : "Request details"}</DialogDescription>
        </DialogHeader>
        {isPending && <p className="text-sm text-muted-foreground">Loading request…</p>}
        {isError && (
          <p
            role="alert"
            className="text-sm text-destructive"
          >
            Could not load request.
            {" "}
            <Button
              variant="link"
              className="h-auto p-0"
              onClick={() => void refetch()}
            >
              Try again
            </Button>
          </p>
        )}
        {data && (
          <>
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              {([
                [
                  "Requested",
                  data.requested,
                ],
                [
                  "Reserved",
                  data.offered,
                ],
                [
                  "Still Waiting",
                  data.waiting,
                ],
              ] as const).map(([
                label,
                value,
              ]) => (
                <div
                  key={label}
                  className="rounded-xl border border-border/60 p-3"
                >
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="font-semibold">{value ?? "—"}</p>
                </div>
              ))}
            </div>
            <p className="text-sm">
              {"Status: "}
              <span className="font-medium">{data.status}</span>
              {` · Email: ${data.emailStatus ?? "Not sent"}`}
            </p>
            <div className="space-y-2">
              <p className="text-sm font-semibold">Stock reserved</p>
              {!data.offers.length && <p className="text-sm text-muted-foreground">No stock has been reserved for this request yet.</p>}
              {data.offers.map(o => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 p-3 text-sm"
                >
                  <div>
                    <p className="font-medium">{`${o.quantity} unit${o.quantity === 1 ? "" : "s"} · ${OFFER_LABEL[o.state]}`}</p>
                    <p className="text-xs text-muted-foreground">
                      {`${joined(o.createdAt)} · ${o.initialCheckout ? "Initial onboarding checkout" : `Email: ${o.emailStatus ?? "Not sent"}`}`}
                    </p>
                  </div>
                  {o.emailStatus === "Failed" && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={resend.isPending}
                      onClick={() => resend.mutate(o.id)}
                    >
                      Resend email
                    </Button>
                  )}
                </div>
              ))}
              {data.emailStatus === "Failed" && !data.offers.some(o => o.emailStatus === "Failed")
                && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={resend.isPending}
                    onClick={() => resend.mutate("joined")}
                  >
                    Resend waitlist confirmation
                  </Button>
                )}
              {resend.isSuccess && (
                <p
                  role="status"
                  className="text-sm"
                >
                  Email queued for resend.
                </p>
              )}
              {resend.isError && (
                <p
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {errorText(resend.error)}
                </p>
              )}
            </div>
            {data.manualAssignmentRequired && (
              <p className="text-sm text-muted-foreground">
                {data.paidUnits.length
                  ? "Automatic assignment failed. You can assign the eligible paid devices manually."
                  : "Automatic assignment failed. No paid devices are currently eligible for manual assignment. The device partner needs to add stock for this model."}
              </p>
            )}
            {data.manualAssignmentRequired && !!data.paidUnits.length && !picking && (
              <div>
                <Button onClick={() => setPicking(true)}>Assign devices</Button>
              </div>
            )}
            {data.manualAssignmentRequired && !!data.paidUnits.length && picking && (
              <div className="space-y-2 rounded-xl border border-border/60 p-3">
                <p className="text-sm font-semibold">Select paid devices held for this order</p>
                {data.paidUnits.map(u => (
                  <label
                    key={u.id}
                    className="flex items-center gap-3 text-sm"
                  >
                    <Checkbox
                      checked={picked.includes(u.id)}
                      onCheckedChange={checked => setPicked(checked === true
                        ? [
                            ...picked,
                            u.id,
                          ]
                        : picked.filter(i => i !== u.id))}
                    />
                    <span className="font-mono">{`IMEI ${u.imei}`}</span>
                  </label>
                ))}
                <Button
                  disabled={!picked.some(id => data.paidUnits.some(unit => unit.id === id)) || assign.isPending}
                  onClick={() => assign.mutate()}
                >
                  Confirm assignment
                </Button>
                {assign.isError && (
                  <p
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {errorText(assign.error)}
                  </p>
                )}
              </div>
            )}
            {assign.isSuccess && (
              <p
                role="status"
                className="text-sm"
              >
                Devices assigned.
              </p>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
