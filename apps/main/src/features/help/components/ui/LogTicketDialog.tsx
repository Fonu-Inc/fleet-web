import type {
  SupportTicketCategory, SupportTicketChannel, SupportTicketOptions, SupportTicketPriority,
} from "@truckmoov/api/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  getProfileQueryOptions,
  getSupportTicketOptionsQueryOptions,
  useAttachSupportTicketFiles,
  useCreateSupportTicket,
} from "@truckmoov/api/auth";
import { getInitials } from "@truckmoov/app-core/utils/general-utils";
import {
  FileText, Image as ImageIcon, Ticket, UploadCloud, X,
} from "lucide-react";
import {
  useEffect, useRef, useState,
} from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/shadcn/form";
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
import { useAuthStore } from "@/features/auth/stores/authStore";
import {
  addTicketFiles, MAX_TICKET_FILE_MB, MAX_TICKET_FILES, MIN_TICKET_TEXT, TICKET_FILE_ACCEPT,
} from "@/features/help/utils/ticketAttachments";
import { TICKET_PRIORITY } from "@/features/help/utils/ticketBadges";
import { EVEN_WITH_FIELD_ERRORS } from "@/lib/zodChecks";

/** The design's 40px select trigger (the shared one is 36px). */
const SELECT_TRIGGER = "h-10 rounded-xl px-3.5 focus:ring-primary/50 focus:border-primary transition-colors duration-150";

export const LOG_TICKET_FORM_ID = "log-ticket-form";

function textRule(field: string, max: number) {
  return z.string().trim().min(
    MIN_TICKET_TEXT,
    `${field} needs at least ${MIN_TICKET_TEXT} characters`,
  ).max(max);
}

const logTicketSchema = z.object({
  title: textRule(
    "Ticket title",
    120,
  ),
  message: textRule(
    "Message",
    2000,
  ),
  channel: z.string().min(
    1,
    "Pick a channel",
  ),
  otherChannel: z.string().trim().max(60),
  category: z.string().min(
    1,
    "Pick a category",
  ),
  priority: z.string(),
}).refine(
  values => values.channel !== "other" || values.otherChannel.length > 0,
  {
    path: ["otherChannel"], message: "Specify the other channel", ...EVEN_WITH_FIELD_ERRORS,
  },
);

type LogTicketValues = z.infer<typeof logTicketSchema>;

const EMPTY_VALUES: LogTicketValues = {
  title: "", message: "", channel: "", otherChannel: "", category: "", priority: "",
};

/** Channel and category open on the first server option, priority on Medium. */
function optionDefaults(options: SupportTicketOptions | undefined) {
  return {
    channel: options?.channels[0]?.value ?? "",
    category: options?.categories[0]?.value ?? "",
    priority: options?.priorities.find(p => p.value === "medium")?.value ?? options?.priorities[0]?.value ?? "",
  };
}

type LogTicketDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The design shows the Reporter row to enterprise roles, not to an owner-operator. */
  showReporter: boolean;
  onSuccess?: () => void;
};

export function LogTicketDialog({
  open, onOpenChange, showReporter, onSuccess,
}: LogTicketDialogProps) {
  const { user } = useAuthStore();
  const createTicket = useCreateSupportTicket();
  const attachFiles = useAttachSupportTicketFiles();
  const optionsQuery = useQuery(getSupportTicketOptionsQueryOptions());
  const options = optionsQuery.data?.data;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const form = useForm<LogTicketValues>({
    resolver: zodResolver(logTicketSchema),
    defaultValues: EMPTY_VALUES,
  });

  const [
    attachments,
    setAttachments,
  ] = useState<File[]>([]);
  const [
    isDragging,
    setIsDragging,
  ] = useState(false);

  const profileQuery = useQuery({
    ...getProfileQueryOptions(),
    enabled: showReporter,
  });
  const profile = profileQuery.data?.data?.profile as { fullName?: string } | undefined;
  const reporterName = profile?.fullName?.trim() || user?.email || "-";
  const isSubmitting = createTicket.isPending || attachFiles.isPending;
  const channel = form.watch("channel");

  // The selects default to the first server option once the options load.
  useEffect(
    () => {
      if (!options)
        return;
      const defaults = optionDefaults(options);
      ([
        "channel",
        "category",
        "priority",
      ] as const).forEach((key) => {
        if (!form.getValues(key)) {
          form.setValue(
            key,
            defaults[key],
          );
        }
      });
    },
    [
      form,
      options,
    ],
  );

  const reset = () => {
    form.reset({
      ...EMPTY_VALUES, ...optionDefaults(options),
    });
    setAttachments([]);
  };

  const handleFiles = (files: FileList | null) => {
    setAttachments(prev => addTicketFiles(
      prev,
      files,
    ));
  };

  const removeFile = (idx: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== idx));
  };

  const finish = () => {
    reset();
    onOpenChange(false);
    onSuccess?.();
  };

  const onSubmit = async (values: LogTicketValues) => {
    try {
      const response = await createTicket.mutateAsync({
        data: {
          category: values.category as SupportTicketCategory,
          subject: values.title,
          description: values.message,
          priority: values.priority as SupportTicketPriority,
          channel: values.channel as SupportTicketChannel,
          otherChannel: values.channel === "other" ? values.otherChannel : undefined,
        },
      });

      if (attachments.length > 0) {
        try {
          await attachFiles.mutateAsync({
            id: response.data.id,
            data: attachments,
          });
        }
        catch {
          toast.warning("Ticket logged, but attachments could not be uploaded");
          finish();
          return;
        }
      }

      toast.success("Ticket logged successfully");
      finish();
    }
    catch {
      toast.error("Unable to log ticket. Please try again.");
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base">Log a Ticket</DialogTitle>
          <DialogDescription className="text-xs">
            Submit a new support ticket with details about your issue.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            id={LOG_TICKET_FORM_ID}
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-3 py-1"
          >
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel
                    className="text-xs"
                    required
                  >
                    Ticket title
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Short summary of the issue"
                      maxLength={120}
                      className="h-9"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="message"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel
                    className="text-xs"
                    required
                  >
                    Message
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Describe what happened, when it started, and any steps to reproduce."
                      rows={4}
                      maxLength={2000}
                      className="text-sm"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {showReporter && (
              <div className="space-y-1.5">
                <Label className="text-xs">Reporter</Label>
                <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-2.5 py-1.5">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                    {getInitials(reporterName)}
                  </div>
                  <span className="text-sm">{reporterName}</span>
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <FormField
                  control={form.control}
                  name="channel"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Channel</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={optionsQuery.isLoading || !options}
                      >
                        <FormControl>
                          <SelectTrigger className={SELECT_TRIGGER}>
                            <SelectValue placeholder={optionsQuery.isLoading ? "Loading..." : "Select channel"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {options?.channels.map(c => (
                            <SelectItem
                              key={c.value}
                              value={c.value}
                            >
                              {c.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {channel === "other" && (
                  <FormField
                    control={form.control}
                    name="otherChannel"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Input
                            placeholder="Specify other channel..."
                            maxLength={60}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>

              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Category</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={optionsQuery.isLoading || !options}
                    >
                      <FormControl>
                        <SelectTrigger className={SELECT_TRIGGER}>
                          <SelectValue placeholder={optionsQuery.isLoading ? "Loading..." : "Select category"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {options?.categories.map(c => (
                          <SelectItem
                            key={c.value}
                            value={c.value}
                          >
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="priority"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Priority</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={optionsQuery.isLoading || !options}
                  >
                    <FormControl>
                      <SelectTrigger className={SELECT_TRIGGER}>
                        <SelectValue placeholder={optionsQuery.isLoading ? "Loading..." : "Select priority"} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {options?.priorities.map(p => (
                        <SelectItem
                          key={p.value}
                          value={p.value}
                        >
                          {/* The design shows the bare level ("Medium"); the server label adds a gloss. */}
                          {TICKET_PRIORITY[p.value as SupportTicketPriority]?.label ?? p.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Attachments */}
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
                {/* The design says "max 8 files"; the server takes MAX_TICKET_FILES. */}
                <p className="text-xs text-muted-foreground">{`Images and documents up to ${MAX_TICKET_FILE_MB}MB each (max ${MAX_TICKET_FILES} files)`}</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={TICKET_FILE_ACCEPT}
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
                  {attachments.map((file, idx) => {
                    const isImage = file.type.startsWith("image/");
                    return (
                      <li
                        key={`${file.name}-${file.size}-${file.lastModified}`}
                        className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm"
                      >
                        {isImage
                          ? (
                              <ImageIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                            )
                          : (
                              <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                            )}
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
                            removeFile(idx);
                          }}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </form>
        </Form>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={LOG_TICKET_FORM_ID}
            loading={isSubmitting}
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
