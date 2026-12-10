import type { FilterValues } from "@/components/shadcn/table-toolbar";
import type { WaitlistEntry } from "@/shared/utils/partnerDemoSeed";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import {
  ClipboardCheck, Package, PackageCheck, PackageX, Users,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { ExportButton } from "@/components/shadcn/export-button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import { FailedAssignments } from "@/features/partner-devices/components/ui/FailedAssignments";
import {
  failedAssignmentRows, SAMPLE_FAILED_ASSIGNMENTS,
} from "@/features/partner-devices/utils/failedAssignments";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { IconCell } from "@/shared/components/ui/IconCell";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";
import { usePartnerStore } from "@/shared/stores/partnerStore";

type Row = {
  entry: WaitlistEntry;
  model: string;
  manufacturer: string;
  modelName: string;
  stillWaiting: number;
  status: string;
};

function statusOf(w: WaitlistEntry) {
  if (w.allocated >= w.quantity)
    return "Allocated";
  return w.allocated > 0 ? "Partly Allocated" : "Waiting for stock";
}

/** Devices → Stock Waitlist: failed automatic assignments, then customer requests that stock could not cover yet. */
export function StockWaitlist() {
  const models = usePartnerStore(s => s.models);
  const waitlist = usePartnerStore(s => s.waitlist);
  const stock = usePartnerStore(s => s.stock);
  const failed = failedAssignmentRows(
    SAMPLE_FAILED_ASSIGNMENTS,
    models,
    stock,
  );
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
    openId,
    setOpenId,
  ] = useState<string | null>(null);

  const rows: Row[] = waitlist
    .filter(w => w.allocated < w.quantity)
    .flatMap((entry) => {
      const m = models.find(x => x.id === entry.modelId);
      return m
        ? [
            {
              entry,
              model: `${m.manufacturer} ${m.model}`,
              manufacturer: m.manufacturer,
              modelName: m.model,
              stillWaiting: Math.max(
                0,
                entry.quantity - entry.allocated,
              ),
              status: statusOf(entry),
            },
          ]
        : [];
    })
    .sort((a, b) => a.entry.joinedAt.localeCompare(b.entry.joinedAt));

  const modelFilter = filters.model?.enabled ? filters.model.value : "";
  const joined = filters.joined?.enabled ? filters.joined : undefined;
  const shown = rows.filter(r => (status === "all" || r.status === status)
    && (!modelFilter || r.model === modelFilter)
    && (!joined?.dateFrom || r.entry.joinedAt.slice(
      0,
      10,
    ) >= joined.dateFrom)
    && (!joined?.dateTo || r.entry.joinedAt.slice(
      0,
      10,
    ) <= joined.dateTo)
    && `${r.entry.customer} ${r.entry.id} ${r.entry.email} ${r.model}`.toLowerCase().includes(search.toLowerCase()));
  const waiting = rows.filter(r => r.stillWaiting > 0);
  const open = openId ? rows.find(r => r.entry.id === openId) : undefined;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiTile
          title="Customers Waiting"
          value={new Set(waiting.map(r => r.entry.customer)).size}
          icon={Users}
        />
        <KpiTile
          title="Units Still Needed"
          value={waiting.reduce(
            (sum, r) => sum + r.stillWaiting,
            0,
          )}
          icon={Package}
          variant="warning"
        />
        {/* ponytail: units reserved and requests fully reserved are not in GET /auth/installer/partner/waitlist */}
        <KpiTile
          title="Units Reserved"
          value="-"
          icon={PackageCheck}
          variant="success"
        />
        <KpiTile
          title="Requests Fully Reserved"
          value="-"
          icon={ClipboardCheck}
          variant="success"
        />
        <KpiTile
          title="Failed Assignments"
          value={new Set(failed.map(r => r.failure.customer)).size}
          icon={PackageX}
          variant="warning"
        />
      </div>

      <FailedAssignments rows={failed} />

      <Card className="rounded-2xl">
        <CardHeader className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Stock Waitlist</CardTitle>
              <CardDescription>Requests waiting for devices, oldest first. Stock is offered automatically.</CardDescription>
            </div>
            <ExportButton
              rows={shown}
              filename="stock-waitlist"
              label="Export"
              columns={[
                {
                  header: "Company Name",
                  accessor: r => r.entry.customer,
                },
                {
                  header: "Company Email",
                  accessor: r => r.entry.email,
                },
                {
                  header: "Manufacturer & Model",
                  accessor: r => r.model,
                },
                {
                  header: "Items Requested",
                  accessor: r => String(r.entry.quantity),
                },
                {
                  header: "Still Waiting",
                  accessor: r => String(r.stillWaiting),
                },
                {
                  header: "Status",
                  accessor: r => r.status,
                },
                {
                  header: "Date Requested",
                  accessor: r => formatDayMonthYearTime(r.entry.joinedAt),
                },
              ]}
            />
          </div>
          <TableToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by company, email or model…"
            status={status}
            onStatusChange={setStatus}
            statusOptions={[...new Set(rows.map(r => r.status))].map(s => ({
              value: s,
              label: s,
            }))}
            filterEntity="waitlist requests"
            filterFields={[
              {
                key: "model",
                label: "Model",
                type: "select",
                options: [...new Set(rows.map(r => r.model))].sort().map(m => ({
                  value: m,
                  label: m,
                })),
              },
              {
                key: "joined",
                label: "Date joined",
                type: "daterange",
              },
            ]}
            filterValues={filters}
            onFiltersApply={setFilters}
          />
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table className="min-w-[1300px] [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap [&_td]:px-5 [&_th]:px-5">
            <TableHeader>
              <TableRow>
                <TableHead>Company Name</TableHead>
                <TableHead>Company Email</TableHead>
                <TableHead>Manufacturer & Model</TableHead>
                <TableHead>Items Requested</TableHead>
                <TableHead>Still Waiting</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date Requested</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map(r => (
                <TableRow key={r.entry.id}>
                  <IconCell
                    icon={Package}
                    className="font-medium"
                  >
                    {r.entry.customer}
                  </IconCell>
                  <TableCell>{r.entry.email || "-"}</TableCell>
                  <TableCell>{r.model}</TableCell>
                  <TableCell>{r.entry.quantity}</TableCell>
                  <TableCell>{r.stillWaiting}</TableCell>
                  <TableCell>
                    {/* The design's colour map is keyed by its own labels ("Waiting for Stock", …), so these fall back to muted. */}
                    <ToneBadge className="rounded-full whitespace-nowrap hover:bg-inherit bg-muted text-muted-foreground">
                      {r.status}
                    </ToneBadge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDayMonthYearTime(r.entry.joinedAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setOpenId(r.entry.id)}
                    >
                      View Details
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!shown.length && <p className="py-8 text-center text-sm text-muted-foreground">No waitlist requests match these filters.</p>}
        </CardContent>
      </Card>

      <Dialog
        open={!!open}
        onOpenChange={o => !o && setOpenId(null)}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{open.entry.customer}</DialogTitle>
                <DialogDescription>Stock waitlist request details</DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                {[
                  [
                    "Company Name",
                    open.entry.customer,
                  ],
                  [
                    "Company Email",
                    open.entry.email || "-",
                  ],
                  [
                    "Manufacturer",
                    open.manufacturer,
                  ],
                  [
                    "Model",
                    open.modelName,
                  ],
                  [
                    "Reference",
                    open.entry.id,
                  ],
                  [
                    "Date Requested",
                    formatDayMonthYearTime(open.entry.joinedAt),
                  ],
                ].map(([
                  k,
                  v,
                ]) => (
                  <div
                    key={k}
                    className="rounded-xl border border-border/60 p-3"
                  >
                    <p className="text-xs text-muted-foreground">{k}</p>
                    <p className="font-medium break-words">{v}</p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {([
                  [
                    "Items Requested",
                    open.entry.quantity,
                  ],
                  [
                    "Allocated",
                    open.entry.quantity - open.stillWaiting,
                  ],
                  [
                    "Still Waiting",
                    open.stillWaiting,
                  ],
                ] as const).map(([
                  k,
                  v,
                ]) => (
                  <div
                    key={k}
                    className="rounded-xl border border-border/60 p-3"
                  >
                    <p className="text-xs text-muted-foreground">{k}</p>
                    <p className="font-semibold">{v}</p>
                  </div>
                ))}
              </div>
              <p className="text-sm">
                Status:
                {" "}
                <span className="font-medium">{open.status}</span>
              </p>
              <div className="space-y-2">
                <p className="text-sm font-semibold">Offer history</p>
                <p className="text-sm text-muted-foreground">No offer history recorded.</p>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
