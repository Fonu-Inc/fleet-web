import type {
  SupportTicketAttachment,
  SupportTicketDetail,
} from "@truckmoov/api/auth";
import {
  useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  AUTH_QUERY_KEY,
  getSupportTicketAttachmentLink,
  getSupportTicketOptionsQueryOptions,
  getSupportTicketQueryOptions,
} from "@truckmoov/api/auth";
import {
  formatBytes, getInitials,
} from "@truckmoov/app-core/utils/general-utils";
import {
  formatRelative, formatWithPattern,
} from "@truckmoov/app-core/utils/time-utils";
import {
  FileText,
  Image as ImageIcon,
  Loader2,
  Paperclip,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Label } from "@/components/shadcn/label";
import { Separator } from "@/components/shadcn/separator";
import {
  channelName,
  formatTicketCategory,
  TICKET_BADGE, TICKET_PRIORITY, TICKET_STATUS,
} from "@/features/help/utils/ticketBadges";
import { cn } from "@/lib/utils";

type ViewTicketDialogProps = {
  ticketId: string | null;
  onClose: () => void;
};

function isImageAttachment(attachment: SupportTicketAttachment) {
  return attachment.contentType.startsWith("image/")
    || /\.(?:png|jpe?g|gif|webp|svg|bmp)$/i.test(attachment.filename);
}

// Links are signed for five minutes; refetch a little before that.
const LINK_STALE_MS = 4 * 60 * 1000;

function attachmentLinkQuery(attachment: SupportTicketAttachment) {
  return {
    queryKey: [
      ...AUTH_QUERY_KEY.supportTicket(attachment.ticketId),
      "attachment",
      attachment.id,
    ],
    queryFn: () => getSupportTicketAttachmentLink({
      id: attachment.ticketId, attachmentId: attachment.id,
    }),
    staleTime: LINK_STALE_MS,
  };
}

/** Opens the attachment in a new tab; the tab is opened first so the popup blocker allows it. */
function useOpenAttachment() {
  const queryClient = useQueryClient();
  return async (attachment: SupportTicketAttachment) => {
    const tab = window.open(
      "",
      "_blank",
    );
    try {
      const { data } = await queryClient.fetchQuery(attachmentLinkQuery(attachment));
      if (tab) {
        tab.opener = null;
        tab.location.href = data.url;
      }
      else {
        window.location.assign(data.url);
      }
    }
    catch {
      tab?.close();
      toast.error(`Couldn't open ${attachment.filename}`);
    }
  };
}

function ImageThumb({
  attachment, onOpen,
}: {
  attachment: SupportTicketAttachment; onOpen: () => void;
}) {
  const { data } = useQuery(attachmentLinkQuery(attachment));
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative block aspect-video overflow-hidden rounded-md border bg-muted"
    >
      {data?.data.url
        ? (
            <img
              src={data.data.url}
              alt={attachment.filename}
              className="h-full w-full object-cover transition-transform group-hover:scale-105"
            />
          )
        : (
            <div className="flex h-full w-full items-center justify-center">
              <ImageIcon className="h-6 w-6 text-muted-foreground" />
            </div>
          )}
      <div className="absolute inset-x-0 bottom-0 truncate bg-background/80 px-2 py-1 text-left text-[10px]">
        {attachment.filename}
      </div>
    </button>
  );
}

function AttachmentList({ attachments }: { attachments: SupportTicketAttachment[] }) {
  const open = useOpenAttachment();
  const images = attachments.filter(isImageAttachment);
  const files = attachments.filter(a => !isImageAttachment(a));
  return (
    <div className="space-y-2">
      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {images.map(attachment => (
            <ImageThumb
              key={attachment.id}
              attachment={attachment}
              onOpen={() => void open(attachment)}
            />
          ))}
        </div>
      )}
      {files.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {files.map(attachment => (
            <button
              key={attachment.id}
              type="button"
              onClick={() => void open(attachment)}
              className="flex items-center gap-2 p-2.5 rounded-lg border bg-card text-left"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted">
                <FileText className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium truncate">{attachment.filename}</p>
                <p className="text-[10px] text-muted-foreground">{formatBytes(attachment.sizeBytes)}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The design's read-only View Ticket body. Replies, close and reopen live in the support chat. */
function TicketDetails({ detail }: { detail: SupportTicketDetail }) {
  const {
    attachments, ticket,
  } = detail;
  const priority = TICKET_PRIORITY[ticket.priority];
  const categories = useQuery(getSupportTicketOptionsQueryOptions()).data?.data.categories;
  const reporterDisplay = ticket.reporterName ?? "Former user";
  const ticketAttachments = attachments.filter(a => !a.messageId);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <div className="space-y-1 sm:col-span-2">
          <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Title</Label>
          <p className="text-sm font-semibold leading-snug">{ticket.subject}</p>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Ticket ID</Label>
          <p className="text-sm font-medium font-mono">{ticket.displayId}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-6 gap-y-4">
        <div className="space-y-1">
          <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Category</Label>
          <p className="text-sm font-medium">
            {formatTicketCategory(
              ticket.category,
              categories,
            )}
          </p>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Priority</Label>
          <div>
            <Badge
              variant="outline"
              className={cn(
                TICKET_BADGE,
                priority.className,
              )}
            >
              {priority.label}
            </Badge>
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Channel</Label>
          <p className="text-sm font-medium">{channelName(ticket)}</p>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Reporter</Label>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-[11px] font-semibold">
              {getInitials(reporterDisplay)}
            </div>
            <p className="text-sm font-medium truncate">{reporterDisplay}</p>
          </div>
        </div>
        <div className="space-y-1 col-span-2">
          <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Created</Label>
          <p className="text-sm">
            {formatWithPattern(
              ticket.createdAt,
              "PPp",
              "-",
            )}
            {" "}
            <span className="text-muted-foreground">
              (
              {formatRelative(
                ticket.createdAt,
                "-",
              )}
              )
            </span>
          </p>
        </div>
      </div>

      <Separator />

      <div className="space-y-2">
        <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Issue Description</Label>
        <p className="text-sm p-3 rounded-lg bg-muted/50 leading-relaxed whitespace-pre-wrap">
          {ticket.description}
        </p>
      </div>

      <div className="space-y-2">
        <Label className="text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
          <Paperclip className="h-3 w-3" />
          Attachments (
          {ticketAttachments.length}
          )
        </Label>
        {ticketAttachments.length === 0
          ? <p className="text-sm text-muted-foreground">No attachments.</p>
          : <AttachmentList attachments={ticketAttachments} />}
      </div>
    </div>
  );
}

export function ViewTicketDialog({
  ticketId, onClose,
}: ViewTicketDialogProps) {
  const {
    data, error, isLoading, refetch,
  } = useQuery(getSupportTicketQueryOptions(ticketId ?? ""));
  const status = data?.data ? TICKET_STATUS[data.data.ticket.status] : null;

  if (!ticketId)
    return null;

  return (
    <Dialog
      open
      onOpenChange={open => !open && onClose()}
    >
      <DialogContent className="max-w-xl p-0 gap-0 max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <DialogTitle className="text-lg leading-tight">View Ticket</DialogTitle>
              <DialogDescription className="text-xs mt-1">
                Read-only view of your support ticket. Updates and replies are managed by the platform support team.
              </DialogDescription>
            </div>
            {status && (
              <Badge
                variant="outline"
                className={cn(
                  TICKET_BADGE,
                  "shrink-0",
                  status.softClassName,
                )}
              >
                {status.label}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-2">Only the platform support team can change ticket status.</p>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {isLoading && (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
            </div>
          )}
          {error && (
            <div className="py-16 text-center">
              <p className="text-sm text-muted-foreground">Unable to load this ticket.</p>
              <Button
                variant="link"
                onClick={() => refetch()}
              >
                Try again
              </Button>
            </div>
          )}
          {data?.data && <TicketDetails detail={data.data} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
