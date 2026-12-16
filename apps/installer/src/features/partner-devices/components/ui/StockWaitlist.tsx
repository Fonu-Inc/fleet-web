import type { PartnerWaitlistRow } from "@truckmoov/api/auth/device-partner";
import type { FilterValues } from "@/components/shadcn/table-toolbar";
import { useQuery } from "@tanstack/react-query";
import {
  partnerWaitlistQueryOptions, partnerWaitlistRequestQueryOptions,
} from "@truckmoov/api/auth/device-partner";
import {
  formatDayMonthYearTime, formatWithPattern, toDateParam,
} from "@truckmoov/app-core/utils/time-utils";
import {
  ClipboardCheck, Package, PackageCheck, PackageX, Users,
} from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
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
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { IconCell } from "@/shared/components/ui/IconCell";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

const modelOf = (r: PartnerWaitlistRow) => `${r.manufacturer} ${r.model}`;
const naira = (kobo: number | null) => (kobo === null ? "-" : `₦${(kobo / 100).toLocaleString("en-NG")}`);
const OFFER_STATE: Record<string, string> = {
  held: "Offered",
  paid: "Paid",
  cancelled: "Cancelled",
};

/** Offers made on one request, from the request detail. */
function OfferHistory({ id }: { id: string }) {
  const detail = useQuery(partnerWaitlistRequestQueryOptions(id));
  const offers = detail.data?.offers ?? [];
  if (detail.isLoading)
    return <p className="text-sm text-muted-foreground">Loading offers…</p>;
  if (!offers.length)
    return <p className="text-sm text-muted-foreground">No stock has been offered on this request yet.</p>;
  return (
    <div className="overflow-x-auto rounded-xl border">
      <Table className="[&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
        <TableHeader>
          <TableRow>
            <TableHead>Units</TableHead>
            <TableHead>State</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Offered</TableHead>
            <TableHead>Paid</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {offers.map(o => (
            <TableRow key={o.id}>
              <TableCell>{o.quantity}</TableCell>
              <TableCell>{OFFER_STATE[o.state] ?? o.state}</TableCell>
              <TableCell>{naira(o.amountKobo)}</TableCell>
              <TableCell>{formatDayMonthYearTime(o.createdAt)}</TableCell>
              <TableCell>{formatDayMonthYearTime(o.paidAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Devices → Stock Waitlist: failed automatic assignments, then customer requests for the partner's models. */
export function StockWaitlist() {
  const waitlist = useQuery(partnerWaitlistQueryOptions());
  const rows = [...(waitlist.data?.requests ?? [])].sort((a, b) => (a.joinedAt ?? "").localeCompare(b.joinedAt ?? ""));
  const counts = waitlist.data?.counts;
  const failed = rows.filter(r => r.manualAssignmentRequired);
  const [
    params,
    setParams,
  ] = useSearchParams();
  const assignId = params.get("assign");
  const setAssignId = (id: string | null) => setParams((p) => {
    const next = new URLSearchParams(p);
    if (id) {
      next.set(
        "assign",
        id,
      );
    }
    else {
      next.delete("assign");
    }
    return next;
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
    openId,
    setOpenId,
  ] = useState<string | null>(null);

  const modelFilter = filters.model?.enabled ? filters.model.value : "";
  const joined = filters.joined?.enabled ? filters.joined : undefined;
  const day = (r: PartnerWaitlistRow) => toDateParam(r.joinedAt);
  const shown = rows.filter(r => (status === "all" || r.status === status)
    && (!modelFilter || modelOf(r) === modelFilter)
    && (!joined?.dateFrom || day(r) >= joined.dateFrom)
    && (!joined?.dateTo || day(r) <= joined.dateTo)
    && `${r.organisation} ${r.reference} ${r.organisationEmail ?? ""} ${modelOf(r)}`.toLowerCase().includes(search.toLowerCase()));
  const open = openId ? rows.find(r => r.id === openId) : undefined;
  const fullyReserved = rows.filter(r => r.waiting === 0 && r.offered > 0 && !r.optedOut).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <KpiTile
          title="Customers Waiting"
          value={counts?.customersWaiting ?? 0}
          icon={Users}
        />
        <KpiTile
          title="Units Still Needed"
          value={counts?.unitsStillNeeded ?? 0}
          icon={Package}
          variant="warning"
        />
        <KpiTile
          title="Units Reserved"
          value={rows.reduce(
            (sum, r) => sum + r.offered,
            0,
          )}
          icon={PackageCheck}
          variant="success"
        />
        <KpiTile
          title="Requests Fully Reserved"
          value={fullyReserved}
          icon={ClipboardCheck}
          variant="success"
        />
        <KpiTile
          title="Failed Assignments"
          value={failed.length}
          icon={PackageX}
          variant="warning"
        />
      </div>

      <FailedAssignments
        rows={failed}
        openId={assignId}
        onOpenChange={setAssignId}
      />

      <Card className="rounded-2xl">
        <CardHeader className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Stock Waitlist</CardTitle>
              <CardDescription>Customer requests for your device models, oldest first. Stock is offered automatically.</CardDescription>
            </div>
            <ExportButton
              rows={shown}
              filename="stock-waitlist"
              label="Export"
              columns={[
                {
                  header: "Company Name",
                  accessor: r => r.organisation,
                },
                {
                  header: "Company Email",
                  accessor: r => r.organisationEmail ?? "",
                },
                {
                  header: "Reference",
                  accessor: r => r.reference,
                },
                {
                  header: "Manufacturer & Model",
                  accessor: modelOf,
                },
                {
                  header: "Items Requested",
                  accessor: r => String(r.requested),
                },
                {
                  header: "Still Waiting",
                  accessor: r => String(r.waiting),
                },
                {
                  header: "Waitlist Position",
                  accessor: r => (r.position === null ? "" : String(r.position)),
                },
                {
                  header: "Status",
                  accessor: r => r.status,
                },
                {
                  header: "Date Requested",
                  accessor: r => formatWithPattern(
                    r.joinedAt,
                    "yyyy-MM-dd HH:mm",
                    "",
                  ),
                },
              ]}
            />
          </div>
          <TableToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by company, reference, email or model…"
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
                options: [...new Set(rows.map(modelOf))].sort().map(m => ({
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
                <TableRow key={r.id}>
                  <IconCell
                    icon={Package}
                    className="font-medium"
                  >
                    {r.organisation}
                  </IconCell>
                  <TableCell>{r.organisationEmail || "-"}</TableCell>
                  <TableCell>{modelOf(r)}</TableCell>
                  <TableCell>{r.requested}</TableCell>
                  <TableCell>{r.waiting}</TableCell>
                  <TableCell>
                    <ToneBadge className="rounded-full whitespace-nowrap hover:bg-inherit bg-muted text-muted-foreground">
                      {r.status}
                    </ToneBadge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDayMonthYearTime(r.joinedAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setOpenId(r.id)}
                    >
                      View Details
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!shown.length && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {rows.length ? "No waitlist requests match these filters." : "No customer is waiting for your device models."}
            </p>
          )}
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
                <DialogTitle>{open.organisation}</DialogTitle>
                <DialogDescription>Stock waitlist request details</DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                {[
                  [
                    "Company Name",
                    open.organisation,
                  ],
                  [
                    "Company Email",
                    open.organisationEmail || "-",
                  ],
                  [
                    "Manufacturer",
                    open.manufacturer,
                  ],
                  [
                    "Model",
                    open.model,
                  ],
                  [
                    "Reference",
                    open.reference,
                  ],
                  [
                    "Date Requested",
                    formatDayMonthYearTime(open.joinedAt),
                  ],
                  [
                    "Waitlist Position",
                    open.position === null ? "-" : `${open.position} for this model`,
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
                    open.requested,
                  ],
                  [
                    "Offered",
                    open.offered,
                  ],
                  [
                    "Paid",
                    open.paid,
                  ],
                  [
                    "Assigned",
                    open.assigned,
                  ],
                  [
                    "Still Waiting",
                    open.waiting,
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
                <OfferHistory id={open.id} />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
