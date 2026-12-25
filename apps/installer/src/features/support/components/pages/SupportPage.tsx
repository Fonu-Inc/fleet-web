import type { ColumnDef } from "@tanstack/react-table";
import type {
  InstallerIssueType,
  InstallerOptionItem,
  InstallerSupportTicket,
  InstallerSupportTicketStatus,
  SupportTicketPriority,
  TicketFile,
  TicketHistoryEvent,
} from "@truckmoov/api/auth";
import type {
  ElementType, ReactNode,
} from "react";
import {
  getInstallerSupportTicketAttachmentLink,
  useCreateInstallerSupportTicket,
  useInstallerDisplayPreferences,
  useInstallerJobs,
  useInstallerOptions,
  useInstallerProfile,
  useInstallerSupportTicket,
  useInstallerSupportTickets,
  useReplyInstallerSupportTicket,
  useUploadInstallerSupportTicketFiles,
} from "@truckmoov/api/auth";
import { debounce } from "@truckmoov/app-core/utils/general-utils";
import { formatDateInTimezone } from "@truckmoov/app-core/utils/time-utils";
import { useServerPagination } from "@truckmoov/reusables/hooks/useServerPagination";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  CircleCheck,
  CircleDot,
  CircleHelp,
  ClipboardList,
  Clock,
  Cpu,
  Download,
  Eye,
  FileText,
  LifeBuoy,
  Lightbulb,
  Loader,
  MapPin,
  Paperclip,
  Phone,
  Plus,
  Search,
  Send,
  SlidersHorizontal,
  Truck,
  Wifi,
  Wrench,
} from "lucide-react";
import {
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { StatCard } from "@/components/dashboard/StatCard";
import { QueryState } from "@/components/QueryState";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import { DataTable } from "@/components/shadcn/data-table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/shadcn/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/shadcn/tabs";
import { Textarea } from "@/components/shadcn/textarea";
import { nigerianMobile } from "@/features/support/utils/callbackPhone";
import { cn } from "@/lib/utils";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/Card";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

type SupportCategory = {
  /** The API category (POST /auth/installer/support/tickets `category`). */
  key: InstallerIssueType;
  label: string;
  description: string;
  icon: ElementType;
  /** The design's chip labels, used only when GET /auth/installer/options sends no `chips`. */
  issues: string[];
};

// The design's six categories (Lds in the reference app), in its order and words.
const CATEGORIES: SupportCategory[] = [
  {
    key: "device_hardware",
    label: "Device & Hardware",
    description: "Faulty unit, damaged wiring harness, device will not power up.",
    icon: Cpu,
    issues: [
      "Device does not power on after wiring",
      "Device is physically damaged or missing parts",
      "IMEI label unreadable or does not match the record",
      "Wrong device model delivered for this vehicle",
    ],
  },
  {
    key: "configuration_setup",
    label: "Configuration & Setup",
    description: "Device will not accept configuration or stays in the queue.",
    icon: Wrench,
    issues: [
      "Configuration commands are rejected by the device",
      "Device stuck on Configuration Pending",
      "Cannot mark the device as configured",
      "Firmware version is out of date",
    ],
  },
  {
    key: "sim_connectivity",
    label: "SIM & Connectivity",
    description: "No network, SIM not active, device not reporting after install.",
    icon: Wifi,
    issues: [
      "SIM shows no network on site",
      "SIM is not activated yet",
      "Device configured but no telemetry received",
      "Verification keeps failing",
    ],
  },
  {
    key: "job_scheduling",
    label: "Job & Scheduling",
    description: "Job details wrong, customer unavailable, need to reschedule.",
    icon: Truck,
    issues: [
      "Customer not available at the scheduled time",
      "Vehicle details on the job do not match the vehicle on site",
      "Job assigned outside my coverage area",
      "Need the job rescheduled",
    ],
  },
  {
    key: "site_access_safety",
    label: "Site Access & Safety",
    description: "Cannot reach the site, access denied, unsafe working conditions.",
    icon: MapPin,
    issues: [
      "Cannot gain access to the vehicle or premises",
      "Address on the job is incorrect",
      "Unsafe working conditions on site",
      "Vehicle in use and cannot be immobilised for install",
    ],
  },
  {
    key: "account_tools",
    label: "My Account & Tools",
    description: "Portal access, notifications, profile or capability changes.",
    icon: CircleHelp,
    issues: [
      "I cannot sign in or my session keeps expiring",
      "Not receiving job notifications",
      "My capabilities or coverage area need updating",
      "Something else",
    ],
  },
];

const PRIORITIES: SupportTicketPriority[] = [
  "low",
  "medium",
  "high",
  "critical",
];

/** The design's Urgency wording on the category form. */
const URGENCY_LABELS: Record<SupportTicketPriority, string> = {
  low: "Low, not blocking",
  medium: "Medium, slowing me down",
  high: "High, I am on site and blocked",
  critical: "Critical, safety or customer escalation",
};

const TITLE_PLACEHOLDER = "Briefly describe what you need help with";
const DETAILS_PLACEHOLDER = "Device IMEI, vehicle registration, what you tried on site, readings you took...";
const ATTACHMENT_TYPES = "image/*,.pdf,.doc,.docx,.txt";
const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
// Accepted jobs, open or finished; offers and unassigned jobs are left out.
const TICKET_JOB_STATUSES = "scheduled,in_progress,overdue,issue_reported,completed";
const TITLE_MAX = 120;
const OTHER_CATEGORY_MAX = 64;
const ANSWERED_STATUSES = new Set<InstallerSupportTicketStatus>([
  "resolved",
  "closed",
]);

/**
 * A category's "What is happening?" chips. The server's chips win when it sends any (their keys
 * go out as `issueCode`, which the API then requires); otherwise the design's labels.
 */
function useCategoryChips(key: InstallerIssueType | undefined) {
  const options = useInstallerOptions().data?.data;
  const server = key ? options?.supportCategories.find(c => c.key === key) : undefined;
  if (server?.chips?.length) {
    return {
      server,
      chips: server.chips,
      coded: true,
    };
  }
  return {
    server,
    chips: (CATEGORIES.find(c => c.key === key)?.issues ?? []).map(label => ({
      key: label,
      label,
    })),
    coded: false,
  };
}

type TicketDraft = {
  category: InstallerIssueType;
  /** The picked chip: its server key when `coded`, else the design's label. */
  issue: string;
  coded: boolean;
  title: string;
  relatedJobId?: string;
  priority: SupportTicketPriority;
  details: string;
  /** With category "other": what it is about. */
  otherCategory?: string;
  callbackPhone?: string;
  files: File[];
};

/** POST /auth/installer/support/tickets, then its files. Without a callback number in the draft, the profile's is sent. */
function useSubmitTicket() {
  const phone = useInstallerProfile().data?.data.personal.phoneNumber ?? "";
  const createTicket = useCreateInstallerSupportTicket();
  const uploadFiles = useUploadInstallerSupportTicketFiles();

  const submit = (draft: TicketDraft, onDone: () => void) => {
    if (draft.coded && !draft.issue) {
      toast.error("Select what is happening.");
      return;
    }
    if (draft.details.trim().length < 10) {
      toast.error("Describe the problem in a little more detail.");
      return;
    }
    const callbackPhone = draft.callbackPhone ?? phone;
    if (!callbackPhone) {
      toast.error("Add a phone number to your profile so the desk can call you back.");
      return;
    }

    createTicket.mutate(
      {
        data: {
          category: draft.category,
          issueCode: draft.coded ? draft.issue : undefined,
          title: draft.title.trim() || undefined,
          otherCategory: draft.otherCategory?.trim() || undefined,
          relatedJobId: draft.relatedJobId || undefined,
          priority: draft.priority,
          // An uncoded chip has no API field, so its label leads the description.
          description: [
            !draft.coded && draft.issue,
            draft.details.trim(),
          ].filter(Boolean).join("\n\n"),
          callbackPhone,
        },
      },
      {
        onSuccess: (res) => {
          if (!draft.files.length) {
            toast.success("Support ticket submitted.");
            onDone();
            return;
          }
          uploadFiles.mutate(
            {
              id: res.data.id,
              files: draft.files,
            },
            {
              onSuccess: () => toast.success("Support ticket submitted with its attachments."),
              onError: error => toast.error(`Ticket submitted, but the attachments did not upload: ${error.message}`),
              onSettled: onDone,
            },
          );
        },
        onError: error => toast.error(error.message),
      },
    );
  };

  return {
    submit,
    pending: createTicket.isPending || uploadFiles.isPending,
    phone,
  };
}

/** Up to five files of at most 10 MB; anything else is refused with a toast. */
function pickFiles(list: FileList | null) {
  const files = Array.from(list ?? []);
  if (files.length > MAX_FILES) {
    toast.error(`Attach at most ${MAX_FILES} files.`);
    return [];
  }
  const big = files.find(f => f.size > MAX_FILE_BYTES);
  if (big) {
    toast.error(`${big.name} is larger than 10 MB.`);
    return [];
  }
  return files;
}

/** The Attachments field: up to five files, uploaded once the ticket is created. */
function AttachmentsField({
  files, onChange, showList = true, label = "Attachments",
}: {
  files: File[];
  onChange: (files: File[]) => void;
  showList?: boolean;
  label?: string;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="file"
        multiple
        accept={ATTACHMENT_TYPES}
        onChange={(e) => {
          const picked = pickFiles(e.target.files);
          if (!picked.length)
            e.target.value = "";
          onChange(picked);
        }}
      />
      <p className="text-xs text-muted-foreground">Up to 5 files, 10 MB each.</p>
      {showList && files.length > 0 && (
        <div className="space-y-1">
          {files.map(f => (
            <p
              key={`${f.name}-${f.size}`}
              className="rounded-lg border px-3 py-2 text-xs"
            >
              {f.name}
              {" · "}
              {Math.ceil(f.size / 1024)}
              {" KB"}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/** The "What is happening?" chips: the design's outline badges, the picked one filled. */
function IssueChips({
  chips, value, onChange,
}: {
  chips: InstallerOptionItem[];
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label>What is happening?</Label>
      <div className="flex flex-wrap gap-2">
        {chips.map(c => (
          <ToneBadge
            key={c.key}
            tone={false}
            variant={value === c.key ? "default" : "outline"}
            className="cursor-pointer px-3 py-1.5"
            role="button"
            tabIndex={0}
            aria-pressed={value === c.key}
            onClick={() => onChange(c.key)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onChange(c.key);
              }
            }}
          >
            {c.label}
          </ToneBadge>
        ))}
      </div>
    </div>
  );
}

export default function SupportPage() {
  const [
    tab,
    setTab,
  ] = useState("report");
  const [
    logging,
    setLogging,
  ] = useState(false);

  return (
    <>
      <PageTitle
        title="Support"
        description="Raise field issues with the FleetPro installation desk and track your tickets"
      />
      <Tabs
        value={tab}
        onValueChange={setTab}
        className="space-y-6"
      >
        <TabsList className="rounded-xl">
          <TabsTrigger
            value="report"
            className="gap-2 rounded-lg px-3.5"
          >
            <LifeBuoy className="h-4 w-4" />
            {" "}
            Report an Issue
          </TabsTrigger>
          <TabsTrigger
            value="tickets"
            className="gap-2 rounded-lg px-3.5"
          >
            <Wrench className="h-4 w-4" />
            {" "}
            My Tickets
          </TabsTrigger>
        </TabsList>

        <TabsContent
          value="report"
          className="space-y-6"
        >
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">
            <p className="font-semibold">Support Tickets are for broader help and escalation.</p>
            <p className="mt-1 text-muted-foreground">For a problem affecting an active job, use Report Issue inside that installation so it remains linked to the work.</p>
          </div>
          <ReportIssue onSubmitted={() => setTab("tickets")} />
        </TabsContent>

        <TabsContent
          value="tickets"
          className="space-y-4"
        >
          <div className="flex justify-end">
            <Button onClick={() => setLogging(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {" "}
              Log Ticket
            </Button>
          </div>
          <MyTickets />
        </TabsContent>

        <Dialog
          open={logging}
          onOpenChange={setLogging}
        >
          <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Log Ticket</DialogTitle>
            </DialogHeader>
            <LogTicketForm onClose={() => setLogging(false)} />
          </DialogContent>
        </Dialog>
      </Tabs>
    </>
  );
}

/** Report an Issue: the category cards and field tips, then the picked category's form. */
function ReportIssue({ onSubmitted }: { onSubmitted: () => void }) {
  const optionsQuery = useInstallerOptions();
  const options = optionsQuery.data?.data;
  const [
    selected,
    setSelected,
  ] = useState<SupportCategory | null>(null);

  if (selected) {
    return (
      <CategoryForm
        key={selected.key}
        category={selected}
        onBack={() => setSelected(null)}
        onSubmitted={() => {
          setSelected(null);
          onSubmitted();
        }}
      />
    );
  }

  return (
    <QueryState
      query={optionsQuery}
      errorMessage="Unable to load the support categories."
      skeleton={(
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {CATEGORIES.map(c => (
            <Skeleton
              key={c.key}
              className="h-40 rounded-2xl"
            />
          ))}
        </div>
      )}
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CATEGORIES.map((c) => {
          const server = options?.supportCategories.find(o => o.key === c.key);
          return (
            <Card
              key={c.key}
              className="cursor-pointer transition-colors hover:border-primary/50"
              onClick={() => setSelected(c)}
            >
              <CardHeader className="space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                  <c.icon className="h-5 w-5 text-primary" />
                </div>
                <CardTitle className="text-base">{server?.label ?? c.label}</CardTitle>
                <CardDescription>{server?.description ?? c.description}</CardDescription>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lightbulb className="h-4 w-4 text-primary" />
            {" "}
            Field tips before you raise a ticket
          </CardTitle>
          <CardDescription className="mt-1.5">Checks that often fix the problem on site.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          {options?.fieldTips.length
            ? options.fieldTips.map(tip => <p key={tip}>{`• ${tip}`}</p>)
            : <p>No field tips yet.</p>}
        </CardContent>
      </Card>
    </QueryState>
  );
}

/**
 * The design's category form: chips, Title / Subject, related job and urgency, details,
 * attachments and the callback number.
 */
function CategoryForm({
  category, onBack, onSubmitted,
}: {
  category: SupportCategory;
  onBack: () => void;
  onSubmitted: () => void;
}) {
  const {
    server, chips, coded,
  } = useCategoryChips(category.key);
  const [
    jobSearchInput,
    setJobSearchInput,
  ] = useState("");
  const [
    jobSearch,
    setJobSearch,
  ] = useState("");
  const applyJobSearch = useMemo(
    () => debounce(
      (v: string) => setJobSearch(v.trim()),
      400,
    ),
    [],
  );
  useEffect(
    () => () => applyJobSearch.cancel(),
    [applyJobSearch],
  );
  const jobsQuery = useInstallerJobs({
    scope: "all",
    status: TICKET_JOB_STATUSES,
    ...(jobSearch && { search: jobSearch }),
    limit: 50,
  });
  const [
    pickedJob,
    setPickedJob,
  ] = useState<{
    id: string;
    label: string;
  }>();
  const jobs = (jobsQuery.data?.data.items ?? []).map(j => ({
    id: j.id,
    label: [
      j.jobNumber,
      j.firstVehicle?.registrationNumber,
      j.companyName,
    ].filter(Boolean).join(" · "),
  }));
  if (pickedJob && !jobs.some(j => j.id === pickedJob.id))
    jobs.unshift(pickedJob);
  const {
    submit, pending, phone,
  } = useSubmitTicket();
  const callbackId = useId();
  // Undefined until the installer edits it, so the profile's number shows once it has loaded.
  const [
    typedCallback,
    setTypedCallback,
  ] = useState<string>();
  const [
    submitted,
    setSubmitted,
  ] = useState(false);
  const callback = typedCallback ?? phone;
  const callbackPhone = nigerianMobile(callback);
  const callbackWrong = submitted && !callbackPhone;

  const [
    issue,
    setIssue,
  ] = useState("");
  const [
    title,
    setTitle,
  ] = useState("");
  const jobId = pickedJob?.id ?? "none";
  const [
    priority,
    setPriority,
  ] = useState<SupportTicketPriority>("medium");
  const [
    details,
    setDetails,
  ] = useState("");
  const [
    files,
    setFiles,
  ] = useState<File[]>([]);

  return (
    <Card>
      <CardHeader className="space-y-3">
        <Button
          variant="ghost"
          size="sm"
          className="w-fit gap-2"
          onClick={onBack}
        >
          <ArrowLeft className="h-4 w-4" />
          {" "}
          Back to categories
        </Button>
        <CardTitle className="flex items-center gap-2 text-base">
          <category.icon className="h-4 w-4 text-primary" />
          {" "}
          {server?.label ?? category.label}
        </CardTitle>
        <CardDescription>{server?.description ?? category.description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {chips.length > 0 && (
          <IssueChips
            chips={chips}
            value={issue}
            onChange={setIssue}
          />
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2 md:col-span-2">
            <Label>Title / Subject</Label>
            <Input
              value={title}
              maxLength={TITLE_MAX}
              onChange={e => setTitle(e.target.value)}
              placeholder={TITLE_PLACEHOLDER}
            />
          </div>
          <div className="space-y-2">
            <Label>Related installation job (optional)</Label>
            <Input
              value={jobSearchInput}
              onChange={(e) => {
                setJobSearchInput(e.target.value);
                applyJobSearch(e.target.value);
              }}
              placeholder="Search by job number, vehicle or company"
            />
            <Select
              value={jobId}
              onValueChange={v => setPickedJob(jobs.find(j => j.id === v))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a job" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not related to a job</SelectItem>
                {jobsQuery.isLoading && (
                  <SelectItem
                    value="loading"
                    disabled
                  >
                    Loading jobs…
                  </SelectItem>
                )}
                {jobsQuery.isError && (
                  <SelectItem
                    value="error"
                    disabled
                  >
                    Unable to load your jobs
                  </SelectItem>
                )}
                {jobs.map(j => (
                  <SelectItem
                    key={j.id}
                    value={j.id}
                  >
                    {j.label}
                  </SelectItem>
                ))}
                {!jobsQuery.isLoading && !jobsQuery.isError && !jobs.length && (
                  <SelectItem
                    value="empty"
                    disabled
                  >
                    No matching jobs
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Urgency</Label>
            <Select
              value={priority}
              onValueChange={v => setPriority(v as SupportTicketPriority)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITIES.map(p => (
                  <SelectItem
                    key={p}
                    value={p}
                  >
                    {URGENCY_LABELS[p]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Details from the field</Label>
          <Textarea
            rows={5}
            maxLength={4000}
            value={details}
            onChange={e => setDetails(e.target.value)}
            placeholder={DETAILS_PLACEHOLDER}
          />
        </div>

        <AttachmentsField
          files={files}
          onChange={setFiles}
        />

        <div className="space-y-2">
          <Label htmlFor={callbackId}>Your callback number</Label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id={callbackId}
              type="tel"
              autoComplete="tel"
              value={callback}
              onChange={e => setTypedCallback(e.target.value)}
              aria-invalid={callbackWrong}
              aria-describedby={`${callbackId}-help`}
              className={cn(
                "pl-9",
                callbackWrong && "border-destructive",
              )}
            />
          </div>
          <p
            id={`${callbackId}-help`}
            aria-live="polite"
            className={cn(
              "text-xs",
              callbackWrong ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {callbackWrong
              ? "Enter a valid Nigerian mobile number."
              : "Only for this ticket. Your profile keeps its own number."}
          </p>
        </div>

        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            onClick={onBack}
          >
            Cancel
          </Button>
          <Button
            onClick={() => {
              setSubmitted(true);
              if (!callbackPhone)
                return;
              submit(
                {
                  category: category.key,
                  issue,
                  coded,
                  title,
                  relatedJobId: pickedJob?.id,
                  priority,
                  details,
                  callbackPhone,
                  files,
                },
                onSubmitted,
              );
            }}
            loading={pending}
            disabled={!title.trim() || !details.trim()}
          >
            Submit to installation desk
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** My Tickets → Log Ticket: the design's dialog form, mounted fresh each time it opens. */
function LogTicketForm({ onClose }: { onClose: () => void }) {
  const [
    categoryKey,
    setCategoryKey,
  ] = useState<"" | InstallerIssueType>("");
  const [
    otherCategory,
    setOtherCategory,
  ] = useState("");
  const [
    title,
    setTitle,
  ] = useState("");
  const [
    issue,
    setIssue,
  ] = useState("");
  const [
    priority,
    setPriority,
  ] = useState<SupportTicketPriority>("medium");
  const [
    message,
    setMessage,
  ] = useState("");
  const [
    files,
    setFiles,
  ] = useState<File[]>([]);
  const apiCategory = categoryKey || undefined;
  const {
    chips, coded,
  } = useCategoryChips(apiCategory);
  const {
    submit, pending,
  } = useSubmitTicket();
  const isOther = categoryKey === "other";

  return (
    <>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label>Title</Label>
          <Input
            value={title}
            maxLength={TITLE_MAX}
            onChange={e => setTitle(e.target.value)}
            placeholder={TITLE_PLACEHOLDER}
          />
        </div>
        <div className="space-y-2">
          <Label>Category</Label>
          <Select
            value={categoryKey}
            onValueChange={(v) => {
              setCategoryKey(v as typeof categoryKey);
              setIssue("");
              setOtherCategory("");
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select a category" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map(c => (
                <SelectItem
                  key={c.key}
                  value={c.key}
                >
                  {c.label}
                </SelectItem>
              ))}
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {isOther && (
          <div className="space-y-2">
            <Label>Specify category</Label>
            <Input
              value={otherCategory}
              maxLength={OTHER_CATEGORY_MAX}
              onChange={e => setOtherCategory(e.target.value)}
              placeholder="Enter the category"
            />
          </div>
        )}
        {/* The design has no chips here; they show only when the API requires an issue code. */}
        {coded && (
          <IssueChips
            chips={chips}
            value={issue}
            onChange={setIssue}
          />
        )}
        <div className="space-y-2">
          <Label>Priority</Label>
          <Select
            value={priority}
            onValueChange={v => setPriority(v as SupportTicketPriority)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRIORITIES.map(p => (
                <SelectItem
                  key={p}
                  value={p}
                >
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Message</Label>
          <Textarea
            rows={5}
            maxLength={4000}
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder={DETAILS_PLACEHOLDER}
          />
        </div>
        <AttachmentsField
          files={files}
          onChange={setFiles}
          showList={false}
        />
      </div>
      <DialogFooter>
        <Button
          variant="outline"
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          loading={pending}
          disabled={!apiCategory || (isOther && !otherCategory.trim()) || !title.trim() || !message.trim()}
          onClick={() => apiCategory && submit(
            {
              category: apiCategory,
              issue,
              coded,
              title,
              priority,
              details: message,
              otherCategory: isOther ? otherCategory : undefined,
              files,
            },
            onClose,
          )}
        >
          Submit Ticket
        </Button>
      </DialogFooter>
    </>
  );
}

type TicketFilters = {
  pri: SupportTicketPriority[];
  cat: string[];
  from: string;
  to: string;
};

const NO_FILTERS: TicketFilters = {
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

const DAY_MONTH_YEAR: Intl.DateTimeFormatOptions = {
  day: "2-digit",
  month: "short",
  year: "numeric",
};
const DATE_TIME: Intl.DateTimeFormatOptions = {
  dateStyle: "medium",
  timeStyle: "short",
};

/** GET /auth/installer/support/tickets, with every filter applied on the server. */
function MyTickets() {
  const options = useInstallerOptions().data?.data;
  const zone = useInstallerDisplayPreferences().data?.data.timezone;
  const [
    searchInput,
    setSearchInput,
  ] = useState("");
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState<"all" | InstallerSupportTicketStatus>("all");
  const [
    applied,
    setApplied,
  ] = useState<TicketFilters>(NO_FILTERS);
  const applySearch = useMemo(
    () => debounce(
      (v: string) => setSearch(v.trim()),
      400,
    ),
    [],
  );
  useEffect(
    () => () => applySearch.cancel(),
    [applySearch],
  );

  const {
    page: currentPage, pageSize, pagination,
  } = useServerPagination([
    status,
    search,
    applied,
  ]);
  const ticketsQuery = useInstallerSupportTickets({
    params: {
      ...(status !== "all" && { status }),
      ...(search && { search }),
      ...(applied.pri.length && { priority: applied.pri.join(",") }),
      ...(applied.cat.length && { category: applied.cat.join(",") }),
      ...(applied.from && { createdFrom: applied.from }),
      ...(applied.to && { createdTo: applied.to }),
      page: currentPage,
      limit: pageSize,
    },
  });
  const page = ticketsQuery.data?.data;
  const tickets = page?.items ?? [];
  const counts = page?.counts;
  const [
    openId,
    setOpenId,
  ] = useState<string>();
  const activeFilters = applied.pri.length + applied.cat.length + (applied.from ? 1 : 0) + (applied.to ? 1 : 0);
  const filtering = !!(search || status !== "all" || activeFilters);

  const columns = useMemo<ColumnDef<InstallerSupportTicket>[]>(
    () => [
      {
        header: "Title",
        // The design adds a row icon tile to every table's first cell.
        cell: ({ row }) => (
          <span className="flex items-center gap-3 font-medium">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
            >
              <FileText className="h-5 w-5" />
            </span>
            {row.original.title}
          </span>
        ),
      },
      {
        header: "Message",
        cell: ({ row }) => (
          <span className="block max-w-[260px] truncate text-muted-foreground">
            {row.original.message}
          </span>
        ),
      },
      {
        header: "Category",
        cell: ({ row }) => <span className="capitalize">{row.original.categoryLabel}</span>,
      },
      {
        header: "Status",
        cell: ({ row }) => (
          <ToneBadge
            variant="outline"
            className="capitalize"
          >
            {row.original.statusLabel}
          </ToneBadge>
        ),
      },
      {
        header: "Priority",
        cell: ({ row }) => <span className="capitalize">{row.original.priority}</span>,
      },
      {
        header: "Date Submitted",
        cell: ({ row }) => formatDateInTimezone(
          row.original.createdAt,
          zone,
          DAY_MONTH_YEAR,
        ),
      },
      {
        id: "actions",
        header: "Actions",
        meta: { className: "text-right" },
        cell: ({ row }) => (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setOpenId(row.original.id)}
          >
            <Eye className="mr-2 h-4 w-4" />
            View Details
          </Button>
        ),
      },
    ],
    [zone],
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7">
        <StatCard
          title="Total Tickets"
          value={counts?.total ?? 0}
          icon={ClipboardList}
          loading={ticketsQuery.isLoading}
        />
        <StatCard
          title="Open"
          value={counts?.open ?? 0}
          icon={CircleDot}
          loading={ticketsQuery.isLoading}
        />
        <StatCard
          title="In Progress"
          value={counts?.inProgress ?? 0}
          icon={Loader}
          variant="warning"
          loading={ticketsQuery.isLoading}
        />
        <StatCard
          title="Awaiting Response"
          value={counts?.waitingOnTenant ?? 0}
          icon={Clock}
          variant="warning"
          loading={ticketsQuery.isLoading}
        />
        <StatCard
          title="Escalated"
          value={counts?.escalated ?? 0}
          icon={AlertTriangle}
          variant="danger"
          loading={ticketsQuery.isLoading}
        />
        <StatCard
          title="Resolved"
          value={counts?.resolved ?? 0}
          icon={CircleCheck}
          variant="success"
          loading={ticketsQuery.isLoading}
        />
        <StatCard
          title="Closed"
          value={Math.max(
            0,
            (counts?.closed ?? 0) - (counts?.resolved ?? 0),
          )}
          icon={Archive}
          loading={ticketsQuery.isLoading}
        />
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <CardTitle>My Support Tickets</CardTitle>
          {/* The design's CardTitle adds this description to every card without one. */}
          <CardDescription className="mt-1.5">Reported issues, support requests, and resolution progress.</CardDescription>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  applySearch(e.target.value);
                }}
                placeholder="Search tickets..."
                className="pl-9"
              />
            </div>
            <Select
              value={status}
              onValueChange={v => setStatus(v as typeof status)}
            >
              <SelectTrigger className="sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {(options?.ticketStatuses ?? []).map(s => (
                  <SelectItem
                    key={s.key}
                    value={s.key}
                    className="capitalize"
                  >
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <TicketFilter
              value={applied}
              active={activeFilters}
              onApply={setApplied}
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border">
            <DataTable
              columns={columns}
              data={tickets}
              isLoading={ticketsQuery.isLoading}
              isError={ticketsQuery.isError}
              errorMessage={ticketsQuery.error?.message || "Unable to load your tickets."}
              onRetry={() => ticketsQuery.refetch()}
              hasActiveFilters={filtering}
              pagination={pagination(page?.total ?? 0)}
              emptyState={<p className="py-6">No tickets match your filters.</p>}
              filteredEmptyState={<p className="py-6">No tickets match your filters.</p>}
            />
          </div>
        </CardContent>
      </Card>

      <TicketDialog
        id={openId}
        zone={zone}
        onClose={() => setOpenId(undefined)}
      />
    </div>
  );
}

/** The design's "Only show tickets by..." popover: Date Submitted, Priority and Category. */
function TicketFilter({
  value, active, onApply,
}: {
  value: TicketFilters;
  active: number;
  onApply: (v: TicketFilters) => void;
}) {
  const options = useInstallerOptions().data?.data;
  const [
    open,
    setOpen,
  ] = useState(false);
  const [
    draft,
    setDraft,
  ] = useState(value);

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o)
          setDraft(value);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="gap-2"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filter
          {active > 0 && (
            <ToneBadge
              tone={false}
              className="ml-1 h-5 px-1.5"
            >
              {active}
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
                htmlFor="installer-tickets-from"
                className="text-xs"
              >
                From
              </Label>
              <Input
                id="installer-tickets-from"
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
                htmlFor="installer-tickets-to"
                className="text-xs"
              >
                To
              </Label>
              <Input
                id="installer-tickets-to"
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
          {PRIORITIES.map(p => (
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
          {(options?.supportCategories ?? []).map(c => (
            <label
              key={c.key}
              className="flex items-center gap-2 text-sm capitalize"
            >
              <Checkbox
                checked={draft.cat.includes(c.key)}
                onCheckedChange={() => setDraft({
                  ...draft,
                  cat: toggle(
                    draft.cat,
                    c.key,
                  ),
                })}
              />
              {c.label}
            </label>
          ))}
        </div>
        <div className="flex justify-between border-t pt-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onApply(NO_FILTERS);
              setOpen(false);
            }}
          >
            Show All
          </Button>
          <Button
            size="sm"
            onClick={() => {
              onApply(draft);
              setOpen(false);
            }}
          >
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function Item({
  label, value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm capitalize">{value}</p>
    </div>
  );
}

const HISTORY_LABEL: Record<TicketHistoryEvent["type"], string> = {
  raised: "Ticket raised",
  reporter_replied: "You replied",
  support_replied: "Support replied",
  escalated: "Escalated",
  resolved: "Resolved",
  closed: "Closed",
};

function fileMeta(file: TicketFile) {
  return `${(file.fileName.split(".").pop() || "file").toUpperCase()} · ${Math.max(
    1,
    Math.ceil(file.size / 1024),
  )} KB`;
}

/** GET /auth/installer/support/tickets/:id: Ticket Details, and the Conversation with its reply box. */
function TicketDialog({
  id, zone, onClose,
}: {
  id: string | undefined;
  zone: string | undefined;
  onClose: () => void;
}) {
  const ticketQuery = useInstallerSupportTicket(id);
  const ticket = ticketQuery.data?.data;
  const reply = useReplyInstallerSupportTicket();
  const uploadFiles = useUploadInstallerSupportTicketFiles();
  const [
    downloading,
    setDownloading,
  ] = useState<string>();
  const [
    draft,
    setDraft,
  ] = useState("");
  const [
    replyFiles,
    setReplyFiles,
  ] = useState<File[]>([]);
  const [
    fileInputKey,
    setFileInputKey,
  ] = useState(0);
  const answered = !!ticket && ANSWERED_STATUSES.has(ticket.status);

  function close() {
    setDraft("");
    setReplyFiles([]);
    onClose();
  }

  function send() {
    if (!id || !draft.trim())
      return;
    reply.mutate(
      {
        id,
        message: draft.trim(),
      },
      {
        onSuccess: (res) => {
          const files = replyFiles;
          setDraft("");
          setReplyFiles([]);
          setFileInputKey(k => k + 1);
          const mine = res.data.messages.filter(m => m.author === "reporter").at(-1);
          if (!files.length || !mine) {
            toast.success("Reply sent.");
            return;
          }
          uploadFiles.mutate(
            {
              id,
              files,
              messageId: mine.id,
            },
            {
              onSuccess: () => toast.success("Reply sent with its attachments."),
              onError: error => toast.error(`Reply sent, but the attachments did not upload: ${error.message}`),
            },
          );
        },
        onError: error => toast.error(error.message),
      },
    );
  }

  async function download(attachmentId: string) {
    if (!id)
      return;
    setDownloading(attachmentId);
    try {
      // The link is short-lived, so it is fetched on click rather than with the ticket.
      const res = await getInstallerSupportTicketAttachmentLink({
        id,
        attachmentId,
      });
      window.open(
        res.data.url,
        "_blank",
        "noopener",
      );
    }
    catch {
      toast.error("Unable to download that attachment.");
    }
    finally {
      setDownloading(undefined);
    }
  }

  return (
    <Dialog
      open={!!id}
      onOpenChange={o => !o && close()}
    >
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{ticket ? `Ticket ${ticket.displayId.toUpperCase()}` : "Ticket"}</DialogTitle>
        </DialogHeader>
        <QueryState
          query={ticketQuery}
          errorMessage="Unable to load this ticket."
          skeleton={(
            <div className="space-y-3">
              <Skeleton className="h-10 w-56 rounded-xl" />
              <Skeleton className="h-40 w-full rounded-xl" />
            </div>
          )}
        >
          {ticket && (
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
                    value={ticket.categoryLabel}
                  />
                  <Item
                    label="Priority"
                    value={ticket.priority}
                  />
                  <Item
                    label="Status"
                    value={ticket.statusLabel}
                  />
                  <div className="sm:col-span-2">
                    <Item
                      label="Message"
                      value={ticket.description}
                    />
                  </div>
                  {ticket.relatedJob && (
                    <div className="sm:col-span-2">
                      <Item
                        label="Related Job"
                        value={(
                          <Link
                            to={`/jobs/${ticket.relatedJob.id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {ticket.relatedJob.jobNumber}
                          </Link>
                        )}
                      />
                    </div>
                  )}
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
                              key={a.id}
                              className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium">{a.fileName}</p>
                                <p className="text-xs text-muted-foreground">{fileMeta(a)}</p>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                loading={downloading === a.id}
                                onClick={() => download(a.id)}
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
                  <div className="mt-2 space-y-1.5">
                    {ticket.history.map(h => (
                      <p
                        key={`${h.type}-${h.at}`}
                        className="flex justify-between gap-3 text-sm"
                      >
                        <span>{HISTORY_LABEL[h.type]}</span>
                        <span className="text-muted-foreground">
                          {formatDateInTimezone(
                            h.at,
                            zone,
                            DATE_TIME,
                          )}
                        </span>
                      </p>
                    ))}
                  </div>
                  <p className="mt-3 border-t pt-2 text-xs text-muted-foreground">
                    {`Last updated ${formatDateInTimezone(
                      ticket.updatedAt,
                      zone,
                      DATE_TIME,
                    )}`}
                  </p>
                </div>
              </TabsContent>
              <TabsContent value="conversation">
                <div className="space-y-3">
                  <div className="max-h-72 space-y-3 overflow-y-auto rounded-xl bg-muted/30 p-3">
                    <div className="ml-8 rounded-xl bg-primary/10 p-3 text-sm">
                      <p className="whitespace-pre-wrap">{ticket.description}</p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {`You · ${formatDateInTimezone(
                          ticket.createdAt,
                          zone,
                          DATE_TIME,
                        )}`}
                      </p>
                    </div>
                    {ticket.messages.map(m => (
                      <div
                        key={m.id}
                        className={m.author === "reporter"
                          ? "ml-8 rounded-xl bg-primary/10 p-3 text-sm"
                          : "mr-8 rounded-xl bg-background p-3 text-sm"}
                      >
                        <p className="whitespace-pre-wrap">{m.body}</p>
                        {m.attachments.map(a => (
                          <Button
                            key={a.id}
                            size="sm"
                            variant="link"
                            className="h-auto gap-1.5 px-0"
                            loading={downloading === a.id}
                            onClick={() => download(a.id)}
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            {`${a.fileName} (${fileMeta(a)})`}
                          </Button>
                        ))}
                        <p className="mt-2 text-xs text-muted-foreground">
                          {`${m.author === "reporter" ? "You" : m.senderName} · ${formatDateInTimezone(
                            m.createdAt,
                            zone,
                            DATE_TIME,
                          )}`}
                        </p>
                      </div>
                    ))}
                  </div>
                  {answered
                    ? (
                        <p className="rounded-xl border p-3 text-sm text-muted-foreground">
                          {`This ticket is ${ticket.statusLabel.toLowerCase()}. Log a new ticket if you still need help.`}
                        </p>
                      )
                    : (
                        <>
                          <Textarea
                            placeholder="Reply to FleetPro support"
                            rows={3}
                            maxLength={5000}
                            value={draft}
                            onChange={e => setDraft(e.target.value)}
                          />
                          <AttachmentsField
                            key={fileInputKey}
                            label="Attach files (optional)"
                            files={replyFiles}
                            onChange={setReplyFiles}
                          />
                          <Button
                            onClick={send}
                            loading={reply.isPending || uploadFiles.isPending}
                            disabled={!draft.trim()}
                          >
                            <Send className="mr-2 h-4 w-4" />
                            Send Reply
                          </Button>
                        </>
                      )}
                </div>
              </TabsContent>
            </Tabs>
          )}
        </QueryState>
      </DialogContent>
    </Dialog>
  );
}
