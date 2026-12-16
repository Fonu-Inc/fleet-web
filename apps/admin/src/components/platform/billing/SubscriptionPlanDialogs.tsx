import type { PlanView } from "@truckmoov/api/billing";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useActivateBillingPlan,
  useCreateBillingPlan,
  useDeactivateBillingPlan,
  useUpdateBillingPlan,
} from "@truckmoov/api/billing";
import {
  CalendarClock, Coins, Pencil,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { formatIsoDateTime } from "@/components/platform/billing/billingFormat";
import { PlanStatusBadge } from "@/components/platform/billing/billingUi";
import {
  cyclePriceLabel, cyclesLabel,
} from "@/components/platform/billing/subscriptionPlans";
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
import { cn } from "@/lib/utils";

const DIALOG = "max-h-[88vh] overflow-y-auto rounded-2xl";

function PriceFact({
  icon: Icon, label, children,
}: {
  icon: LucideIcon; label: string; children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border/60 p-4">
      <p className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </p>
      <p className="mt-1.5 text-base font-semibold">{children}</p>
    </div>
  );
}

export function SubscriptionPlanDetailsDialog({
  plan, onClose, onEdit,
}: {
  plan: PlanView | null; onClose: () => void; onEdit: (plan: PlanView) => void;
}) {
  return (
    <Dialog
      open={!!plan}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className={`${DIALOG} max-w-3xl`}>
        {plan && (
          <>
            <DialogHeader>
              <div className="flex flex-wrap items-start justify-between gap-3 pr-6">
                <div>
                  <DialogTitle className="text-xl leading-normal">{plan.name}</DialogTitle>
                  <DialogDescription>{plan.description || "-"}</DialogDescription>
                </div>
                <PlanStatusBadge isActive={plan.isActive} />
              </div>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <PriceFact
                  icon={Coins}
                  label={`Monthly price (${plan.monthlyValidityDays} days)`}
                >
                  {cyclePriceLabel(
                    plan,
                    "monthly",
                  )}
                </PriceFact>
                <PriceFact
                  icon={Coins}
                  label={`Annual price (${plan.validityDays} days)`}
                >
                  {cyclePriceLabel(
                    plan,
                    "annual",
                  )}
                </PriceFact>
                <PriceFact
                  icon={CalendarClock}
                  label="Billing cycles"
                >
                  {cyclesLabel(plan)}
                </PriceFact>
              </div>
              <section className="space-y-2">
                <h3 className="text-sm font-medium">What is included</h3>
                <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{plan.components.join("\n") || "-"}</p>
              </section>
              <div className="grid gap-3 rounded-xl border border-border/60 p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">Created</p>
                  <p className="font-medium">{formatIsoDateTime(plan.createdAt)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Last updated</p>
                  <p className="font-medium">{formatIsoDateTime(plan.updatedAt)}</p>
                </div>
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button
                variant="outline"
                className="rounded-xl"
                onClick={() => onEdit(plan)}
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

type Offered = "both" | "monthly" | "annual";

const OFFERED: Array<{
  value: Offered; label: string;
}> = [
  {
    value: "both", label: "Monthly and Annual",
  },
  {
    value: "monthly", label: "Monthly only",
  },
  {
    value: "annual", label: "Annual only",
  },
];

const amount = z.string().trim().regex(
  /^\d*$/,
  "Enter whole naira.",
);

const schema = z.object({
  name: z.string().trim().min(
    1,
    "Enter the plan name.",
  ).max(120),
  description: z.string().trim().max(255),
  features: z.string(),
  status: z.enum([
    "active",
    "inactive",
  ]),
  offered: z.enum([
    "both",
    "monthly",
    "annual",
  ]),
  monthlyPrice: amount,
  annualPrice: amount,
}).superRefine((v, ctx) => {
  const need = (field: "monthlyPrice" | "annualPrice", message: string) => {
    if (!(Number(v[field]) > 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom, path: [field], message,
      });
    }
  };
  if (v.offered !== "annual") {
    need(
      "monthlyPrice",
      "Enter the monthly price.",
    );
  }
  if (v.offered !== "monthly") {
    need(
      "annualPrice",
      "Enter the annual price.",
    );
  }
});
type Values = z.infer<typeof schema>;

function offeredOf(plan: PlanView | null): Offered {
  if (!plan)
    return "both";
  const monthly = plan.perDeviceMonthlyNgn != null;
  const annual = plan.perDeviceYear1Ngn != null;
  if (monthly && annual)
    return "both";
  return monthly ? "monthly" : "annual";
}

const text = (n: number | null | undefined) => (n == null ? "" : String(n));

function defaultsOf(plan: PlanView | null): Values {
  return {
    name: plan?.name ?? "",
    description: plan?.description ?? "",
    features: plan?.components.join("\n") ?? "",
    status: plan && !plan.isActive ? "inactive" : "active",
    offered: offeredOf(plan),
    monthlyPrice: text(plan?.perDeviceMonthlyNgn),
    annualPrice: text(plan?.perDeviceYear1Ngn),
  };
}

/** One feature per non-empty line, without repeats. */
function featuresOf(v: Values) {
  return [...new Set(v.features.split("\n").map(f => f.trim()).filter(Boolean))];
}

/** Why the cycles can't change on edit, in the design's words. */
const LOCKED_HINT: Record<Offered, string> = {
  both: "Customers are billed on this plan monthly and annually, so both cycles stay on.",
  monthly: "Customers are billed on this plan monthly, so the cycle stays as it is.",
  annual: "Customers are billed on this plan annually, so the cycle stays as it is.",
};

// The box clears FormItem's space-y, so its children use !mt-* for the design's gaps.
const BOX = "space-y-0 rounded-xl border border-border/60 p-4";
// leading-4: the design's label keeps text-xs's line height; the shared Label sets leading-none.
const BOX_LABEL = "text-xs leading-4 uppercase tracking-wide text-muted-foreground";
const HINT = "!mt-1.5 text-xs text-muted-foreground";

function PlanForm({
  plan, onClose,
}: {
  plan: PlanView | null; onClose: () => void;
}) {
  const create = useCreateBillingPlan();
  const update = useUpdateBillingPlan();
  const activate = useActivateBillingPlan();
  const deactivate = useDeactivateBillingPlan();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: defaultsOf(plan),
  });
  const offered = form.watch("offered");
  const showMonthly = offered !== "annual";
  const showAnnual = offered !== "monthly";
  const saving = create.isPending || update.isPending || activate.isPending || deactivate.isPending;

  const save = async (v: Values) => {
    const monthly = v.offered !== "annual";
    const annual = v.offered !== "monthly";
    const base = {
      name: v.name,
      description: v.description,
      components: featuresOf(v),
      perDeviceMonthlyNgn: monthly ? Number(v.monthlyPrice) : null,
      perDeviceYear1Ngn: annual ? Number(v.annualPrice) : null,
    };
    try {
      if (plan) {
        // The design has no renewal price, so an edit leaves the stored one as it is.
        await update.mutateAsync({
          code: plan.code,
          data: base,
        });
        if ((v.status === "active") !== plan.isActive)
          await (v.status === "active" ? activate : deactivate).mutateAsync({ code: plan.code });
      }
      else {
        await create.mutateAsync({
          data: {
            ...base,
            // ponytail: the design has no renewal price; a new plan renews at its annual price.
            perDeviceRenewalNgn: annual ? Number(v.annualPrice) : null,
            isActive: v.status === "active",
          },
        });
      }
      toast.success(plan ? `${v.name} updated` : `${v.name} added to the subscription plans`);
      onClose();
    }
    catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save the subscription plan");
    }
  };

  const priceField = (name: "monthlyPrice" | "annualPrice", label: string, hint: string) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field: f }) => (
        <FormItem className={BOX}>
          <FormLabel className={BOX_LABEL}>{label}</FormLabel>
          <div className="!mt-2">
            <FormControl>
              <Input
                {...f}
                type="number"
                min={0}
                placeholder="0"
                aria-label={label}
                className="rounded-xl"
              />
            </FormControl>
          </div>
          <p className={HINT}>{hint}</p>
          <FormMessage className="!mt-1.5" />
        </FormItem>
      )}
    />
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
            render={({ field: f }) => (
              <FormItem className={BOX}>
                <FormLabel
                  required
                  className={BOX_LABEL}
                >
                  Plan name
                </FormLabel>
                <div className="!mt-2">
                  <FormControl>
                    <Input
                      {...f}
                      aria-label="Plan name"
                      placeholder="e.g. Fleet Management Subscription"
                      className="rounded-xl"
                    />
                  </FormControl>
                </div>
                <FormMessage className="!mt-1.5" />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="description"
            render={({ field: f }) => (
              <FormItem className={BOX}>
                <FormLabel className={BOX_LABEL}>Description</FormLabel>
                <div className="!mt-2">
                  <FormControl>
                    <Input
                      {...f}
                      aria-label="Description"
                      placeholder="e.g. Tracking device, platform licence, SIM and data connectivity, per device"
                      className="rounded-xl"
                    />
                  </FormControl>
                </div>
                <FormMessage className="!mt-1.5" />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="features"
            render={({ field: f }) => (
              <FormItem className={BOX}>
                <FormLabel className={BOX_LABEL}>Plan features</FormLabel>
                <div className="!mt-2">
                  <FormControl>
                    <Textarea
                      {...f}
                      aria-label="Plan features"
                      rows={6}
                      placeholder={"GPS tracking device\nMTN SIM and data connectivity\nReal-time vehicle tracking"}
                      className="rounded-xl"
                    />
                  </FormControl>
                </div>
                <p className={HINT}>One feature per line. The same features apply to every billing cycle.</p>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="offered"
            render={({ field: f }) => (
              <FormItem className={BOX}>
                <FormLabel className={BOX_LABEL}>Billing cycles offered</FormLabel>
                <div className="!mt-2">
                  <div
                    role="radiogroup"
                    aria-label="Billing cycles offered"
                    className="grid gap-2 sm:grid-cols-3"
                  >
                    {OFFERED.map(o => (
                      <Button
                        key={o.value}
                        type="button"
                        role="radio"
                        variant="outline"
                        aria-checked={f.value === o.value}
                        // Customers are already billed on an existing plan's cycles.
                        disabled={!!plan}
                        onClick={() => f.onChange(o.value)}
                        className={cn(
                          "rounded-xl",
                          f.value === o.value && "border-primary bg-primary/15 text-foreground hover:bg-primary/20",
                        )}
                      >
                        {o.label}
                      </Button>
                    ))}
                  </div>
                </div>
                {plan && <p className={HINT}>{LOCKED_HINT[f.value]}</p>}
              </FormItem>
            )}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {showMonthly && priceField(
              "monthlyPrice",
              "Monthly price (NGN)",
              "Billed every month. Valid for 30 days.",
            )}
            {showAnnual && priceField(
              "annualPrice",
              "Annual price (NGN)",
              "Billed once a year. Valid for 365 days.",
            )}
            <FormField
              control={form.control}
              name="status"
              render={({ field: f }) => (
                <FormItem className={BOX}>
                  <FormLabel className={BOX_LABEL}>Status</FormLabel>
                  <div className="!mt-2">
                    <Select
                      value={f.value}
                      onValueChange={f.onChange}
                    >
                      <FormControl>
                        <SelectTrigger
                          aria-label="Status"
                          className="h-10 rounded-xl"
                        >
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </FormItem>
              )}
            />
          </div>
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
            loading={saving}
          >
            {plan ? "Save changes" : "Add plan"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

/** Add or edit a plan in one go: details, features, the cycles it sells on with their prices, and its status. */
export function SubscriptionPlanFormDialog({
  open, plan, onClose,
}: {
  open: boolean; plan: PlanView | null; onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className={`${DIALOG} max-w-2xl`}>
        <DialogHeader>
          <DialogTitle>{plan ? "Edit Subscription Plan" : "Add Subscription Plan"}</DialogTitle>
          <DialogDescription>One plan with the same features on every billing cycle. Choose the cycles it offers and set a price for each.</DialogDescription>
        </DialogHeader>
        {open && (
          <PlanForm
            key={plan?.code ?? "new"}
            plan={plan}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
