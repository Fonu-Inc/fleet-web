import type { TicketFile } from "@truckmoov/api/auth";
import type { PartnerTicketDetail } from "@truckmoov/api/auth/device-partner";
import { useQuery } from "@tanstack/react-query";
import {
  partnerRequests, partnerTicketQueryOptions, useAttachPartnerTicketFiles, useReplyPartnerTicket,
} from "@truckmoov/api/auth/device-partner";
import { formatBytes } from "@truckmoov/app-core/utils/general-utils";
import { formatWithPattern } from "@truckmoov/app-core/utils/time-utils";
import {
  Download, Paperclip, Send,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { Textarea } from "@/components/shadcn/textarea";
import { TicketFilesInput } from "@/features/partner-support/components/ui/TicketFilesInput";
import {
  isClosedTicket, ticketCategoryLabel,
} from "@/features/partner-support/utils/support";

const LONG = "PPp";
const MAX_REPLY = 5000;

const HISTORY_LABELS: Record<PartnerTicketDetail["history"][number]["type"], string> = {
  raised: "Ticket raised",
  reporter_replied: "You replied",
  support_replied: "Support replied",
  escalated: "Escalated",
  resolved: "Resolved",
  closed: "Closed",
};

const errorText = (error: unknown, fallback: string) => (error as { message?: string } | null)?.message || fallback;

function Item({
  label, value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 whitespace-pre-wrap text-sm">{value}</p>
    </div>
  );
}

function FileRow({
  ticketId, file,
}: {
  ticketId: string;
  file: TicketFile;
}) {
  const [
    busy,
    setBusy,
  ] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const { url } = await partnerRequests.ticketAttachmentLink({
        id: ticketId,
        attachmentId: file.id,
      });
      window.open(
        url,
        "_blank",
        "noopener",
      );
    }
    catch {
      toast.error("Unable to download that attachment.");
    }
    finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{file.fileName}</p>
        <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
      </div>
      <Button
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={download}
      >
        <Download className="mr-2 h-4 w-4" />
        Download
      </Button>
    </div>
  );
}

function Conversation({ ticket }: { ticket: PartnerTicketDetail }) {
  const reply = useReplyPartnerTicket();
  const attach = useAttachPartnerTicketFiles();
  const [
    message,
    setMessage,
  ] = useState("");
  const [
    files,
    setFiles,
  ] = useState<File[]>([]);
  const closed = isClosedTicket(ticket.status);
  const pending = reply.isPending || attach.isPending;
  const text = message.trim();

  const send = async () => {
    let sent: PartnerTicketDetail;
    try {
      sent = await reply.mutateAsync({
        id: ticket.id,
        message: text,
      });
    }
    catch (error) {
      toast.error(errorText(
        error,
        "Unable to send your reply.",
      ));
      return;
    }
    setMessage("");
    if (files.length) {
      const messageId = sent.messages.at(-1)?.id;
      try {
        await attach.mutateAsync({
          id: ticket.id,
          files,
          messageId,
        });
      }
      catch (error) {
        toast.warning(`Reply sent, but the files were not attached: ${errorText(
          error,
          "upload failed",
        )}`);
        return;
      }
      setFiles([]);
    }
    toast.success("Reply sent.");
  };

  return (
    <div className="space-y-3">
      <div className="max-h-72 space-y-3 overflow-y-auto rounded-xl bg-muted/30 p-3">
        <div className="rounded-xl bg-background p-3 text-sm">
          <p className="whitespace-pre-wrap">{ticket.description}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            {`Submitted ${formatWithPattern(
              ticket.createdAt,
              LONG,
            )}`}
          </p>
        </div>
        {ticket.messages.map(m => (
          <div
            key={m.id}
            className={m.author === "support" ? "mr-8 rounded-xl border bg-background p-3 text-sm" : "ml-8 rounded-xl bg-primary/10 p-3 text-sm"}
          >
            <p className="text-xs font-medium">{m.author === "support" ? m.senderName || "FleetPro Support" : "You"}</p>
            <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
            {m.attachments.length > 0 && (
              <div className="mt-2 space-y-1">
                {m.attachments.map(f => (
                  <FileRow
                    key={f.id}
                    ticketId={ticket.id}
                    file={f}
                  />
                ))}
              </div>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              {formatWithPattern(
                m.createdAt,
                LONG,
              )}
            </p>
          </div>
        ))}
      </div>
      {closed
        ? <p className="rounded-xl border bg-muted/40 p-3 text-sm text-muted-foreground">{`This ticket is ${ticket.status}, so it no longer takes replies. Raise a new ticket if you still need help.`}</p>
        : (
            <>
              <Textarea
                placeholder="Reply to FleetPro support"
                rows={3}
                maxLength={MAX_REPLY}
                value={message}
                onChange={e => setMessage(e.target.value)}
              />
              <TicketFilesInput
                id="ticket-reply-files"
                files={files}
                onChange={setFiles}
              />
              <Button
                disabled={!text || pending}
                onClick={send}
              >
                <Send className="mr-2 h-4 w-4" />
                Send Reply
              </Button>
            </>
          )}
    </div>
  );
}

/** A ticket's details, files, history and conversation with FleetPro support. */
export function TicketDetailsDialog({
  ticketId, onClose,
}: {
  ticketId: string | null;
  onClose: () => void;
}) {
  const query = useQuery({
    ...partnerTicketQueryOptions(ticketId ?? ""),
    enabled: !!ticketId,
  });
  if (!ticketId)
    return null;
  const ticket = query.data;
  return (
    <Dialog
      open
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{ticket ? `Ticket ${ticket.displayId}` : "Ticket"}</DialogTitle>
        </DialogHeader>
        {!ticket
          ? query.isError
            ? (
                <div className="space-y-3 text-sm text-muted-foreground">
                  <p>
                    {errorText(
                      query.error,
                      "Unable to load this ticket.",
                    )}
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => query.refetch()}
                  >
                    Try again
                  </Button>
                </div>
              )
            : <Skeleton className="h-64 w-full" />
          : (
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
                      value={ticket.title}
                    />
                    <Item
                      label="Category"
                      value={ticketCategoryLabel(ticket)}
                    />
                    <Item
                      label="Priority"
                      value={ticket.priority[0].toUpperCase() + ticket.priority.slice(1)}
                    />
                    <Item
                      label="Status"
                      value={ticket.statusLabel}
                    />
                    {ticket.issueType && ticket.category !== "other" && (
                      <Item
                        label="Issue"
                        value={ticket.issueType}
                      />
                    )}
                    {ticket.installation && (
                      <Item
                        label="Related installation"
                        value={ticket.installation.jobNumber ?? "Installation"}
                      />
                    )}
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
                            {ticket.attachments.map(f => (
                              <FileRow
                                key={f.id}
                                ticketId={ticket.id}
                                file={f}
                              />
                            ))}
                          </div>
                        )}
                  </div>
                  <div className="space-y-1 rounded-xl border p-3">
                    <p className="text-xs font-medium uppercase text-muted-foreground">Ticket History</p>
                    {ticket.history.map(h => (
                      <p
                        key={`${h.type}-${h.at}`}
                        className="text-sm"
                      >
                        {`${HISTORY_LABELS[h.type]} · ${formatWithPattern(
                          h.at,
                          LONG,
                        )}`}
                      </p>
                    ))}
                  </div>
                </TabsContent>
                <TabsContent value="conversation">
                  <Conversation ticket={ticket} />
                </TabsContent>
              </Tabs>
            )}
      </DialogContent>
    </Dialog>
  );
}
