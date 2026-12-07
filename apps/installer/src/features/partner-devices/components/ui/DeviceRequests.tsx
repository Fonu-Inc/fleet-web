import type { FilterDraft } from "@/components/shadcn/platform-filter-popover";
import type { WaitlistEntry } from "@/shared/utils/partnerDemoSeed";
import {
  formatRelative, formatWithPattern,
} from "@truckmoov/app-core/utils/time-utils";
import {
  Building2,
  Calendar,
  CircleCheck,
  CircleX,
  Clock,
  Cpu,
  Eye,
  FileText,
  Hash,
  Search,
  User,
  Wifi,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { ExportButton } from "@/components/shadcn/export-button";
import { Input } from "@/components/shadcn/input";
import { PlatformFilterPopover } from "@/components/shadcn/platform-filter-popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Separator } from "@/components/shadcn/separator";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { IconCell } from "@/shared/components/ui/IconCell";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";
import { usePartnerStore } from "@/shared/stores/partnerStore";

type Request = {
  entry: WaitlistEntry;
  manufacturer: string;
  model: string;
  status: string;
};

const STATUS_OPTIONS = [
  {
    value: "all",
    label: "All statuses",
  },
  {
    value: "pending_review",
    label: "Pending Review",
  },
  {
    value: "approved",
    label: "Approved",
  },
  {
    value: "rejected",
    label: "Rejected",
  },
];

function statusOf(w: WaitlistEntry) {
  if (w.allocated >= w.quantity)
    return "Allocated";
  return w.allocated > 0 ? "Partly Allocated" : "Waiting for stock";
}

/** Table badge: these waitlist states are none of the review states, so the design's muted fallback. */
function statusBadge(status: string) {
  return (
    <ToneBadge
      variant="outline"
      className="bg-muted text-muted-foreground border-border"
    >
      {status.replace(
        /_/g,
        " ",
      )}
    </ToneBadge>
  );
}

/**
 * Devices → Device Request: customer requests for this partner's models and how far stock
 * covers them. ponytail: built from the stock waitlist until the backend has device requests
 * for partners, so approval counts show a dash, as in the design.
 */
export function DeviceRequests() {
  const models = usePartnerStore(s => s.models);
  const waitlist = usePartnerStore(s => s.waitlist);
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
  ] = useState<FilterDraft>({
    priority: { enabled: false },
    organisation: { enabled: false },
  });
  const [
    openId,
    setOpenId,
  ] = useState<string | null>(null);

  const requests: Request[] = waitlist.flatMap((entry) => {
    const m = models.find(x => x.id === entry.modelId);
    return m
      ? [
          {
            entry,
            manufacturer: m.manufacturer,
            model: m.model,
            status: statusOf(entry),
          },
        ]
      : [];
  });
  const organisation = filters.organisation?.enabled ? filters.organisation.value : undefined;
  const priority = filters.priority?.enabled ? filters.priority.value : undefined;
  const query = search.trim().toLowerCase();
  // Waitlist requests carry no review state, so only "All statuses" lists them (as in the design).
  const shown = requests.filter(r => status === "all"
    && (!priority || priority === "normal")
    && (!organisation || r.entry.customer === organisation)
    && (!query || r.entry.customer.toLowerCase().includes(query)));
  const open = openId ? requests.find(r => r.entry.id === openId) : undefined;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiTile
          title="Total Devices Requested"
          value={requests.length}
          icon={Cpu}
        />
        <KpiTile
          title="Pending Review"
          value="—"
          icon={Clock}
          variant="warning"
        />
        <KpiTile
          title="Approved Requests"
          value="—"
          icon={CircleCheck}
          variant="success"
        />
        <KpiTile
          title="Rejected Requests"
          value="—"
          icon={CircleX}
          variant="danger"
        />
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Cpu className="h-5 w-5" />
                Device Requests
              </CardTitle>
              <CardDescription>Tenant-submitted device provisioning requests awaiting platform review and fulfilment</CardDescription>
            </div>
            <ExportButton
              filename="device-provisioning-queue"
              rows={shown}
              columns={[
                {
                  header: "TENANT",
                  accessor: r => r.entry.customer,
                },
                {
                  header: "Email",
                  accessor: () => "—",
                },
                {
                  header: "Devices",
                  accessor: r => r.entry.quantity,
                },
                {
                  header: "Manufacturer/Model",
                  accessor: r => `${r.manufacturer} / ${r.model}`,
                },
                {
                  header: "Use Case",
                  accessor: () => "",
                },
                {
                  header: "Notes",
                  accessor: () => "",
                },
                {
                  header: "Priority",
                  accessor: () => "normal",
                },
                {
                  header: "Status",
                  accessor: r => r.status,
                },
                {
                  header: "Requested",
                  accessor: r => formatWithPattern(
                    r.entry.joinedAt,
                    "yyyy-MM-dd HH:mm",
                  ),
                },
              ]}
            />
          </div>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search organisation, email, use case or notes…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select
              value={status}
              onValueChange={setStatus}
            >
              <SelectTrigger className="w-full md:w-[170px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map(o => (
                  <SelectItem
                    key={o.value}
                    value={o.value}
                  >
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <PlatformFilterPopover
              entity="Requests"
              fields={[
                {
                  key: "priority",
                  label: "Priority",
                  type: "select",
                  options: [
                    {
                      value: "urgent",
                      label: "Urgent",
                    },
                    {
                      value: "high",
                      label: "High",
                    },
                    {
                      value: "normal",
                      label: "Normal",
                    },
                    {
                      value: "low",
                      label: "Low",
                    },
                  ],
                },
                {
                  key: "organisation",
                  label: "Organisation",
                  type: "select",
                  options: [...new Set(requests.map(r => r.entry.customer))].map(c => ({
                    value: c,
                    label: c,
                  })),
                },
              ]}
              value={filters}
              onApply={setFilters}
              onReset={() => setFilters({
                priority: { enabled: false },
                organisation: { enabled: false },
              })}
            />
          </div>
        </CardHeader>
        <CardContent>
          {shown.length === 0
            ? (
                <div className="text-center py-12 text-muted-foreground text-sm">
                  <Cpu className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No device provisioning requests found</p>
                  <p className="text-xs">Adjust filters or wait for tenants to request devices</p>
                </div>
              )
            : (
                <div className="overflow-x-auto rounded-md border">
                  <Table className="w-max min-w-full table-auto [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap">
                    <TableHeader>
                      <TableRow>
                        <TableHead>TENANT</TableHead>
                        <TableHead>Request Email</TableHead>
                        <TableHead>Quantity</TableHead>
                        <TableHead className="whitespace-nowrap">Manufacturer/Model</TableHead>
                        <TableHead>Use Case</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Date Requested</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {shown.map(r => (
                        <TableRow key={r.entry.id}>
                          <IconCell icon={Cpu}>
                            <div className="font-medium">{r.entry.customer}</div>
                          </IconCell>
                          <TableCell className="text-sm text-muted-foreground">—</TableCell>
                          <TableCell>{r.entry.quantity}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            {r.manufacturer}
                            {" / "}
                            {r.model}
                          </TableCell>
                          <TableCell>—</TableCell>
                          <TableCell>{statusBadge(r.status)}</TableCell>
                          <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                            <div>
                              {formatWithPattern(
                                r.entry.joinedAt,
                                "MMM d, yyyy",
                              )}
                            </div>
                            <div className="text-xs opacity-70">{formatRelative(r.entry.joinedAt)}</div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-8"
                                onClick={() => setOpenId(r.entry.id)}
                              >
                                <Eye className="h-3.5 w-3.5 mr-1.5" />
                                View details
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
        </CardContent>
      </Card>

      <Dialog
        open={!!open}
        onOpenChange={o => !o && setOpenId(null)}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Device Request Details
                </DialogTitle>
                <DialogDescription>
                  Request #
                  {open.entry.id.slice(
                    0,
                    8,
                  )}
                  {" • Submitted "}
                  {formatWithPattern(
                    open.entry.joinedAt,
                    "MMM d, yyyy 'at' HH:mm",
                  )}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-2"><ToneBadge variant="outline">{open.status}</ToneBadge></div>
                <Separator />
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Building2 className="h-3 w-3" />
                      {" "}
                      Organisation
                    </p>
                    <p className="font-medium">{open.entry.customer}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <User className="h-3 w-3" />
                      {" "}
                      Requesting Email
                    </p>
                    <p className="font-medium text-sm break-all">—</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Hash className="h-3 w-3" />
                      {" "}
                      Number of Devices
                    </p>
                    <p className="font-medium text-lg">{open.entry.quantity}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Wifi className="h-3 w-3" />
                      {" "}
                      Use Case
                    </p>
                    <p className="font-medium capitalize">—</p>
                  </div>
                  <div className="space-y-1 col-span-2">
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {" "}
                      Date Submitted
                    </p>
                    <p className="font-medium">
                      {formatWithPattern(
                        open.entry.joinedAt,
                        "MMM d, yyyy HH:mm",
                      )}
                    </p>
                  </div>
                </div>
                <Separator />
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Notes</p>
                  <p className="text-sm bg-muted p-3 rounded-md whitespace-pre-wrap">
                    <span className="text-muted-foreground italic">No additional notes provided.</span>
                  </p>
                </div>
              </div>
              <DialogFooter className="flex-col sm:flex-row gap-2">
                <Button
                  variant="outline"
                  onClick={() => setOpenId(null)}
                >
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
