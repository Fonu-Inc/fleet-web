import type {
  SupportCategory, TicketAttachment, TicketPriority,
} from "@/features/partner-support/utils/support";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Textarea } from "@/components/shadcn/textarea";
import { useTicketStore } from "@/features/partner-support/stores/ticketStore";
import {
  DETAILS_PLACEHOLDER, filesToAttachments, OTHER_CATEGORY, SUPPORT_CATEGORIES, TICKET_PRIORITIES,
} from "@/features/partner-support/utils/support";

/** My Tickets → Log Ticket: a short form to raise a ticket without the category walkthrough. */
export function LogTicketDialog({
  open, onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const createTicket = useTicketStore(s => s.createTicket);
  const [
    subject,
    setSubject,
  ] = useState("");
  const [
    category,
    setCategory,
  ] = useState<SupportCategory | null>(null);
  const [
    otherLabel,
    setOtherLabel,
  ] = useState("");
  const [
    priority,
    setPriority,
  ] = useState<TicketPriority>("medium");
  const [
    message,
    setMessage,
  ] = useState("");
  const [
    attachments,
    setAttachments,
  ] = useState<TicketAttachment[]>([]);

  const reset = () => {
    setSubject("");
    setCategory(null);
    setOtherLabel("");
    setPriority("medium");
    setMessage("");
    setAttachments([]);
  };
  const close = (next: boolean) => {
    if (!next)
      reset();
    onOpenChange(next);
  };
  const ready = !!category && (category.id !== "other" || !!otherLabel.trim()) && !!subject.trim() && !!message.trim();

  const submit = () => {
    if (!category || !ready)
      return;
    createTicket({
      subject: subject.trim(),
      description: message.trim(),
      category: category.ticketCategory,
      priority,
      partnerCategory: category.id === "other" ? otherLabel.trim() || "Other" : category.label,
      attachments,
    });
    toast.success("Ticket submitted to partner support.");
    close(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={close}
    >
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Log Ticket</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="log-subject">Title</Label>
            <Input
              id="log-subject"
              value={subject}
              onChange={e => setSubject(e.target.value)}
              placeholder="Briefly describe what you need help with"
            />
          </div>
          <div className="space-y-2">
            <Label>Category</Label>
            <Select
              value={category?.id ?? ""}
              onValueChange={(id) => {
                setCategory(id === "other" ? OTHER_CATEGORY : SUPPORT_CATEGORIES.find(c => c.id === id) ?? null);
                setOtherLabel("");
              }}
            >
              <SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger>
              <SelectContent>
                {SUPPORT_CATEGORIES.map(c => (
                  <SelectItem
                    key={c.id}
                    value={c.id}
                  >
                    {c.label}
                  </SelectItem>
                ))}
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {category?.id === "other" && (
            <div className="space-y-2">
              <Label htmlFor="log-other">Specify category</Label>
              <Input
                id="log-other"
                value={otherLabel}
                onChange={e => setOtherLabel(e.target.value)}
                placeholder="Enter the category"
              />
            </div>
          )}
          <div className="space-y-2">
            <Label>Priority</Label>
            <Select
              value={priority}
              onValueChange={v => setPriority(v as TicketPriority)}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {TICKET_PRIORITIES.map(p => (
                  <SelectItem
                    key={p}
                    value={p}
                    className="capitalize"
                  >
                    {p[0].toUpperCase() + p.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="log-message">Message</Label>
            <Textarea
              id="log-message"
              rows={5}
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder={DETAILS_PLACEHOLDER}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="log-files">Attachments</Label>
            <Input
              id="log-files"
              type="file"
              multiple
              accept="image/*,.pdf,.doc,.docx,.txt"
              onChange={e => setAttachments(filesToAttachments(e.target.files))}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => close(false)}
          >
            Cancel
          </Button>
          <Button
            disabled={!ready}
            onClick={submit}
          >
            Submit Ticket
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
