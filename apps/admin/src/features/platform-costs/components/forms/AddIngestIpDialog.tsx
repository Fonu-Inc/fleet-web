import { zodResolver } from "@hookform/resolvers/zod";
import { useCreatePlatformIngestIp } from "@truckmoov/api/auth/platform-usage";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/shadcn/form";
import { Input } from "@/components/shadcn/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Suggestions } from "@/features/platform-costs/components/ui/Suggestions";
import {
  KNOWN_PROVIDERS,
  lagosMonth,
  lagosToday,
} from "@/features/platform-costs/utils/platformCostsFormat";

const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const IPV6 = /^[0-9a-f:]+$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const schema = z.object({
  provider: z.string().trim().min(
    1,
    "Enter the provider.",
  ),
  ip: z.string().trim().refine(
    v => IPV4.test(v) || (v.includes(":") && IPV6.test(v)),
    "Enter a valid IP address.",
  ),
  role: z.enum([
    "enrolment",
    "pool",
  ]),
  pool: z.string().trim(),
  month: z.string().regex(
    /^\d{4}-\d{2}$/,
    "Pick the month.",
  ),
  startDate: z.string().regex(
    DAY,
    "Pick the start date.",
  ),
  endDate: z.string(),
}).superRefine((v, ctx) => {
  if (v.role === "pool" && !v.pool) {
    ctx.addIssue({
      code: "custom", path: ["pool"], message: "Name the pool.",
    });
  }
  if (v.endDate && v.endDate < v.startDate) {
    ctx.addIssue({
      code: "custom", path: ["endDate"], message: "End date is before the start date.",
    });
  }
});

type Values = z.infer<typeof schema>;

export const ADD_INGEST_IP_FORM_ID = "platform-ingest-ip-form";

function empty(): Values {
  return {
    provider: "contabo",
    ip: "",
    role: "pool",
    pool: "",
    month: lagosMonth(),
    startDate: lagosToday(),
    endDate: "",
  };
}

export function AddIngestIpDialog({
  open, onOpenChange,
}: {
  open: boolean; onOpenChange: (open: boolean) => void;
}) {
  const create = useCreatePlatformIngestIp();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: empty(),
  });
  const role = form.watch("role");

  const onSubmit = (v: Values) => create.mutate(
    {
      provider: v.provider,
      ip: v.ip,
      role: v.role,
      pool: v.role === "pool" ? v.pool : undefined,
      month: v.month,
      startDate: v.startDate,
      endDate: v.endDate || undefined,
    },
    {
      onSuccess: () => {
        toast.success("Ingest IP added");
        form.reset(empty());
        onOpenChange(false);
      },
      onError: error => toast.error(error.message),
    },
  );

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add ingest IP</DialogTitle>
          <DialogDescription>Logs one IP for the month (1 ip_month, paid from the M2M licence).</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id={ADD_INGEST_IP_FORM_ID}
            onSubmit={form.handleSubmit(onSubmit)}
            className="grid gap-4 sm:grid-cols-2"
          >
            <FormField
              control={form.control}
              name="provider"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Provider</FormLabel>
                  <FormControl>
                    <Input
                      list="pc-ip-providers"
                      {...field}
                    />
                  </FormControl>
                  <Suggestions
                    id="pc-ip-providers"
                    values={KNOWN_PROVIDERS}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="ip"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>IP address</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="203.0.113.10"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Role</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="enrolment">Enrolment</SelectItem>
                      <SelectItem value="pool">Pool</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="pool"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required={role === "pool"}>Pool name</FormLabel>
                  <FormControl>
                    <Input
                      disabled={role !== "pool"}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="month"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Month</FormLabel>
                  <FormControl>
                    <Input
                      type="month"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="startDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Start date</FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="endDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>End date</FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      {...field}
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
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={ADD_INGEST_IP_FORM_ID}
            disabled={create.isPending}
          >
            {create.isPending ? "Saving…" : "Add IP"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
