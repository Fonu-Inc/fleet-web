import type { ColumnDef } from "@tanstack/react-table";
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
  ClipboardCheck, Cpu, Package, PackageCheck, PackageX, Search, Users,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";

import { Checkbox } from "@/components/shadcn/checkbox";
import { DataTable } from "@/components/shadcn/data-table";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { ExportButton } from "@/components/shadcn/export-button";
import { Input } from "@/components/shadcn/input";

import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { KpiTile } from "@/shared/components/ui/KpiTile";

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

// Units held and unpaid cover the remaining need only while the offer is open.
const RESERVING = new Set<string>([
  "Stock offered",
  "Payment pending",
]);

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
const TONE = {
  neutral: "border-muted-foreground/20 bg-muted-foreground/10 text-muted-foreground",
  primary: "border-primary/20 bg-primary/10 text-primary",
  warning: "border-warning/30 bg-warning/10 text-warning",
  success: "border-success/20 bg-success/10 text-success",
  danger: "border-destructive/20 bg-destructive/10 text-destructive",
};
const STATUS_TONE: Record<StockStatus, string> = {
  "Waiting for stock": TONE.neutral,
  "Stock offered": TONE.primary,
  "Payment pending": TONE.warning,
  "Paid, assigning devices": TONE.primary,
  "Auto-assignment failed": TONE.danger,
  "Partially fulfilled": TONE.warning,
  "Fulfilled": TONE.success,
  "Opted out": TONE.danger,
};
const FAILED: StockStatus = "Auto-assignment failed";
const OFFER_LABEL: Record<StockOffer["state"], string> = {
  held: "Reserved",
  paid: "Paid",
  cancelled: "Released",
};
const waitlistModel = (r: Pick<StockWaitlistRow, "manufacturer" | "model">) => `${r.manufacturer} / ${r.model}`;
/** The partner holding the request's units, else every partner that could supply the model. */
function waitlistPartner(r: Pick<StockWaitlistRow, "partners" | "supplier">) {
  return r.supplier?.companyName ?? (r.partners?.map(p => p.companyName).join(", ") || "-");
}
function joined(iso: string | null) {
  return formatDayMonthYearTime(
    iso,
    "-",
  );
}

function StatusBadge({
  status, label = status,
}: {
  status: StockStatus; label?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={`rounded-full whitespace-nowrap shadow-none ${STATUS_TONE[status] ?? TONE.neutral}`}
    >
      {label}
    </Badge>
  );
}

function TenantCell({
  row, icon: Icon,
}: {
  row: StockWaitlistRow; icon: typeof Cpu;
}) {
  return (
    <div className="flex items-center gap-3">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        aria-hidden="true"
      >
        <Icon className="h-5 w-5" />
      </span>
      <p className="font-medium">{row.organisation}</p>
    </div>
  );
}

function matches(r: StockWaitlistRow, search: string) {
  return `${r.organisation} ${r.reference} ${waitlistModel(r)}`.toLowerCase().includes(search.trim().toLowerCase());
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
    failedSearch,
    setFailedSearch,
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
  const failed = all.filter(r => r.status === FAILED);
  const waitlist = all.filter(r => r.status !== FAILED);
  const models = [...new Set(waitlist.map(waitlistModel))].sort();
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
  const rows = waitlist.filter((r) => {
    const day = r.joinedAt?.slice(
      0,
      10,
    ) ?? "";
    return (status === "all" || r.status === status)
      && (!modelFilter || waitlistModel(r) === modelFilter)
      && (!from || day >= from)
      && (!to || day <= to)
      && matches(
        r,
        search,
      );
  });
  const failedRows = failed.filter(r => matches(
    r,
    failedSearch,
  ));
  const viewButton = (r: StockWaitlistRow) => (
    <Button
      size="sm"
      variant="outline"
      onClick={() => setSelected(r.id)}
    >
      View Details
    </Button>
  );

  const failedColumns: ColumnDef<StockWaitlistRow>[] = [
    {
      id: "tenant",
      header: "Tenant",
      cell: ({ row: { original: r } }) => (
        <TenantCell
          row={r}
          icon={Cpu}
        />
      ),
    },
    {
      id: "reference",
      header: "Reference",
      cell: ({ row: { original: r } }) => r.reference,
    },
    {
      id: "model",
      header: "Manufacturer/Model",
      cell: ({ row: { original: r } }) => waitlistModel(r),
    },
    {
      id: "partner",
      header: "Device Partner",
      meta: { className: "max-w-[220px] truncate" },
      cell: ({ row: { original: r } }) => (
        <span title={waitlistPartner(r)}>{waitlistPartner(r)}</span>
      ),
    },
    {
      id: "paid",
      header: "Units Paid",
      cell: ({ row: { original: r } }) => r.paid,
    },
    {
      id: "assigned",
      header: "Units Assigned",
      cell: ({ row: { original: r } }) => r.assigned,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row: { original: r } }) => (
        <StatusBadge
          status={r.status}
          label="Failed"
        />
      ),
    },
    {
      id: "action",
      header: "Action",
      meta: { className: "text-right" },
      cell: ({ row: { original: r } }) => viewButton(r),
    },
  ];

  const waitlistColumns: ColumnDef<StockWaitlistRow>[] = [
    {
      id: "tenant",
      header: "Tenant",
      cell: ({ row: { original: r } }) => (
        <TenantCell
          row={r}
          icon={Package}
        />
      ),
    },
    {
      id: "reference",
      header: "Reference",
      cell: ({ row: { original: r } }) => r.reference,
    },
    {
      id: "model",
      header: "Manufacturer/Model",
      cell: ({ row: { original: r } }) => waitlistModel(r),
    },
    {
      id: "requested",
      header: "Requested",
      cell: ({ row: { original: r } }) => r.requested,
    },
    {
      id: "reserved",
      header: "Reserved",
      cell: ({ row: { original: r } }) => r.offered,
    },
    {
      id: "paid",
      header: "Paid",
      cell: ({ row: { original: r } }) => r.ready,
    },
    {
      id: "assigned",
      header: "Assigned",
      cell: ({ row: { original: r } }) => r.assigned,
    },
    {
      id: "waiting",
      header: "Still Waiting",
      cell: ({ row: { original: r } }) => r.waiting,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row: { original: r } }) => <StatusBadge status={r.status} />,
    },
    {
      id: "joined",
      header: "Date Joined",
      meta: { className: "text-muted-foreground" },
      cell: ({ row: { original: r } }) => joined(r.joinedAt),
    },
    {
      id: "action",
      header: "Action",
      meta: { className: "text-right" },
      cell: ({ row: { original: r } }) => viewButton(r),
    },
  ];

  const exportColumns = [
    {
      header: "Tenant", accessor: (r: StockWaitlistRow) => r.organisation,
    },
    {
      header: "Reference", accessor: (r: StockWaitlistRow) => r.reference,
    },
    {
      header: "Manufacturer/Model", accessor: (r: StockWaitlistRow) => waitlistModel(r),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiTile
          label="Customers Waiting"
          value={counts?.customersWaiting ?? 0}
          icon={Users}
          loading={isPending}
        />
        <KpiTile
          label="Units Still Needed"
          value={counts?.unitsStillNeeded ?? 0}
          icon={Package}
          tone="warning"
          loading={isPending}
        />
        <KpiTile
          label="Units Reserved"
          value={all.reduce(
            (n, r) => n + r.offered,
            0,
          )}
          icon={PackageCheck}
          tone="success"
          loading={isPending}
        />
        <KpiTile
          label="Requests Fully Reserved"
          value={waitlist.filter(r => RESERVING.has(r.status) && r.waiting === 0 && r.offered > 0).length}
          icon={ClipboardCheck}
          tone="success"
          loading={isPending}
        />
        <KpiTile
          label="Failed Assignments"
          value={failed.length}
          icon={PackageX}
          tone="warning"
          loading={isPending}
        />
      </div>

      <div className="surface-sleek text-card-foreground rounded-2xl min-w-0">
        <div className="flex flex-col p-6 pb-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
                <PackageX className="h-5 w-5 text-destructive" />
                Failed Automatic Assignments
              </h3>
              <p className="text-sm text-muted-foreground">
                Tenants who paid for devices but the system could not pick the devices for them. The device partner that holds the stock assigns them.
              </p>
            </div>
            <ExportButton
              rows={failedRows}
              filename="failed-automatic-assignments"
              label="Export"
              columns={[
                ...exportColumns,
                {
                  header: "Device Partner", accessor: (r: StockWaitlistRow) => waitlistPartner(r),
                },
                {
                  header: "Units Paid", accessor: (r: StockWaitlistRow) => String(r.paid),
                },
                {
                  header: "Units Assigned", accessor: (r: StockWaitlistRow) => String(r.assigned),
                },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full px-1">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={failedSearch}
                onChange={e => setFailedSearch(e.target.value)}
                placeholder="Search by tenant, reference or model…"
                className="pl-9 h-9 w-full border-border bg-transparent font-semibold placeholder:font-normal hover:bg-secondary"
              />
            </div>
          </div>
        </div>
        <div className="p-6 pt-0">
          <DataTable
            columns={failedColumns}
            data={failedRows}
            isLoading={isPending}
            isError={isError}
            errorMessage="Could not load the stock waitlist."
            onRetry={() => void refetch()}
            hasActiveFilters={!!failedSearch.trim()}
            emptyState="No failed automatic assignments."
            filteredEmptyState="No failed assignments match your search."
          />
        </div>
      </div>

      <div className="surface-sleek text-card-foreground rounded-2xl min-w-0">
        <div className="flex flex-col p-6 pb-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display">Stock Waitlist</h3>
              <p className="text-sm text-muted-foreground">
                Customers who chose to wait for an unavailable device model, oldest first. New stock is reserved for them automatically so the shortage is settled before approval.
              </p>
            </div>
            <ExportButton
              rows={rows}
              filename="stock-waitlist"
              label="Export"
              columns={[
                ...exportColumns,
                {
                  header: "Requested", accessor: (r: StockWaitlistRow) => String(r.requested),
                },
                {
                  header: "Reserved", accessor: (r: StockWaitlistRow) => String(r.offered),
                },
                {
                  header: "Paid", accessor: (r: StockWaitlistRow) => String(r.ready),
                },
                {
                  header: "Assigned", accessor: (r: StockWaitlistRow) => String(r.assigned),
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
            statusOptions={STOCK_WAITLIST_STATUSES.filter(s => s !== FAILED).map(s => ({
              value: s, label: s,
            }))}
            filterEntity="waitlist requests"
            filterFields={filterFields}
            filterValues={filters}
            onFiltersApply={setFilters}
          />
        </div>
        <div className="p-6 pt-0">
          <DataTable
            columns={waitlistColumns}
            data={rows}
            isLoading={isPending}
            isError={isError}
            errorMessage="Could not load the stock waitlist."
            onRetry={() => void refetch()}
            hasActiveFilters={!!search.trim() || status !== "all" || Object.values(filters).some(f => f?.enabled)}
            emptyState="No customers are waiting for stock."
            filteredEmptyState="No waitlist requests match these filters."
          />
        </div>
      </div>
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
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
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
                  "Paid",
                  data.ready,
                ],
                [
                  "Assigned",
                  data.assigned,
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
