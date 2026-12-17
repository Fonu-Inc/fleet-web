import type {
  SystemInstaller, SystemInstallerReportReason,
} from "@truckmoov/api/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { useReportSystemInstaller } from "@truckmoov/api/auth";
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
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/shadcn/form";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Textarea } from "@/components/shadcn/textarea";
import {
  installerName, REPORT_REASON_LABEL,
} from "@/features/installers/installerOptions";
import { EVEN_WITH_FIELD_ERRORS } from "@/lib/zodChecks";

const DETAILS_MAX = 1000;

const reportSchema = z.object({
  reason: z.string().min(
    1,
    "Choose a reason.",
  ),
  details: z.string().trim().max(
    DETAILS_MAX,
    `Keep the details under ${DETAILS_MAX} characters.`,
  ),
}).refine(
  v => v.reason !== "other" || v.details.length > 0,
  {
    path: ["details"], message: "Describe what happened.", ...EVEN_WITH_FIELD_ERRORS,
  },
);

type ReportValues = z.infer<typeof reportSchema>;

export const REPORT_INSTALLER_FORM_ID = "report-installer-form";

function ReportForm({
  installer, onDone,
}: {
  installer: SystemInstaller;
  onDone: () => void;
}) {
  const report = useReportSystemInstaller();
  const form = useForm<ReportValues>({
    resolver: zodResolver(reportSchema),
    defaultValues: {
      reason: "", details: "",
    },
  });
  const reason = form.watch("reason");

  const onSubmit = (values: ReportValues) => {
    report.mutate(
      {
        id: installer.id,
        data: {
          reason: values.reason as SystemInstallerReportReason,
          details: values.details || undefined,
        },
      },
      {
        onSuccess: () => {
          toast.success(`${installerName(installer)} reported to ${installer.partner?.companyName ?? "their device partner"}.`);
          onDone();
        },
        onError: (error: { message: string }) => toast.error(error.message),
      },
    );
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Report to Device Partner</DialogTitle>
        <DialogDescription>
          {`Tell ${installer.partner?.companyName ?? "the device partner"} about a problem with ${installerName(installer)}.`}
        </DialogDescription>
      </DialogHeader>
      <Form {...form}>
        <form
          id={REPORT_INSTALLER_FORM_ID}
          className="space-y-4"
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <FormField
            control={form.control}
            name="reason"
            render={({ field }) => (
              <FormItem>
                <FormLabel required>Reason</FormLabel>
                <Select
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a reason" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {Object.entries(REPORT_REASON_LABEL).map(([
                      value,
                      label,
                    ]) => (
                      <SelectItem
                        key={value}
                        value={value}
                      >
                        {label}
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
            name="details"
            render={({ field }) => (
              <FormItem>
                <FormLabel required={reason === "other"}>Details</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    rows={4}
                    maxLength={DETAILS_MAX}
                    className="resize-none"
                    placeholder="What happened, and on which job"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onDone}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          form={REPORT_INSTALLER_FORM_ID}
          variant="gradient"
          loading={report.isPending}
        >
          Send Report
        </Button>
      </DialogFooter>
    </>
  );
}

export function ReportInstallerDialog({
  installer, onOpenChange,
}: {
  installer: SystemInstaller | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog
      open={!!installer}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-w-lg">
        {installer && (
          <ReportForm
            key={installer.id}
            installer={installer}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
