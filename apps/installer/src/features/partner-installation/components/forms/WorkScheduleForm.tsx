import type { Installer } from "@/shared/utils/partnerDemoSeed";
import { zodResolver } from "@hookform/resolvers/zod";
import { useUpdatePartnerInstallerSchedule } from "@truckmoov/api/auth/device-partner";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { Button } from "@/components/shadcn/button";
import {
  Form, FormField, FormItem, FormMessage,
} from "@/components/shadcn/form";
import { Label } from "@/components/shadcn/label";
import { MultiSelect } from "@/shared/components/ui/MultiSelect";
import {
  dayValue, slotValue, TIME_SLOTS, WORKING_DAYS,
} from "@/shared/utils/workSchedule";

const scheduleSchema = z.object({
  workingDays: z.array(z.string()).min(
    1,
    "Select at least one working day.",
  ),
  timeSlots: z.array(z.string()).min(
    1,
    "Select at least one time slot.",
  ),
});

type ScheduleValues = z.infer<typeof scheduleSchema>;

export const WORK_SCHEDULE_FORM_ID = "partner-installer-work-schedule-form";

const FIELDS = [
  {
    name: "workingDays", label: "Working Days", options: WORKING_DAYS, placeholder: "Select working days",
  },
  {
    name: "timeSlots", label: "Time Slots", options: TIME_SLOTS, placeholder: "Select time slots",
  },
] as const;

/** The device partner sets the days and time slots an installer works. */
export function WorkScheduleForm({
  installer, onDone,
}: {
  installer: Pick<Installer, "id" | "workingDays" | "timeSlots">;
  onDone: () => void;
}) {
  const update = useUpdatePartnerInstallerSchedule();
  const form = useForm<ScheduleValues>({
    resolver: zodResolver(scheduleSchema),
    defaultValues: {
      workingDays: WORKING_DAYS.filter(d => installer.workingDays.includes(d)),
      timeSlots: TIME_SLOTS.filter(t => installer.timeSlots.includes(t)),
    },
  });

  function onSubmit(values: ScheduleValues) {
    update.mutate(
      {
        id: installer.id,
        data: {
          workingDays: values.workingDays.map(dayValue),
          timeSlots: values.timeSlots.map(slotValue),
        },
      },
      {
        onSuccess: () => {
          toast.success("Work schedule updated.");
          onDone();
        },
        onError: error => toast.error(error.message),
      },
    );
  }

  return (
    <Form {...form}>
      <form
        id={WORK_SCHEDULE_FORM_ID}
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map(({
            name, label, options, placeholder,
          }) => (
            <FormField
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <FormItem
                  className="space-y-1.5"
                  role="group"
                  aria-label={label}
                >
                  <Label required>{label}</Label>
                  <MultiSelect
                    className="h-auto min-h-10 py-1.5"
                    options={options}
                    value={field.value}
                    onChange={picked => field.onChange(options.filter(o => picked.includes(o)))}
                    placeholder={placeholder}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={update.isPending}
            onClick={onDone}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            loading={update.isPending}
          >
            Save Schedule
          </Button>
        </div>
      </form>
    </Form>
  );
}
