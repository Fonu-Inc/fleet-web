import type { InstallationPrice } from "@truckmoov/api/billing";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useInstallationPrice, useUpdateInstallationPrice,
} from "@truckmoov/api/billing";
import { Wrench } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import {
  formatIsoDate,
  formatNgn,
} from "@/components/platform/billing/billingFormat";
import {
  BillingCard, BillingCardBody,
} from "@/components/platform/billing/billingUi";
import { Button } from "@/components/shadcn/button";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/shadcn/form";
import { Input } from "@/components/shadcn/input";
import { Skeleton } from "@/components/shadcn/skeleton";

const price = z.preprocess(
  v => (v === "" || v == null ? undefined : v),
  z.coerce.number({ invalid_type_error: "Enter a price." }).int("Enter a whole number of naira.").min(
    1,
    "Enter a price above zero.",
  ),
);
const schema = z.object({
  enterpriseNgn: price,
  ownerOperatorNgn: price,
  telecomMasterSimNgn: price,
});
type Values = z.infer<typeof schema>;

const shown = (ngn: number | null) => (ngn == null ? "not set" : formatNgn(ngn));

function priceSentence(p: InstallationPrice) {
  const sim = ` A new Telecom Master SIM is ${shown(p.telecomMasterSimNgn)}.`;
  return p.enterpriseNgn === p.ownerOperatorNgn
    ? `Current price: ${shown(p.enterpriseNgn)} per installation.${sim}`
    : `Current price: ${shown(p.enterpriseNgn)} per installation for enterprise customers and ${shown(p.ownerOperatorNgn)} for owner-operators.${sim}`;
}

function PriceForm({ current }: { current: InstallationPrice }) {
  const update = useUpdateInstallationPrice();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    // Unset prices start empty, so saving makes the admin enter each one.
    values: {
      enterpriseNgn: current.enterpriseNgn ?? ("" as unknown as number),
      ownerOperatorNgn: current.ownerOperatorNgn ?? ("" as unknown as number),
      telecomMasterSimNgn: current.telecomMasterSimNgn ?? ("" as unknown as number),
    },
  });
  const save = (v: Values) => update.mutate(
    {
      data: {
        enterpriseNgn: Number(v.enterpriseNgn),
        ownerOperatorNgn: Number(v.ownerOperatorNgn),
        telecomMasterSimNgn: Number(v.telecomMasterSimNgn),
      },
    },
    {
      onSuccess: () => toast.success("Installation price saved"),
      onError: err => toast.error(err.message),
    },
  );
  return (
    <Form {...form}>
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit(save)}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {([
            [
              "enterpriseNgn",
              "Enterprise Customer Price (NGN)",
            ],
            [
              "ownerOperatorNgn",
              "Owner-Operator Price (NGN)",
            ],
            [
              "telecomMasterSimNgn",
              "New Telecom Master SIM (NGN)",
            ],
          ] as const).map(([
            name,
            label,
          ]) => (
            <FormField
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>{label}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="number"
                      min={0}
                      className="rounded-xl"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">{`Last updated ${formatIsoDate(current.lastChangedAt)}`}</span>
          <Button
            type="submit"
            className="rounded-xl"
            disabled={!form.formState.isDirty || update.isPending}
          >
            Save installation price
          </Button>
        </div>
      </form>
    </Form>
  );
}

/** The design's Installation Price card: two prices, saved straight away. */
export function InstallationPriceCard() {
  const {
    data, isLoading, isError, refetch,
  } = useInstallationPrice();
  const current = data?.data;
  return (
    <BillingCard>
      <div className="flex flex-col p-6 pb-4 space-y-1">
        <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
          <Wrench className="h-4 w-4 text-primary" />
          Installation Price
        </h3>
        <p className="text-sm text-muted-foreground mt-1.5">Details and current information for installation price.</p>
        <p className="text-sm text-muted-foreground">
          {`A one-off installation charge added to every quotation, invoice and payment alongside the selected subscription plan.${current ? ` ${priceSentence(current)}` : ""}`}
        </p>
      </div>
      <BillingCardBody>
        {isLoading && <Skeleton className="h-24 w-full rounded-xl" />}
        {isError && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
            <p className="font-medium text-destructive">Couldn't load the installation price</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
            >
              Try again
            </Button>
          </div>
        )}
        {current && <PriceForm current={current} />}
      </BillingCardBody>
    </BillingCard>
  );
}
