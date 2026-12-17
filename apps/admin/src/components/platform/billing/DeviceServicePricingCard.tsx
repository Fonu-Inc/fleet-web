import type { InstallationPrice } from "@truckmoov/api/billing";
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
  NO_ENDPOINT,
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
} from "@/components/shadcn/form";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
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

/** Tracking device: no device-price endpoint yet, so the field and Save are disabled. */
function TrackingDeviceSection() {
  return (
    <ChargeSection
      testId="ci-device"
      icon={Cpu}
      title="Tracking device"
      subtitle="GPS tracking device bought on its own"
      // ponytail: needs a device selling price endpoint (GET/PUT /billing/device-price) with its status and last change.
      status={(
        <StatusBadge meta={{
          label: NO_ENDPOINT, tone: "muted",
        }}
        />
      )}
      field={(
        <>
          <Label htmlFor="ci-device-price">Device selling price (₦)</Label>
          <Input
            id="ci-device-price"
            type="number"
            min={0}
            placeholder={NO_ENDPOINT}
            disabled
            className="rounded-xl"
          />
        </>
      )}
      updatedAt={NO_ENDPOINT}
      save={(
        <Button
          className="rounded-xl"
          disabled
        >
          Save changes
        </Button>
      )}
    />
  );
}

const schema = z.object({
  fee: z.string().trim().regex(
    /^\d+$/,
    "Enter a whole number of naira.",
  ),
});
type Values = z.infer<typeof schema>;

function InstallationSection({ current }: { current: InstallationPrice }) {
  const update = useUpdateInstallationPrice();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onChange",
    values: { fee: current.enterpriseNgn == null ? "" : String(current.enterpriseNgn) },
  });
  const save = (v: Values) => {
    const fee = Number(v.fee);
    update.mutate(
      {
        data: {
          // ponytail: the API still stores an enterprise and an owner-operator installation price; the design has one fee, so both get it.
          enterpriseNgn: fee,
          ownerOperatorNgn: fee,
        },
      },
      {
        onSuccess: () => toast.success("Installation fee updated"),
        onError: err => toast.error(err.message),
      },
    );
  };
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(save)}>
        <ChargeSection
          testId="ci-install"
          icon={Wrench}
          title="Device installation"
          subtitle="Installation service"
          // Nothing is charged on an unset price, so an unset fee reads Inactive.
          status={<StatusBadge meta={current.enterpriseNgn == null ? INACTIVE_STATUS : ACTIVE_STATUS} />}
          field={(
            <FormField
              control={form.control}
              name="fee"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>Installation fee (₦)</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="number"
                      min={0}
                      className="rounded-xl"
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          )}
          updatedAt={formatIsoDateTime(current.lastChangedAt)}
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
        <TrackingDeviceSection />
        {isLoading && <Skeleton className="h-64 w-full rounded-2xl" />}
        {isError && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
            <p className="font-medium text-destructive">Couldn't load the installation fee</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
            >
              Try again
            </Button>
          </div>
        )}
        {current && <InstallationSection current={current} />}
      </div>
    </BillingCard>
  );
}
