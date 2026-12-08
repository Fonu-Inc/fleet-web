import type { InstallerIssueType } from "@truckmoov/api/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  INSTALLER_ISSUE_TYPES,
  useInstallerOptions,
  useReportInstallerJobIssue,
} from "@truckmoov/api/auth";
import { Upload } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
} from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Textarea } from "@/components/shadcn/textarea";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const reportIssueSchema = z.object({
  issueType: z.enum(
    INSTALLER_ISSUE_TYPES,
    { message: "Select an issue type." },
  ),
  affectedArea: z.string().trim(),
  description: z.string().trim().min(
    10,
    "Describe the issue in a little more detail.",
  ),
  photo: z
    .instanceof(File)
    .optional()
    .refine(
      f => !f || PHOTO_TYPES.includes(f.type),
      "Use a JPG, PNG or WebP photo.",
    )
    .refine(
      f => !f || f.size <= MAX_PHOTO_BYTES,
      "The photo must be 10 MB or smaller.",
    ),
});

type ReportIssueValues = z.infer<typeof reportIssueSchema>;

export const REPORT_ISSUE_FORM_ID = "installer-report-issue-form";

type ReportIssueFormProps = {
  jobId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * The design's "Report an Installation Issue" dialog. Raises a support ticket and moves the job to
 * issue_reported (POST /auth/installer/jobs/:id/issues).
 *
 * ponytail: the API takes one issue type from its own list (no "Other" / "Specify Issue Type"),
 * no affected area and one photo. The affected area is sent inside the description, and Evidence
 * holds a single JPG, PNG or WebP photo until the endpoint takes more.
 */
export function ReportIssueForm({
  jobId, open, onOpenChange,
}: ReportIssueFormProps) {
  const report = useReportInstallerJobIssue();
  const fileRef = useRef<HTMLInputElement>(null);
  // Categories come from GET /auth/installer/options; the documented enum is the fallback.
  const categories = useInstallerOptions().data?.data.supportCategories
    ?? INSTALLER_ISSUE_TYPES.map(key => ({
      key, label: key,
    }));

  const form = useForm<ReportIssueValues>({
    resolver: zodResolver(reportIssueSchema),
    defaultValues: {
      issueType: undefined,
      affectedArea: "",
      description: "",
      photo: undefined,
    },
  });
  const photo = form.watch("photo");
  const preview = useMemo(
    () => (photo ? URL.createObjectURL(photo) : null),
    [photo],
  );
  useEffect(
    () => () => {
      if (preview)
        URL.revokeObjectURL(preview);
    },
    [preview],
  );

  function close() {
    form.reset();
    onOpenChange(false);
  }

  function onSubmit(values: ReportIssueValues) {
    report.mutate(
      {
        jobId,
        issueType: values.issueType,
        description: values.affectedArea
          ? `${values.description}\n\nAffected area: ${values.affectedArea}`
          : values.description,
        photo: values.photo,
      },
      {
        onSuccess: () => {
          toast.success("Issue reported successfully.");
          close();
        },
        onError: error => toast.error(error.message),
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={o => (o ? onOpenChange(true) : close())}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report an Installation Issue</DialogTitle>
          <DialogDescription>The job moves into an exception state so the system and Platform Admin can act.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            id={REPORT_ISSUE_FORM_ID}
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="issueType"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel required>Issue type</FormLabel>
                  <Select
                    name={field.name}
                    value={field.value ?? ""}
                    onValueChange={v => field.onChange(v as InstallerIssueType)}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select an issue type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categories.map(c => (
                        <SelectItem
                          key={c.key}
                          value={c.key}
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

            <FormField
              control={form.control}
              name="affectedArea"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel>Affected Area</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Device, SIM, vehicle, site or schedule"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel required>Describe the issue</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={5}
                      placeholder="Describe what happened on site"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="photo"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel>Evidence</FormLabel>
                  <input
                    ref={fileRef}
                    type="file"
                    accept={PHOTO_TYPES.join(",")}
                    className="hidden"
                    name={field.name}
                    onChange={(e) => {
                      field.onChange(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <div>
                    <Button
                      type="button"
                      variant="outline"
                      className="gap-2"
                      onClick={() => fileRef.current?.click()}
                    >
                      <Upload className="h-4 w-4" />
                      {" "}
                      Upload Evidence
                    </Button>
                  </div>
                  {photo && preview && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      <div className="relative">
                        <img
                          src={preview}
                          alt={photo.name}
                          className="h-16 w-16 rounded-lg object-cover"
                        />
                        <button
                          type="button"
                          aria-label={`Remove ${photo.name}`}
                          onClick={() => field.onChange(undefined)}
                          className="absolute -right-1.5 -top-1.5 rounded-full bg-destructive px-1.5 text-[10px] leading-4 text-destructive-foreground"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={close}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={REPORT_ISSUE_FORM_ID}
            loading={report.isPending}
          >
            Submit Issue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
