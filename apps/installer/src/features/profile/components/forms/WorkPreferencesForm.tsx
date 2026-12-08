import type { InstallerWorkPreferences } from "@truckmoov/api/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { useUpdateInstallerWorkPreferences } from "@truckmoov/api/auth";
import { Save } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { Button } from "@/components/shadcn/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/shadcn/form";
import { Label } from "@/components/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import {
  daysOfPeriod,
  hoursOfSlots,
  periodOfDays,
  slotsOfHours,
  TIME_SLOTS,
  WORKING_DAYS,
} from "@/features/profile/utils/workSchedule";
import { MultiSelect } from "@/shared/components/ui/MultiSelect";

const workSchema = z.object({
  availability: z.enum([
    "available",
    "unavailable",
  ]),
  workingDays: z
    .array(z.string())
    .min(
      1,
      "Select at least one working day.",
    )
    .refine(
      days => !!periodOfDays(days),
      "Choose Monday to Friday, Saturday and Sunday, or every day.",
    ),
  timeSlots: z
    .array(z.string())
    .min(
      1,
      "Select at least one time slot.",
    )
    .refine(
      slots => !!hoursOfSlots(slots),
      "Choose time slots that follow on from each other.",
    ),
});

type WorkValues = z.infer<typeof workSchema>;

export const WORK_PREFERENCES_FORM_ID = "installer-work-preferences-form";

/** The design's availability options. "Busy, on a job" has no API value yet, so it shows disabled. */
const AVAILABILITY = [
  [
    "available",
    "Available for jobs",
  ],
  [
    "busy",
    "Busy, on a job",
  ],
  [
    "unavailable",
    "Off duty",
  ],
] as const;

/** Current availability, working days and time slots, saved as the API's period and hours. */
export function WorkPreferencesForm({ preferences }: { preferences: InstallerWorkPreferences }) {
  const update = useUpdateInstallerWorkPreferences();

  const form = useForm<WorkValues>({
    resolver: zodResolver(workSchema),
    defaultValues: {
      availability: preferences.availability,
      workingDays: daysOfPeriod(preferences.preferredPeriods),
      timeSlots: slotsOfHours(preferences.workingHours),
    },
  });

  function onSubmit(values: WorkValues) {
    const preferredPeriods = periodOfDays(values.workingDays);
    const workingHours = hoursOfSlots(values.timeSlots);
    if (!preferredPeriods || !workingHours)
      return;
    update.mutate(
      {
        data: {
          availability: values.availability,
          preferredPeriods,
          workingHours,
        },
      },
      {
        onSuccess: () => {
          form.reset(values);
          toast.success("Preferences saved.");
        },
        onError: error => toast.error(error.message),
      },
    );
  }

  return (
    <Form {...form}>
      <form
        id={WORK_PREFERENCES_FORM_ID}
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="availability"
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormLabel>Current availability</FormLabel>
                <Select
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {AVAILABILITY.map(([
                      value,
                      label,
                    ]) => (
                      <SelectItem
                        key={value}
                        value={value}
                        disabled={value === "busy"}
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
            name="workingDays"
            render={({ field }) => (
              <FormItem
                className="space-y-1.5"
                role="group"
                aria-label="Working days"
              >
                <Label required>Working days</Label>
                <MultiSelect
                  options={WORKING_DAYS}
                  value={field.value}
                  onChange={days => field.onChange(WORKING_DAYS.filter(d => days.includes(d)))}
                  placeholder="Select working days"
                />
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="timeSlots"
            render={({ field }) => (
              <FormItem
                className="space-y-1.5"
                role="group"
                aria-label="Available time slots"
              >
                <Label required>Available time slots</Label>
                <MultiSelect
                  options={TIME_SLOTS}
                  value={field.value}
                  onChange={slots => field.onChange(TIME_SLOTS.filter(t => slots.includes(t)))}
                  placeholder="Select time slots"
                />
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <Button
          type="submit"
          form={WORK_PREFERENCES_FORM_ID}
          loading={update.isPending}
          className="gap-2"
        >
          <Save className="h-4 w-4" />
          {" "}
          Save preferences
        </Button>
      </form>
    </Form>
  );
}
