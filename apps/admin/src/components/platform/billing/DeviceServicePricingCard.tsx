import type {
  InstallationPrice,
  UpdateInstallationPriceBody,
} from "@truckmoov/api/billing";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useInstallationPrice,
  useUpdateInstallationPrice,
} from "@truckmoov/api/billing";
import {
  Cpu,
  Tags,
  Wrench,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import {
  ACTIVE_STATUS,
  formatIsoDateTime,
  INACTIVE_STATUS,
  PRICE_CHANGE_REASON,
} from "@/components/platform/billing/billingFormat";
import {
  BillingCard,
  StatusBadge,
} from "@/components/platform/billing/billingUi";
import { Button } from "@/components/shadcn/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/shadcn/form";
import { Input } from "@/components/shadcn/input";
import { Skeleton } from "@/components/shadcn/skeleton";

/** One priced item: icon, title, status, the price field, "Charge type: One-time", last updated and Save. */
function ChargeSection({
  testId, icon: Icon, title, subtitle, status, field, updatedAt, save,
}: {
  testId: string;
  icon: LucideIcon;
  title: string;
  subtitle: string;
  status: ReactNode;
  field: ReactNode;
  updatedAt: string;
  save: ReactNode;
}) {
  return (
    <section
      data-testid={`one-time-charge-${testId}`}
      className="rounded-2xl border border-border bg-card p-5"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-base font-semibold text-foreground">{title}</h4>
            {status}
          </div>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      <div className="mt-4 space-y-2 border-t border-border/60 pt-4">{field}</div>
      <div className="mt-4 flex items-center justify-between text-sm">
        <span className="text-muted-foreground">Charge type</span>
        <span className="font-semibold text-foreground">One-time</span>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">{`Last updated ${updatedAt}`}</span>
        {save}
      </div>
    </section>
  );
}

const schema = z.object({
  price: z.string().trim().regex(
    /^[1-9]\d*$/,
    "Enter a whole number of naira above zero.",
  ),
});
type Values = z.infer<typeof schema>;

/** One editable one-time price; an unset price reads Inactive because nothing is charged for it. */
function PriceSection({
  testId, icon, title, subtitle, label, price, updatedAt, toBody, savedMessage,
}: {
  testId: string;
  icon: LucideIcon;
  title: string;
  subtitle: string;
  label: string;
  price: number | null;
  updatedAt: string | null;
  toBody: (price: number) => UpdateInstallationPriceBody;
  savedMessage: string;
}) {
  const update = useUpdateInstallationPrice();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onChange",
    values: { price: price == null ? "" : String(price) },
  });
  const save = (v: Values) => update.mutate(
    {
      data: {
        ...toBody(Number(v.price)), reason: PRICE_CHANGE_REASON,
      },
    },
    {
      onSuccess: () => toast.success(savedMessage),
      onError: err => toast.error(err.message),
    },
  );
  const id = `${testId}-price`;
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(save)}>
        <ChargeSection
          testId={testId}
          icon={icon}
          title={title}
          subtitle={subtitle}
          status={<StatusBadge meta={price == null ? INACTIVE_STATUS : ACTIVE_STATUS} />}
          field={(
            <FormField
              control={form.control}
              name="price"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel htmlFor={id}>{label}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      id={id}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="0"
                      className="rounded-xl"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          updatedAt={formatIsoDateTime(updatedAt)}
          save={(
            <Button
              type="submit"
              className="rounded-xl"
              loading={update.isPending}
              disabled={!form.formState.isValid || !form.formState.isDirty}
            >
              Save changes
            </Button>
          )}
        />
      </form>
    </Form>
  );
}

function PriceSections({ current }: { current: InstallationPrice }) {
  return (
    <>
      <PriceSection
        testId="ci-device"
        icon={Cpu}
        title="Tracking device"
        subtitle="GPS tracking device bought on its own"
        label="Device selling price (₦)"
        price={current.trackingDeviceNgn}
        updatedAt={current.trackingDeviceLastChangedAt}
        toBody={price => ({ trackingDeviceNgn: price })}
        savedMessage="Device price updated"
      />
      <PriceSection
        testId="ci-install"
        icon={Wrench}
        title="Device installation"
        subtitle="Installation service"
        label="Installation fee (₦)"
        price={current.enterpriseNgn}
        updatedAt={current.lastChangedAt}
        // The API keeps an enterprise and an owner-operator fee; the design has one, so both get it.
        toBody={price => ({
          enterpriseNgn: price, ownerOperatorNgn: price,
        })}
        savedMessage="Installation fee updated"
      />
    </>
  );
}

/** The design's Device & Service Pricing card: one-time device and installation prices, outside the plans table. */
export function DeviceServicePricingCard() {
  const {
    data, isLoading, isError, refetch,
  } = useInstallationPrice();
  const current = data?.data;
  return (
    <BillingCard>
      <div className="flex flex-col p-6 pb-4 space-y-1">
        <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display flex items-center gap-2">
          <Tags className="h-4 w-4 text-primary" />
          Device & Service Pricing
        </h3>
        <p className="text-sm text-muted-foreground">Set the one-time prices for a device bought on its own and for installation, separately from subscription plans.</p>
      </div>
      <div className="p-6 pt-0 grid gap-4 lg:grid-cols-2">
        {isLoading && (
          <>
            <Skeleton className="h-64 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </>
        )}
        {isError && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
            <p className="font-medium text-destructive">Couldn't load the device and installation prices</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
            >
              Try again
            </Button>
          </div>
        )}
        {current && <PriceSections current={current} />}
      </div>
    </BillingCard>
  );
}
