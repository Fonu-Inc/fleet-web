import type {
  PlatformCostKind,
  PlatformCostReconciliation,
} from "@truckmoov/api/auth/platform-usage";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  PLATFORM_COST_KINDS,
  useRunPlatformCostReconciliation,
} from "@truckmoov/api/auth/platform-usage";
import { useState } from "react";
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
import { ReconciliationSummary } from "@/features/platform-costs/components/ui/ReconciliationSummary";
import { Suggestions } from "@/features/platform-costs/components/ui/Suggestions";
import {
  KIND_LABEL,
  KNOWN_PROVIDERS,
  KNOWN_UNITS,
  lagosMonth,
} from "@/features/platform-costs/utils/platformCostsFormat";

const schema = z.object({
  provider: z.string().trim().min(
    1,
    "Enter the provider.",
  ),
  costKind: z.enum(PLATFORM_COST_KINDS),
  unitName: z.string().trim().min(
    1,
    "Enter the unit name.",
  ),
  month: z.string().regex(
    /^\d{4}-\d{2}$/,
    "Pick the month.",
  ),
});

type Values = z.infer<typeof schema>;

export const RUN_RECONCILIATION_FORM_ID = "platform-reconciliation-form";

function empty(): Values {
  return {
    provider: "",
    costKind: "sms",
    unitName: "",
    month: lagosMonth(),
  };
}

export function RunReconciliationDialog({
  open, onOpenChange,
}: {
  open: boolean; onOpenChange: (open: boolean) => void;
}) {
  const run = useRunPlatformCostReconciliation();
  const [
    result,
    setResult,
  ] = useState<PlatformCostReconciliation | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: empty(),
  });

  const close = (next: boolean) => {
    if (!next) {
      setResult(null);
      form.reset(empty());
    }
    onOpenChange(next);
  };

  const onSubmit = (v: Values) => run.mutate(
    {
      provider: v.provider,
      costKind: v.costKind,
      unitName: v.unitName,
      month: v.month,
    },
    {
      onSuccess: (r) => {
        toast.success("Reconciliation recorded");
        setResult(r);
      },
      onError: error => toast.error(error.message),
    },
  );

  return (
    <Dialog
      open={open}
      onOpenChange={close}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Run reconciliation</DialogTitle>
          <DialogDescription>Divides the month's invoice by the units logged to set the effective unit cost. Running it again replaces the current one.</DialogDescription>
        </DialogHeader>
        {result
          ? <ReconciliationSummary reconciliation={result} />
          : (
              <Form {...form}>
                <form
                  id={RUN_RECONCILIATION_FORM_ID}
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
                            list="pc-recon-providers"
                            placeholder="dotgo"
                            {...field}
                          />
                        </FormControl>
                        <Suggestions
                          id="pc-recon-providers"
                          values={KNOWN_PROVIDERS}
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="costKind"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required>Cost kind</FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={v => field.onChange(v as PlatformCostKind)}
                        >
                          <FormControl>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {PLATFORM_COST_KINDS.map(k => (
                              <SelectItem
                                key={k}
                                value={k}
                              >
                                {KIND_LABEL[k]}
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
                    name="unitName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required>Unit name</FormLabel>
                        <FormControl>
                          <Input
                            list="pc-recon-units"
                            placeholder="sms_segment"
                            {...field}
                          />
                        </FormControl>
                        <Suggestions
                          id="pc-recon-units"
                          values={KNOWN_UNITS}
                        />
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
                </form>
              </Form>
            )}
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => close(false)}
          >
            {result ? "Close" : "Cancel"}
          </Button>
          {!result && (
            <Button
              type="submit"
              form={RUN_RECONCILIATION_FORM_ID}
              disabled={run.isPending}
            >
              {run.isPending ? "Running…" : "Run reconciliation"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
