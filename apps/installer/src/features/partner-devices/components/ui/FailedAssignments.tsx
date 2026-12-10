import type { FailedAssignmentRow } from "@/features/partner-devices/utils/failedAssignments";
import {
  Cpu, PackageX, TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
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

/**
 * Devices → Stock Waitlist → Failed Automatic Assignments: tenants who paid for this partner's
 * devices where the system could not pick the units. The partner ticks units to assign by hand.
 */
export function FailedAssignments({ rows }: { rows: FailedAssignmentRow[] }) {
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    openId,
    setOpenId,
  ] = useState<string | null>(null);
  const [
    ticked,
    setTicked,
  ] = useState<string[]>([]);

  const shown = rows.filter(r => `${r.failure.customer} ${r.failure.reference} ${r.model}`.toLowerCase().includes(search.toLowerCase()));
  const open = rows.find(r => r.failure.id === openId) ?? null;
  const full = !!open && ticked.length >= open.remaining;

  const openRow = (id: string | null) => {
    setTicked([]);
    setOpenId(id);
  };
  const toggle = (imei: string) => {
    if (!open)
      return;
    setTicked(t => (t.includes(imei)
      ? t.filter(x => x !== imei)
      : [
          ...t,
          imei,
        ].slice(
          0,
          open.remaining,
        )));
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
              <CardDescription>Tenants who paid for your devices but the system could not pick the devices for them. Open a row to assign devices from your stock; sample records are labelled.</CardDescription>
            </div>
            <ExportButton
              rows={shown}
              filename="failed-automatic-assignments"
              label="Export"
              columns={[
                {
                  header: "Tenant",
                  accessor: r => r.failure.customer,
                },
                {
                  header: "Reference",
                  accessor: r => r.failure.reference,
                },
                {
                  header: "Manufacturer/Model",
                  accessor: r => r.model,
                },
                {
                  header: "Units Paid",
                  accessor: r => String(r.failure.paid),
                },
                {
                  header: "Units Assigned",
                  accessor: r => String(r.failure.assigned),
                },
                {
                  header: "Status",
                  accessor: r => r.status,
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
                <TableRow key={r.failure.id}>
                  <IconCell icon={Cpu}>
                    <p className="font-medium">{r.failure.customer}</p>
                    {r.failure.sample && <p className="text-xs text-muted-foreground">Sample record</p>}
                  </IconCell>
                  <TableCell>{r.failure.reference}</TableCell>
                  <TableCell>{r.model}</TableCell>
                  <TableCell>{r.failure.paid}</TableCell>
                  <TableCell>{r.failure.assigned}</TableCell>
                  <TableCell>
                    <ToneBadge
                      title="Automatic assignment failed"
                      className="rounded-full"
                    >
                      {r.status}
                    </ToneBadge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openRow(r.failure.id)}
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
                <DialogTitle>{open.failure.customer}</DialogTitle>
                <DialogDescription>
                  {open.failure.reference}
                  {" · "}
                  {open.model}
                  {" · Automatic assignment failed"}
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {([
                  [
                    "Units Paid",
                    open.failure.paid,
                  ],
                  [
                    "Units Assigned",
                    open.failure.assigned,
                  ],
                  [
                    "Still to Assign",
                    open.remaining,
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
              {open.units.length
                ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold">{`Devices you can assign (${ticked.length} of ${open.remaining} ticked)`}</p>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={full}
                            onClick={() => setTicked([
                              ...ticked,
                              ...open.units.map(u => u.imei).filter(i => !ticked.includes(i)),
                            ].slice(
                              0,
                              open.remaining,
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
                        {open.units.map((u) => {
                          const checked = ticked.includes(u.imei);
                          return (
                            <label
                              key={u.imei}
                              className={`flex items-center gap-3 rounded-xl border border-border/60 p-3 text-sm cursor-pointer ${!checked && full ? "opacity-50" : ""}`}
                            >
                              <Checkbox
                                checked={checked}
                                disabled={!checked && full}
                                onCheckedChange={() => toggle(u.imei)}
                                aria-label={`IMEI ${u.imei}`}
                              />
                              <div>
                                <p className="font-medium tabular-nums">{u.imei}</p>
                                <p className="text-xs text-muted-foreground">
                                  {open.model}
                                  {" · In Stock"}
                                </p>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                      {open.units.length < open.remaining && (
                        <p className="text-xs text-muted-foreground">
                          {`You have ${open.units.length} usable unit${open.units.length === 1 ? "" : "s"} but ${open.remaining} are still owed. Add more on your Stock page to finish this assignment.`}
                        </p>
                      )}
                    </div>
                  )
                : (
                    <div className="flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
                      <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                      <div className="space-y-2">
                        <p className="font-semibold">No devices to assign</p>
                        <p className="text-muted-foreground">{`Automatic assignment failed, and none of your ${open.model} units can be used right now. Add units for this model on your Stock page, then come back to assign them.`}</p>
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                        >
                          <Link to="/inventory?view=stock">Go to Stock</Link>
                        </Button>
                      </div>
                    </div>
                  )}
              {!!open.units.length && (
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => openRow(null)}
                  >
                    Cancel
                  </Button>
                  {/* ponytail: needs an endpoint to assign ticked units to a failed automatic assignment */}
                  <Button disabled>{ticked.length ? `Assign ${ticked.length} device${ticked.length === 1 ? "" : "s"}` : "Assign devices"}</Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
