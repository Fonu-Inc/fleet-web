import type {
  SupportTicket, TicketCategory, TicketPriority,
} from "@/features/partner-support/utils/support";
import { formatDayMonthYear } from "@truckmoov/app-core/utils/time-utils";
import {
  CircleCheck, CircleDot, ClipboardList, Eye, FileText, Loader, Plus, Search, SlidersHorizontal,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/shadcn/popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import { LogTicketDialog } from "@/features/partner-support/components/ui/LogTicketDialog";
import { TicketDetailsDialog } from "@/features/partner-support/components/ui/TicketDetailsDialog";
import { useTicketStore } from "@/features/partner-support/stores/ticketStore";
import {
  humanize, TICKET_FILTER_CATEGORIES, TICKET_PRIORITIES, TICKET_STATUSES,
} from "@/features/partner-support/utils/support";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { IconCell } from "@/shared/components/ui/IconCell";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

type Draft = {
  pri: TicketPriority[];
  cat: TicketCategory[];
  from: string;
  to: string;
};

const EMPTY_DRAFT: Draft = {
  pri: [],
  cat: [],
  from: "",
  to: "",
};

function toggle<T>(list: T[], item: T) {
  return list.includes(item) ? list.filter(x => x !== item) : [
    ...list,
    item,
  ];
}

/** Support → My Tickets: ticket counts, the ticket list with filters, and Log Ticket. */
export function MyTickets() {
  const tickets = useTicketStore(s => s.tickets);
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState("all");
  const [
    applied,
    setApplied,
  ] = useState<Draft>(EMPTY_DRAFT);
  const [
    draft,
    setDraft,
  ] = useState<Draft>(EMPTY_DRAFT);
  const [
    filterOpen,
    setFilterOpen,
  ] = useState(false);
  const [
    viewing,
    setViewing,
  ] = useState<SupportTicket | null>(null);
  const [
    logging,
    setLogging,
  ] = useState(false);

  const q = search.toLowerCase();
  const shown = tickets.filter((t) => {
    if (q && !`${t.id} ${t.subject} ${t.description}`.toLowerCase().includes(q))
      return false;
    if (status !== "all" && t.status !== status)
      return false;
    if (applied.pri.length && !applied.pri.includes(t.priority))
      return false;
    if (applied.cat.length && !applied.cat.includes(t.category))
      return false;
    const day = t.createdAt.slice(
      0,
      10,
    );
    return !(applied.from && day < applied.from) && !(applied.to && day > applied.to);
  });
  const count = (s: SupportTicket["status"]) => tickets.filter(t => t.status === s).length;
  const activeFilters = applied.pri.length + applied.cat.length + (applied.from ? 1 : 0) + (applied.to ? 1 : 0);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setLogging(true)}>
          <Plus className="mr-2 h-4 w-4" />
          {" "}
          Log Ticket
        </Button>
      </div>
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiTile
            title="Total Tickets"
            value={tickets.length}
            icon={ClipboardList}
          />
          <KpiTile
            title="Open"
            value={count("open")}
            icon={CircleDot}
          />
          <KpiTile
            title="In Progress"
            value={count("in_progress")}
            icon={Loader}
            variant="warning"
          />
          <KpiTile
            title="Resolved"
            value={count("resolved") + count("closed")}
            icon={CircleCheck}
            variant="success"
          />
        </div>
        <Card>
          <CardHeader className="space-y-4">
            <div>
              <CardTitle>My Support Tickets</CardTitle>
              {/* The design's CardTitle adds this description to every card without one. */}
              <CardDescription className="mt-4">Reported issues, support requests, and resolution progress.</CardDescription>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search tickets..."
                  className="pl-9"
                />
              </div>
              <Select
                value={status}
                onValueChange={setStatus}
              >
                <SelectTrigger className="sm:w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  {TICKET_STATUSES.map(s => (
                    <SelectItem
                      key={s}
                      value={s}
                      className="capitalize"
                    >
                      {humanize(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Popover
                open={filterOpen}
                onOpenChange={(o) => {
                  setFilterOpen(o);
                  if (o)
                    setDraft(applied);
                }}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="gap-2"
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    Filter
                    {activeFilters > 0 && (
                      <ToneBadge
                        tone={false}
                        className="ml-1 h-5 px-1.5"
                      >
                        {activeFilters}
                      </ToneBadge>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className="w-80 space-y-4"
                >
                  <p className="text-sm font-semibold">Only show tickets by...</p>
                  <div className="space-y-2">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Date Submitted</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label
                          htmlFor="tickets-from"
                          className="text-xs"
                        >
                          From
                        </Label>
                        <Input
                          id="tickets-from"
                          type="date"
                          value={draft.from}
                          onChange={e => setDraft({
                            ...draft,
                            from: e.target.value,
                          })}
                        />
                      </div>
                      <div>
                        <Label
                          htmlFor="tickets-to"
                          className="text-xs"
                        >
                          To
                        </Label>
                        <Input
                          id="tickets-to"
                          type="date"
                          value={draft.to}
                          onChange={e => setDraft({
                            ...draft,
                            to: e.target.value,
                          })}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Priority</p>
                    {TICKET_PRIORITIES.map(p => (
                      <label
                        key={p}
                        className="flex items-center gap-2 text-sm capitalize"
                      >
                        <Checkbox
                          checked={draft.pri.includes(p)}
                          onCheckedChange={() => setDraft({
                            ...draft,
                            pri: toggle(
                              draft.pri,
                              p,
                            ),
                          })}
                        />
                        {p}
                      </label>
                    ))}
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Category</p>
                    {TICKET_FILTER_CATEGORIES.map(c => (
                      <label
                        key={c}
                        className="flex items-center gap-2 text-sm capitalize"
                      >
                        <Checkbox
                          checked={draft.cat.includes(c)}
                          onCheckedChange={() => setDraft({
                            ...draft,
                            cat: toggle(
                              draft.cat,
                              c,
                            ),
                          })}
                        />
                        {humanize(c)}
                      </label>
                    ))}
                  </div>
                  <div className="flex justify-between border-t pt-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setApplied(EMPTY_DRAFT);
                        setFilterOpen(false);
                      }}
                    >
                      Show All
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        setApplied(draft);
                        setFilterOpen(false);
                      }}
                    >
                      Apply
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Date Submitted</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map(t => (
                    <TableRow key={t.id}>
                      <IconCell
                        icon={FileText}
                        className="font-medium"
                      >
                        {t.subject}
                      </IconCell>
                      <TableCell className="max-w-[260px] truncate text-muted-foreground">{t.description}</TableCell>
                      <TableCell className="capitalize">{humanize(t.category)}</TableCell>
                      <TableCell>
                        <ToneBadge
                          variant="outline"
                          className="capitalize"
                        >
                          {humanize(t.status)}
                        </ToneBadge>
                      </TableCell>
                      <TableCell className="capitalize">{t.priority}</TableCell>
                      <TableCell>{formatDayMonthYear(t.createdAt)}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setViewing(t)}
                        >
                          <Eye className="mr-2 h-4 w-4" />
                          View Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {shown.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="py-12 text-center text-muted-foreground"
                      >
                        No tickets match your filters.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
      <TicketDetailsDialog
        ticket={viewing}
        onClose={() => setViewing(null)}
      />
      <LogTicketDialog
        open={logging}
        onOpenChange={setLogging}
      />
    </div>
  );
}
