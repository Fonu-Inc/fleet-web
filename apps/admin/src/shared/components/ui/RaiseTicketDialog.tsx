import type { SystemSupportTicket } from "@truckmoov/api/auth";
import {
  FileText, Image as ImageIcon, Ticket, UploadCloud, X,
} from "lucide-react";
import {
  useRef, useState,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Textarea } from "@/components/shadcn/textarea";
import { useProfileName } from "@/shared/hooks/useProfileName";
import { useBackOfficeStore } from "@/shared/stores/backOfficeStore";
import { useSupportPartnerStore } from "@/shared/stores/supportPartnerStore";
import {
  BACK_OFFICE_IDENTITY, backOfficeAccess, CSP_DEMO_PARTNER_ID,
} from "@/shared/utils/backOffice";

/** The design's channel (`Gje`) and category (`Mes`) lists for customer tickets. */
const CHANNELS = [
  {
    value: "device", label: "Device & Tracking",
  },
  {
    value: "sim", label: "SIM & Connectivity",
  },
  {
    value: "vehicle", label: "Vehicle",
  },
  {
    value: "whatsapp", label: "Messaging (WhatsApp / SMS)",
  },
  {
    value: "billing", label: "Billing & Wallet",
  },
  {
    value: "none", label: "Other",
  },
];

const CATEGORIES = [
  {
    value: "device_tracking", label: "Device & Tracking",
  },
  {
    value: "sim_connectivity", label: "SIM & Connectivity",
  },
  {
    value: "messaging", label: "Messaging",
  },
  {
    value: "billing", label: "Billing",
  },
  {
    value: "account_access", label: "Account / Access",
  },
  {
    value: "other", label: "Other",
  },
];

const FILE_ACCEPT = "image/*,.pdf,.doc,.docx,.txt,.csv,.xlsx,.xls";
const MAX_FILE_MB = 10;
const MAX_FILES = 8;

/**
 * "Raise a ticket" for one of the Customer Support Partner's tenants (the
 * design's customer-targeted ticket dialog).
 *
 * ponytail: the API has no customer-targeted ticket creation for staff, so the
 * ticket is kept in the browser-local support store, as the design does.
 * Attachments are recorded by name and size only.
 */
export function RaiseTicketDialog({
  customer, onOpenChange,
}: {
  customer: {
    id: string; name: string;
  } | null;
  onOpenChange: (open: boolean) => void;
}) {
  const persona = useBackOfficeStore(s => s.persona);
  const access = backOfficeAccess(persona);
  const assignments = useSupportPartnerStore(s => s.assignments);
  const partners = useSupportPartnerStore(s => s.partners);
  const addTicket = useSupportPartnerStore(s => s.addTicket);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [
    title,
    setTitle,
  ] = useState("");
  const [
    message,
    setMessage,
  ] = useState("");
  const [
    channel,
    setChannel,
  ] = useState("device");
  const [
    otherChannel,
    setOtherChannel,
  ] = useState("");
  const [
    category,
    setCategory,
  ] = useState("device_tracking");
  const [
    priority,
    setPriority,
  ] = useState("medium");
  const [
    attachments,
    setAttachments,
  ] = useState<File[]>([]);
  const [
    isDragging,
    setIsDragging,
  ] = useState(false);
  const [
    error,
    setError,
  ] = useState("");
  const profileName = useProfileName();
  const reporterName = persona ? BACK_OFFICE_IDENTITY[persona].name : profileName || "Platform Admin";

  const reset = () => {
    setTitle("");
    setMessage("");
    setChannel("device");
    setOtherChannel("");
    setCategory("device_tracking");
    setPriority("medium");
    setAttachments([]);
    setError("");
  };

  const close = () => {
    reset();
    onOpenChange(false);
  };

  const handleFiles = (files: FileList | null) => {
    if (!files)
      return;
    const accepted: File[] = [];
    Array.from(files).forEach((file) => {
      if (file.size > MAX_FILE_MB * 1024 * 1024) {
        toast.error(`${file.name} exceeds ${MAX_FILE_MB}MB`);
        return;
      }
      accepted.push(file);
    });
    setAttachments(prev => [
      ...prev,
      ...accepted,
    ].slice(
      0,
      MAX_FILES,
    ));
  };

  const handleSubmit = () => {
    if (!customer)
      return;
    if (!title.trim() || !message.trim()) {
      toast.error("Title and message are required");
      return;
    }
    if (channel === "none" && !otherChannel.trim()) {
      toast.error("Please specify the other channel");
      return;
    }
    setError("");
    if (access.isCsp && assignments[customer.id] !== CSP_DEMO_PARTNER_ID) {
      setError("This customer is no longer assigned to you.");
      return;
    }
    const now = new Date().toISOString();
    const assignedTo = assignments[customer.id] ?? null;
    const ticket: SystemSupportTicket = {
      id: `csp-ticket-${crypto.randomUUID()}`,
      tenantId: customer.id,
      subject: title.trim(),
      description: message.trim(),
      category,
      priority,
      contextType: channel,
      otherChannel: channel === "none" ? otherChannel.trim() : null,
      status: "open",
      reporterName,
      escalatedAt: null,
      resolvedAt: null,
      closedAt: null,
      createdAt: now,
      updatedAt: now,
      createdBy: reporterName,
      assignedTo,
      contextSnapshot: {
        tenantName: customer.name,
        tenantType: "Enterprise",
        reporterName,
        assignedPartnerName: partners.find(p => p.id === assignedTo)?.fullName,
        sample: true,
        attachments: attachments.map(file => ({
          name: file.name,
          size: file.size,
          type: file.type,
        })),
      },
    };
    addTicket(ticket);
    toast.success(`Ticket raised for ${customer.name}.`);
    close();
  };

  return (
    <Dialog
      open={!!customer}
      onOpenChange={open => (open ? onOpenChange(true) : close())}
    >
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base">Raise a ticket</DialogTitle>
          <DialogDescription className="text-xs">
            Submit a new support ticket with details about your issue.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="ticket-customer">Customer</Label>
            <Input
              id="ticket-customer"
              value={customer?.name ?? ""}
              readOnly
            />
          </div>
          {error && (
            <p
              role="alert"
              className="text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <div className="space-y-1.5">
            <Label
              htmlFor="ticket-title"
              className="text-xs"
            >
              Ticket title *
            </Label>
            <Input
              id="ticket-title"
              placeholder="Short summary of the issue"
              value={title}
              onChange={e => setTitle(e.target.value)}
              maxLength={120}
              className="h-9"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="ticket-message"
              className="text-xs"
            >
              Message *
            </Label>
            <Textarea
              id="ticket-message"
              placeholder="Describe what happened, when it started, and any steps to reproduce."
              value={message}
              onChange={e => setMessage(e.target.value)}
              rows={4}
              maxLength={2000}
              className="text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Reporter</Label>
            <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-2.5 py-1.5">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                {reporterName.slice(
                  0,
                  2,
                ).toUpperCase()}
              </div>
              <span className="text-sm">{reporterName}</span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ticket-channel">Channel *</Label>
              <Select
                value={channel}
                onValueChange={setChannel}
              >
                <SelectTrigger id="ticket-channel">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CHANNELS.map(c => (
                    <SelectItem
                      key={c.value}
                      value={c.value}
                    >
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {channel === "none" && (
                <Input
                  placeholder="Specify other channel..."
                  value={otherChannel}
                  onChange={e => setOtherChannel(e.target.value)}
                  maxLength={60}
                />
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ticket-category">Category *</Label>
              <Select
                value={category}
                onValueChange={setCategory}
              >
                <SelectTrigger id="ticket-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(c => (
                    <SelectItem
                      key={c.value}
                      value={c.value}
                    >
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ticket-priority">Priority</Label>
            <Select
              value={priority}
              onValueChange={setPriority}
            >
              <SelectTrigger id="ticket-priority">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Attachments</Label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed px-4 py-6 cursor-pointer transition-colors ${
                isDragging
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <UploadCloud className="h-6 w-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground text-center">
                Drag & drop files here, or
                {" "}
                <span className="text-primary font-medium">browse</span>
              </p>
              <p className="text-xs text-muted-foreground">
                {`Images and documents up to ${MAX_FILE_MB}MB each (max ${MAX_FILES} files)`}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept={FILE_ACCEPT}
                multiple
                className="hidden"
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
            {attachments.length > 0 && (
              <ul className="space-y-1.5">
                {attachments.map(file => (
                  <li
                    key={`${file.name}-${file.size}-${file.lastModified}`}
                    className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm"
                  >
                    {file.type.startsWith("image/")
                      ? <ImageIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                      : <FileText className="h-4 w-4 text-muted-foreground shrink-0" />}
                    <span className="truncate flex-1">{file.name}</span>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {(file.size / 1024).toFixed(0)}
                      {" "}
                      KB
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAttachments(prev => prev.filter(f => f !== file));
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={close}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            size="sm"
          >
            <Ticket className="h-4 w-4 mr-2" />
            Submit Ticket
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
