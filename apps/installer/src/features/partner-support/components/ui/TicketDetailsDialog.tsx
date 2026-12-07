import type { SupportTicket } from "@/features/partner-support/utils/support";
import { formatWithPattern } from "@truckmoov/app-core/utils/time-utils";
import {
  Download, Paperclip, Send,
} from "lucide-react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { Textarea } from "@/components/shadcn/textarea";
import {
  humanize, ticketRef,
} from "@/features/partner-support/utils/support";
import { downloadFile } from "@/shared/utils/csv";

const LONG = "PPp";

function Item({
  label, value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm capitalize">{value}</p>
    </div>
  );
}

/**
 * Ticket details and conversation. ponytail: replies are disabled until the support
 * conversation endpoint ships, as they are for the design's sample tickets.
 */
export function TicketDetailsDialog({
  ticket, onClose,
}: {
  ticket: SupportTicket | null;
  onClose: () => void;
}) {
  if (!ticket)
    return null;
  return (
    <Dialog
      open
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{`Ticket #${ticketRef(ticket.id)}`}</DialogTitle>
        </DialogHeader>
        <Tabs
          defaultValue="details"
          className="space-y-4"
        >
          <TabsList className="rounded-xl">
            <TabsTrigger
              value="details"
              className="rounded-lg px-3.5"
            >
              Ticket Details
            </TabsTrigger>
            <TabsTrigger
              value="conversation"
              className="rounded-lg px-3.5"
            >
              Conversation
            </TabsTrigger>
          </TabsList>
          <TabsContent
            value="details"
            className="space-y-4"
          >
            <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2">
              <Item
                label="Title"
                value={ticket.subject}
              />
              <Item
                label="Category"
                value={humanize(ticket.category)}
              />
              <Item
                label="Priority"
                value={ticket.priority}
              />
              <Item
                label="Status"
                value={humanize(ticket.status)}
              />
              <div className="sm:col-span-2">
                <Item
                  label="Message"
                  value={ticket.description}
                />
              </div>
            </div>
            <div className="rounded-xl border p-4">
              <p className="mb-3 flex items-center gap-2 text-xs font-medium uppercase text-muted-foreground">
                <Paperclip className="h-3.5 w-3.5" />
                Attachments
              </p>
              {ticket.attachments.length === 0
                ? <p className="text-sm text-muted-foreground">No attachments on this ticket.</p>
                : (
                    <div className="space-y-2">
                      {ticket.attachments.map(a => (
                        <div
                          key={a.name}
                          className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{a.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {`${(a.name.split(".").pop() || "file").toUpperCase()} · ${Math.max(
                                1,
                                Math.ceil(a.size / 1024),
                              )} KB`}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => downloadFile(
                              a.name,
                              `Attachment: ${a.name}`,
                            )}
                          >
                            <Download className="mr-2 h-4 w-4" />
                            Download
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
            </div>
            <div className="rounded-xl border p-3">
              <p className="text-xs font-medium uppercase text-muted-foreground">Ticket History</p>
              <p className="mt-2 text-sm">
                {`Created ${formatWithPattern(
                  ticket.createdAt,
                  LONG,
                )}`}
              </p>
              <p className="text-sm">
                {`Last updated ${formatWithPattern(
                  ticket.updatedAt,
                  LONG,
                )}`}
              </p>
            </div>
          </TabsContent>
          <TabsContent value="conversation">
            <div className="space-y-3">
              <div className="max-h-72 space-y-3 overflow-y-auto rounded-xl bg-muted/30 p-3">
                <div className="rounded-xl bg-background p-3 text-sm">
                  <p>{ticket.description}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {`Submitted ${formatWithPattern(
                      ticket.createdAt,
                      LONG,
                    )}`}
                  </p>
                </div>
              </div>
              <Textarea
                placeholder="Reply to Fleet Pro support"
                rows={3}
                disabled
              />
              <Button disabled>
                <Send className="mr-2 h-4 w-4" />
                Send Reply
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
