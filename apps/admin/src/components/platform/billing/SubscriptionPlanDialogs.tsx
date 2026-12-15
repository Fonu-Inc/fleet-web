import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { SubscriptionProduct } from "@/components/platform/billing/subscriptionPlans";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useActivateBillingPlan, useDeactivateBillingPlan, useUpdateBillingPlan,
} from "@truckmoov/api/billing";
import {
  CalendarClock, Coins, Hash, Pencil,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { formatIsoDate } from "@/components/platform/billing/billingFormat";
import { PlanStatusBadge } from "@/components/platform/billing/billingUi";
import { productPrice } from "@/components/platform/billing/subscriptionPlans";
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
import { Input } from "@/components/shadcn/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Textarea } from "@/components/shadcn/textarea";

const DIALOG = "max-h-[88vh] overflow-y-auto rounded-2xl";
const BOX_LABEL = "text-xs uppercase tracking-wide text-muted-foreground";

function Fact({
  icon: Icon, label, children,
}: {
  icon: LucideIcon; label: string; children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border/60 p-4">
      <p className={`flex items-center gap-1.5 ${BOX_LABEL}`}>
        <Icon className="h-3.5 w-3.5" />
        {label}
      </p>
      <p className="mt-1.5 text-base font-semibold">{children}</p>
    </div>
  );
}

export function SubscriptionPlanDetailsDialog({
  product, onClose, onEdit,
}: {
  product: SubscriptionProduct | null; onClose: () => void; onEdit: (p: SubscriptionProduct) => void;
}) {
  const plan = product?.plan;
  return (
    <Dialog
      open={!!product}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className={`${DIALOG} max-w-3xl`}>
        {product && plan && (
          <>
            <DialogHeader>
              <div className="flex flex-wrap items-start justify-between gap-3 pr-6">
                <div>
                  <DialogTitle className="text-xl leading-normal">{product.name}</DialogTitle>
                  <DialogDescription>{plan.description || "-"}</DialogDescription>
                </div>
                <PlanStatusBadge isActive={plan.isActive} />
              </div>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Fact
                  icon={Coins}
                  label="Subscription amount"
                >
                  {productPrice(product)}
                </Fact>
                <Fact
                  icon={CalendarClock}
                  label={product.cycle === "monthly" ? "Monthly validity" : "Validity"}
                >
                  {`${product.validityDays} days`}
                </Fact>
                <Fact
                  icon={Hash}
                  label="Product ID"
                >
                  <span className="font-mono text-sm">{plan.code}</span>
                </Fact>
              </div>
              <section className="space-y-2">
                <h3 className="text-sm font-medium">What is included</h3>
                <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                  {plan.components.length > 0 ? plan.components.join("\n") : "-"}
                </p>
              </section>
              <div className="grid gap-3 rounded-xl border border-border/60 p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">Created</p>
                  <p className="font-medium">{formatIsoDate(plan.createdAt)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Last updated</p>
                  <p className="font-medium">{formatIsoDate(plan.updatedAt)}</p>
                </div>
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button
                variant="outline"
                className="rounded-xl"
                onClick={() => onEdit(product)}
              >
                <Pencil className="mr-1.5 h-4 w-4" />
                Edit subscription plan
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

const MONTHLY_VALIDITY_MAX = 366;

const schema = z.object({
  name: z.string().trim().min(
    1,
    "Enter the subscription plan name.",
  ),
  description: z.string().trim(),
  included: z.string(),
  validityDays: z.coerce.number({ invalid_type_error: "Enter the validity in days." }).int("Enter a whole number of days.").min(
    1,
    "Validity must be at least 1 day.",
  ),
  monthly: z.boolean(),
  price: z.coerce.number({ invalid_type_error: "Enter the price." }).int("Enter whole naira.").min(
    1,
    "The price must be at least ₦1.",
  ),
  addMonthlyPrice: z.string().trim().regex(
    /^\d*$/,
    "Enter whole naira.",
  ),
  reason: z.string().trim(),
  originalPrice: z.number(),
  status: z.enum([
    "active",
    "inactive",
  ]),
}).refine(
  v => !v.monthly || v.validityDays <= MONTHLY_VALIDITY_MAX,
  {
    path: ["validityDays"], message: `Monthly validity can be at most ${MONTHLY_VALIDITY_MAX} days.`,
  },
).refine(
  v => (v.price === v.originalPrice && !Number(v.addMonthlyPrice)) || v.reason.length > 0,
  {
    path: ["reason"], message: "Give a reason for the price change.",
  },
);
type Values = z.infer<typeof schema>;

function EditForm({
  product, onClose,
}: {
  product: SubscriptionProduct; onClose: () => void;
}) {
  const { plan } = product;
  const update = useUpdateBillingPlan();
  const activate = useActivateBillingPlan();
  const deactivate = useDeactivateBillingPlan();
  const monthly = product.cycle === "monthly";
  const canAddMonthly = !monthly && plan.perDeviceMonthlyNgn == null;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: plan.name,
      description: plan.description ?? "",
      included: plan.components.join("\n"),
      validityDays: product.validityDays,
      monthly,
      price: product.priceNgn,
      addMonthlyPrice: "",
      reason: "",
      originalPrice: product.priceNgn,
      status: plan.isActive ? "active" : "inactive",
    },
  });
  const saving = update.isPending || activate.isPending || deactivate.isPending;

  const save = async (v: Values) => {
    try {
      await update.mutateAsync({
        code: plan.code,
        data: {
          name: v.name,
          description: v.description,
          components: v.included.split("\n").map(line => line.trim()).filter(Boolean),
          ...(monthly ? { monthlyValidityDays: v.validityDays } : { validityDays: v.validityDays }),
          ...(v.price === product.priceNgn ? {} : monthly ? { perDeviceMonthlyNgn: v.price } : { perDeviceYear1Ngn: v.price }),
          ...(Number(v.addMonthlyPrice) > 0 ? { perDeviceMonthlyNgn: Number(v.addMonthlyPrice) } : {}),
          ...(v.reason ? { reason: v.reason } : {}),
        },
      });
      if ((v.status === "active") !== plan.isActive)
        await (v.status === "active" ? activate : deactivate).mutateAsync({ code: plan.code });
      toast.success("Subscription plan saved");
      onClose();
    }
    catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save the subscription plan");
    }
  };

  const boxed = (label: string, control: ReactNode) => (
    <FormItem className="rounded-xl border border-border/60 p-4 space-y-0">
      <FormLabel className={BOX_LABEL}>{label}</FormLabel>
      <div className="mt-2">{control}</div>
      <FormMessage className="mt-1.5" />
    </FormItem>
  );

  return (
    <Form {...form}>
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit(save)}
      >
        <div className="space-y-3">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => boxed(
              "Subscription plan name",
              <FormControl>
                <Input
                  {...field}
                  className="rounded-xl"
                />
              </FormControl>,
            )}
          />
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => boxed(
              "Description",
              <FormControl>
                <Input
                  {...field}
                  className="rounded-xl"
                />
              </FormControl>,
            )}
          />
          <FormField
            control={form.control}
            name="included"
            render={({ field }) => boxed(
              "What is included",
              <FormControl>
                <Textarea
                  {...field}
                  rows={8}
                  aria-label="What is included"
                  className="rounded-xl"
                />
              </FormControl>,
            )}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <FormField
              control={form.control}
              name="price"
              render={({ field }) => boxed(
                monthly ? "Monthly price (NGN)" : "Annual price (NGN)",
                <FormControl>
                  <Input
                    {...field}
                    type="number"
                    min={1}
                    className="rounded-xl"
                  />
                </FormControl>,
              )}
            />
            <FormField
              control={form.control}
              name="validityDays"
              render={({ field }) => boxed(
                monthly ? "Monthly validity (days)" : "Validity (days)",
                <FormControl>
                  <Input
                    {...field}
                    type="number"
                    min={1}
                    max={monthly ? MONTHLY_VALIDITY_MAX : undefined}
                    className="rounded-xl"
                  />
                </FormControl>,
              )}
            />
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => boxed(
                "Status",
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <FormControl>
                    <SelectTrigger className="h-10 rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>,
              )}
            />
          </div>
          {canAddMonthly && (
            <FormField
              control={form.control}
              name="addMonthlyPrice"
              render={({ field }) => boxed(
                "Monthly price (NGN)",
                <>
                  <FormControl>
                    <Input
                      {...field}
                      inputMode="numeric"
                      placeholder="Not sold monthly"
                      className="rounded-xl"
                    />
                  </FormControl>
                  <p className="mt-1.5 text-xs text-muted-foreground">Set a price to also sell this plan monthly.</p>
                </>,
              )}
            />
          )}
          <FormField
            control={form.control}
            name="reason"
            render={({ field }) => boxed(
              "Reason for price change",
              <FormControl>
                <Input
                  {...field}
                  placeholder="Needed when a price changes"
                  className="rounded-xl"
                />
              </FormControl>,
            )}
          />
        </div>
        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="ghost"
            className="rounded-xl"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="rounded-xl"
            disabled={saving}
          >
            Save changes
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

export function SubscriptionPlanEditDialog({
  product, onClose,
}: {
  product: SubscriptionProduct | null; onClose: () => void;
}) {
  return (
    <Dialog
      open={!!product}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className={`${DIALOG} max-w-2xl`}>
        <DialogHeader>
          <DialogTitle>Edit Subscription Plan</DialogTitle>
          <DialogDescription>Monthly and annual billing share the same subscription inclusions.</DialogDescription>
        </DialogHeader>
        {product && (
          <EditForm
            key={product.key}
            product={product}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
