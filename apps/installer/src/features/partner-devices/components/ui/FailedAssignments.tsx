import type { PartnerWaitlistRow } from "@truckmoov/api/auth/device-partner";
import { useQuery } from "@tanstack/react-query";
import {
  partnerWaitlistRequestQueryOptions, useAssignPartnerWaitlistRequest,
} from "@truckmoov/api/auth/device-partner";
import {
  Cpu, PackageX, TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { ExportButton } from "@/components/shadcn/export-button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { TableToolbar } from "@/components/shadcn/table-toolbar";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { IconCell } from "@/shared/components/ui/IconCell";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

const modelOf = (r: PartnerWaitlistRow) => `${r.manufacturer} / ${r.model}`;
function remainingOf(r: PartnerWaitlistRow) {
  return Math.max(
    0,
    r.paid - r.assigned,
  );
}

/**
 * Devices → Stock Waitlist → Failed Automatic Assignments: tenants who paid for this partner's
 * devices where the system could not move the paid units to them. The partner assigns them by hand.
 */
export function FailedAssignments({
  rows, openId, onOpenChange,
}: {
  rows: PartnerWaitlistRow[];
  openId: string | null;
  onOpenChange: (id: string | null) => void;
}) {
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    ticked,
    setTicked,
  ] = useState<string[]>([]);
  const detail = useQuery(partnerWaitlistRequestQueryOptions(openId ?? ""));
  const assign = useAssignPartnerWaitlistRequest();

  const shown = rows.filter(r => `${r.organisation} ${r.reference} ${modelOf(r)}`.toLowerCase().includes(search.toLowerCase()));
  const open = rows.find(r => r.id === openId) ?? null;
  const remaining = open ? remainingOf(open) : 0;
  const units = detail.data?.paidUnits ?? [];
  const full = !!open && ticked.length >= remaining;

  const openRow = (id: string | null) => {
    setTicked([]);
    onOpenChange(id);
  };
  const toggle = (deviceId: string) => {
    if (!open)
      return;
    setTicked(t => (t.includes(deviceId)
      ? t.filter(x => x !== deviceId)
      : [
          ...t,
          deviceId,
        ].slice(
          0,
          remaining,
        )));
  };
  const submit = () => {
    if (!open)
      return;
    assign.mutate(
      {
        id: open.id, deviceIds: ticked,
      },
      {
        onSuccess: () => {
          toast.success(`${ticked.length} device${ticked.length === 1 ? "" : "s"} assigned to ${open.organisation}`);
          openRow(null);
        },
        onError: error => toast.error(error.message),
      },
    );
  };

  return (
    <>
      <Card className="rounded-2xl">
        <CardHeader className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <PackageX className="h-5 w-5 text-destructive" />
                Failed Automatic Assignments
              </CardTitle>
              <CardDescription>Tenants who paid for your devices but the system could not move the paid devices to them. Open a row to assign them by hand.</CardDescription>
            </div>
            <ExportButton
              rows={shown}
              filename="failed-automatic-assignments"
              label="Export"
              columns={[
                {
                  header: "Tenant",
                  accessor: r => r.organisation,
                },
                {
                  header: "Reference",
                  accessor: r => r.reference,
                },
                {
                  header: "Manufacturer/Model",
                  accessor: modelOf,
                },
                {
                  header: "Units Paid",
                  accessor: r => String(r.paid),
                },
                {
                  header: "Units Assigned",
                  accessor: r => String(r.assigned),
                },
                {
                  header: "Status",
                  accessor: () => "Failed",
                },
              ]}
            />
          </div>
          <TableToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by tenant, reference or model…"
          />
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table className="[&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
            <TableHeader>
              <TableRow>
                <TableHead>Tenant</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Manufacturer/Model</TableHead>
                <TableHead>Units Paid</TableHead>
                <TableHead>Units Assigned</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map(r => (
                <TableRow key={r.id}>
                  <IconCell icon={Cpu}>
                    <p className="font-medium">{r.organisation}</p>
                  </IconCell>
                  <TableCell>{r.reference}</TableCell>
                  <TableCell>{modelOf(r)}</TableCell>
                  <TableCell>{r.paid}</TableCell>
                  <TableCell>{r.assigned}</TableCell>
                  <TableCell>
                    <ToneBadge
                      title="Automatic assignment failed"
                      className="rounded-full"
                    >
                      Failed
                    </ToneBadge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openRow(r.id)}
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
              {rows.length ? "No failed assignments match this search." : "No automatic assignments have failed."}
            </p>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={!!open}
        onOpenChange={o => !o && openRow(null)}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{open.organisation}</DialogTitle>
                <DialogDescription>
                  {open.reference}
                  {" · "}
                  {modelOf(open)}
                  {" · Automatic assignment failed"}
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {([
                  [
                    "Units Paid",
                    open.paid,
                  ],
                  [
                    "Units Assigned",
                    open.assigned,
                  ],
                  [
                    "Still to Assign",
                    remaining,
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
                    <p className="font-semibold break-words">{v}</p>
                  </div>
                ))}
              </div>
              {detail.isLoading
                ? <p className="text-sm text-muted-foreground">Loading the paid devices…</p>
                : units.length
                  ? (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold">{`Paid devices to assign (${ticked.length} of ${remaining} ticked)`}</p>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={full}
                              onClick={() => setTicked([
                                ...ticked,
                                ...units.map(u => u.id).filter(i => !ticked.includes(i)),
                              ].slice(
                                0,
                                remaining,
                              ))}
                            >
                              Select all
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={!ticked.length}
                              onClick={() => setTicked([])}
                            >
                              Clear selection
                            </Button>
                          </div>
                        </div>
                        <div className="max-h-64 space-y-2 overflow-y-auto">
                          {units.map((u) => {
                            const checked = ticked.includes(u.id);
                            return (
                              <label
                                key={u.id}
                                className={`flex items-center gap-3 rounded-xl border border-border/60 p-3 text-sm cursor-pointer ${!checked && full ? "opacity-50" : ""}`}
                              >
                                <Checkbox
                                  checked={checked}
                                  disabled={!checked && full}
                                  onCheckedChange={() => toggle(u.id)}
                                  aria-label={`IMEI ${u.imei}`}
                                />
                                <div>
                                  <p className="font-medium tabular-nums">{u.imei}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {modelOf(open)}
                                    {" · Paid"}
                                  </p>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )
                  : (
                      <div className="flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
                        <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                        <div className="space-y-2">
                          <p className="font-semibold">No paid devices to assign</p>
                          <p className="text-muted-foreground">None of the devices paid for on this request are from your stock and still waiting to move to the customer.</p>
                        </div>
                      </div>
                    )}
              {!!units.length && (
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => openRow(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    disabled={!ticked.length || assign.isPending}
                    onClick={submit}
                  >
                    {ticked.length ? `Assign ${ticked.length} device${ticked.length === 1 ? "" : "s"}` : "Assign devices"}
                  </Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
