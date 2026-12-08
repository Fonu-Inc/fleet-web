import type { SystemSupportTicket } from "@truckmoov/api/auth";
import type { TicketStatus } from "./AdminTicketSheet";
import type { TicketPriority } from "./ticketTable";
import { formatDayMonthYearTime } from "@truckmoov/app-core/utils/time-utils";
import {
  ArrowUpRight,
  CheckCircle2,
  CircleDot,
  Eye,
  Loader2,
  MessageSquare,
  Search,
  SlidersHorizontal,
  Ticket as TicketIcon,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { ExportButton } from "@/components/shadcn/export-button";
import { Input } from "@/components/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shadcn/table";
import { useBackOfficeTickets } from "@/shared/hooks/useBackOfficeScope";
import { statusToneClass } from "@/shared/utils/statusTone";
import {
  channelFromContext,
  formatCategory,
  priorityConfig,
  statusConfig,
} from "./ticketTable";

const CLOSED = [
  "resolved",
  "closed",
];

function snapshot(ticket: SystemSupportTicket, key: string) {
  const value = ticket.contextSnapshot?.[key];
  return typeof value === "string" ? value : "";
}

function tenantOf(ticket: SystemSupportTicket) {
  return snapshot(
    ticket,
    "tenantName",
  ) || "-";
}
function reporterOf(ticket: SystemSupportTicket) {
  return snapshot(
    ticket,
    "reporterName",
  ) || ticket.reporterName?.trim() || "Unknown reporter";
}
function withOf(ticket: SystemSupportTicket) {
  return ticket.assignedTo ? snapshot(
    ticket,
    "assignedPartnerName",
  ) || "Assigned support partner" : "General queue";
}
function channelOf(ticket: SystemSupportTicket) {
  return ticket.channel ? formatCategory(ticket.channel) : channelFromContext(ticket.contextType ?? undefined);
}
const statusOf = (ticket: SystemSupportTicket) => statusConfig[ticket.status as TicketStatus] ?? statusConfig.open;
const priorityOf = (ticket: SystemSupportTicket) => priorityConfig[ticket.priority as TicketPriority] ?? priorityConfig.medium;

/**
 * `/support` for a back-office persona: the reference's AllTicketsTab in its
 * restricted form (`wGs`). Only the scoped tenants' tickets, a "With" column, and a
 * read-only View Details dialog in place of the admin sheet.
 */
export function BackOfficeTickets({ isCsp }: { isCsp: boolean }) {
  const {
    tickets, ticketsLoading, isLoading, error, refetch,
  } = useBackOfficeTickets();
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    statusFilter,
    setStatusFilter,
  ] = useState("all");
  const [
    selected,
    setSelected,
  ] = useState<SystemSupportTicket | null>(null);

  const q = search.toLowerCase();
  const rows = tickets.filter((ticket) => {
    const matches = ticket.subject.toLowerCase().includes(q)
      || (ticket.description ?? "").toLowerCase().includes(q)
      || ticket.id.toLowerCase().includes(q)
      || tenantOf(ticket).toLowerCase().includes(q)
      || reporterOf(ticket).toLowerCase().includes(q);
    const inStatus = statusFilter === "all"
      || (statusFilter === "open" && !CLOSED.includes(ticket.status))
      || (statusFilter === "closed" && CLOSED.includes(ticket.status))
      || ticket.status === statusFilter;
    return matches && inStatus;
  });

  if (isLoading || ticketsLoading) {
    return (
      <div className="space-y-3 py-6">
        {[
          1,
          2,
          3,
          4,
        ].map(i => (
          <Skeleton
            key={i}
            className="h-12 w-full"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-12 text-center space-y-3">
        <p role="alert">Couldn't load this.</p>
        <Button
          variant="outline"
          onClick={() => refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  const kpis = [
    {
      label: "Total Tickets", value: tickets.length, icon: TicketIcon, accent: "text-foreground",
    },
    {
      label: "Open", value: tickets.filter(t => !CLOSED.includes(t.status)).length, icon: CircleDot, accent: "text-chart-5",
    },
    {
      label: "In Progress", value: tickets.filter(t => t.status === "in_progress").length, icon: Loader2, accent: "text-primary",
    },
    {
      label: "Escalated", value: tickets.filter(t => t.status === "escalated").length, icon: ArrowUpRight, accent: "text-destructive",
    },
    {
      label: "Closed", value: tickets.filter(t => CLOSED.includes(t.status)).length, icon: CheckCircle2, accent: "text-muted-foreground",
    },
  ];

  return (
    <>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Card key={kpi.label}>
                <CardContent className="flex items-center gap-3 p-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted">
                    <Icon className={`h-4 w-4 ${kpi.accent}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground truncate">{kpi.label}</p>
                    <p className="text-xl font-semibold leading-tight">{kpi.value}</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle>{isCsp ? "My Customers' Tickets" : "Enterprise Tickets"}</CardTitle>
                <CardDescription>Customer support requests and their latest recorded status.</CardDescription>
              </div>
              <ExportButton
                rows={rows}
                filename="all_support_tickets"
                columns={[
                  {
                    header: "Title", accessor: t => t.subject,
                  },
                  {
                    header: "Tenant", accessor: tenantOf,
                  },
                  {
                    header: "Tenant Type", accessor: () => "Enterprise",
                  },
                  {
                    header: "Reporter", accessor: reporterOf,
                  },
                  {
                    header: "With", accessor: withOf,
                  },
                  {
                    header: "Channel", accessor: channelOf,
                  },
                  {
                    header: "Category", accessor: t => formatCategory(t.category),
                  },
                  {
                    header: "Status", accessor: t => statusOf(t).label,
                  },
                  {
                    header: "Priority", accessor: t => priorityOf(t).label,
                  },
                  {
                    header: "Created", accessor: t => t.createdAt,
                  },
                ]}
              />
            </div>
            <div className="flex flex-col gap-2 pt-4 md:flex-row md:items-center">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by ID, title, tenant, or reporter..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-9 h-9 border-border bg-transparent font-semibold placeholder:font-normal hover:bg-secondary"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                >
                  <SelectTrigger className="h-9 w-[160px] border-border bg-transparent font-semibold hover:bg-secondary">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="waiting_on_tenant">Awaiting Response</SelectItem>
                    <SelectItem value="escalated">Escalated</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
                {/* As in the reference, the restricted view's Filter button opens nothing. */}
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 font-semibold"
                >
                  <SlidersHorizontal className="h-4 w-4 mr-2" />
                  Filter
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {rows.length === 0
              ? (
                  <div className="py-12 text-center">
                    <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">No tickets found</h3>
                    <p className="text-sm text-muted-foreground">
                      {search ? "Try adjusting your search or filters" : "No support tickets have been logged yet"}
                    </p>
                  </div>
                )
              : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Title</TableHead>
                          <TableHead>Tenant</TableHead>
                          <TableHead>Tenant Type</TableHead>
                          <TableHead>Reporter</TableHead>
                          <TableHead>With</TableHead>
                          <TableHead>Channel</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Priority</TableHead>
                          <TableHead>Date Raised</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.map((ticket) => {
                          const status = statusOf(ticket);
                          const priority = priorityOf(ticket);
                          const reporter = reporterOf(ticket);
                          const initials = reporter
                            .split(" ")
                            .map(p => p[0])
                            .filter(Boolean)
                            .slice(
                              0,
                              2,
                            )
                            .join("")
                            .toUpperCase();
                          return (
                            <TableRow
                              key={ticket.id}
                              className="cursor-pointer"
                              onClick={() => setSelected(ticket)}
                            >
                              <TableCell className="font-medium max-w-[220px] truncate">{ticket.subject}</TableCell>
                              <TableCell className="text-sm max-w-[180px] truncate">{tenantOf(ticket)}</TableCell>
                              <TableCell className="text-sm whitespace-nowrap">Enterprise</TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                                    {initials || "?"}
                                  </div>
                                  <span className="text-sm truncate">{reporter}</span>
                                </div>
                              </TableCell>
                              <TableCell
                                className="text-sm max-w-[180px] truncate"
                                title={withOf(ticket)}
                              >
                                {withOf(ticket)}
                              </TableCell>
                              <TableCell className="text-sm">{channelOf(ticket)}</TableCell>
                              <TableCell className="text-sm">{formatCategory(ticket.category)}</TableCell>
                              <TableCell>
                                <Badge
                                  variant={status.variant}
                                  className={statusToneClass(status.label)}
                                >
                                  {status.label}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant="outline"
                                  className={`rounded-full px-2.5 ${priority.className}`}
                                >
                                  {priority.label}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-sm whitespace-nowrap">{formatDayMonthYearTime(ticket.createdAt)}</TableCell>
                              <TableCell className="text-right">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelected(ticket);
                                  }}
                                >
                                  <Eye className="h-4 w-4 mr-1.5" />
                                  View Details
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
          </CardContent>
        </Card>
      </div>

      {/* The reference opens this read-only dialog for its own sample tickets only and
          nothing for live ones; here every row opens it, so View Details always works. */}
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open)
            setSelected(null);
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="break-words">{selected?.subject}</DialogTitle>
            <DialogDescription>{selected && tenantOf(selected)}</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <dl className="grid grid-cols-2 gap-4 text-sm">
                {[
                  [
                    "Status",
                    statusOf(selected).label,
                  ],
                  [
                    "With",
                    withOf(selected),
                  ],
                  [
                    "Raised by",
                    snapshot(
                      selected,
                      "reporterName",
                    ) || selected.reporterName || "Unknown",
                  ],
                  [
                    "Date raised",
                    formatDayMonthYearTime(selected.createdAt),
                  ],
                  [
                    "Category",
                    formatCategory(selected.category),
                  ],
                ].map(([
                  label,
                  value,
                ]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="break-words mt-1">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm whitespace-pre-wrap break-words border-t pt-4">{selected.description || "-"}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
