import type { PlatformCostKind } from "@truckmoov/api/auth/platform-usage";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  PLATFORM_COST_KINDS,
  useCreatePlatformCostInvoice,
} from "@truckmoov/api/auth/platform-usage";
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
  invoiceReference: z.string().trim().min(
    1,
    "Enter the invoice reference.",
  ),
  amountNaira: z.string().trim().refine(
    v => Number(v) > 0,
    "Enter an amount above zero.",
  ),
  billedUnits: z.string().trim().refine(
    v => v === "" || (Number.isInteger(Number(v)) && Number(v) >= 0),
    "Enter a whole number or leave it empty.",
  ),
});

type Values = z.infer<typeof schema>;

export const ADD_INVOICE_FORM_ID = "platform-cost-invoice-form";

function empty(): Values {
  return {
    provider: "",
    costKind: "sms",
    unitName: "",
    month: lagosMonth(),
    invoiceReference: "",
    amountNaira: "",
    billedUnits: "",
  };
}

export function AddInvoiceDialog({
  open, onOpenChange,
}: {
  open: boolean; onOpenChange: (open: boolean) => void;
}) {
  const create = useCreatePlatformCostInvoice();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: empty(),
  });

  const onSubmit = (v: Values) => create.mutate(
    {
      provider: v.provider,
      costKind: v.costKind,
      unitName: v.unitName,
      month: v.month,
      invoiceReference: v.invoiceReference,
      amountNaira: Number(v.amountNaira),
      billedUnits: v.billedUnits === "" ? undefined : Number(v.billedUnits),
    },
    {
      onSuccess: () => {
        toast.success("Invoice added");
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
          <DialogTitle>Add provider invoice</DialogTitle>
          <DialogDescription>The monthly bill from a provider. Run a reconciliation afterwards to turn it into a unit cost.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id={ADD_INVOICE_FORM_ID}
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
                      list="pc-invoice-providers"
                      placeholder="dotgo"
                      {...field}
                    />
                  </FormControl>
                  <Suggestions
                    id="pc-invoice-providers"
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
                      list="pc-unit-names"
                      placeholder="sms_segment"
                      {...field}
                    />
                  </FormControl>
                  <Suggestions
                    id="pc-unit-names"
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
            <FormField
              control={form.control}
              name="invoiceReference"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Invoice reference</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="amountNaira"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Amount (₦)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="billedUnits"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Billed units</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      placeholder="Optional"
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
            form={ADD_INVOICE_FORM_ID}
            disabled={create.isPending}
          >
            {create.isPending ? "Saving…" : "Add invoice"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
