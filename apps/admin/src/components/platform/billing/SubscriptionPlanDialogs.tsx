import type {
  CreatePlanBody, PlanFeatureStatus, PlanView,
} from "@truckmoov/api/billing";
import type { ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useActivateBillingPlan,
  useCreateBillingPlan,
  useCreatePlanFeature,
  useDeactivateBillingPlan,
  usePlanFeatures,
  useUpdateBillingPlan,
} from "@truckmoov/api/billing";
import {
  Pencil, Plus,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import {
  formatIsoDate, formatNgn,
} from "@/components/platform/billing/billingFormat";
import { PlanStatusBadge } from "@/components/platform/billing/billingUi";
import {
  cyclesLabel, isUpcoming,
} from "@/components/platform/billing/subscriptionPlans";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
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
import { cn } from "@/lib/utils";

const DIALOG = "max-h-[88vh] overflow-y-auto rounded-2xl";
const MONTHLY_VALIDITY_MAX = 366;

function ComingSoon() {
  return <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Coming soon</span>;
}

function Fact({
  label, children,
}: {
  label: string; children: ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium">{children}</dd>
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
      <DialogContent className={`${DIALOG} max-w-2xl`}>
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
            <div className="space-y-5">
              <dl className="grid gap-4 rounded-xl border border-border/60 p-4 sm:grid-cols-3">
                <Fact label="Billing cycles">{cyclesLabel(plan)}</Fact>
                <Fact label="Monthly price">{plan.perDeviceMonthlyNgn == null ? "-" : `${formatNgn(plan.perDeviceMonthlyNgn)} · ${plan.monthlyValidityDays} days`}</Fact>
                <Fact label="Annual price">{plan.perDeviceYear1Ngn == null ? "-" : `${formatNgn(plan.perDeviceYear1Ngn)} · ${plan.validityDays} days`}</Fact>
                <Fact label="Annual renewal">{plan.perDeviceRenewalNgn == null ? "-" : formatNgn(plan.perDeviceRenewalNgn)}</Fact>
                <Fact label="Plan ID">
                  <span className="font-mono">{plan.code}</span>
                </Fact>
                <Fact label="Last updated">{formatIsoDate(plan.updatedAt)}</Fact>
              </dl>
              <section>
                <h3 className="mb-2 text-sm font-semibold">What’s included</h3>
                {plan.components.length === 0
                  ? <p className="text-sm text-muted-foreground">No features listed yet.</p>
                  : (
                      <ul className="grid gap-x-8 gap-y-1.5 text-sm text-muted-foreground sm:grid-cols-2">
                        {plan.components.map(feature => (
                          <li key={feature}>
                            {feature}
                            {isUpcoming(
                              plan,
                              feature,
                            ) && <ComingSoon />}
                          </li>
                        ))}
                      </ul>
                    )}
              </section>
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
  monthlyValidity: amount,
  annualPrice: amount,
  renewalPrice: amount,
  annualValidity: amount,
  components: z.array(z.string()),
  reason: z.string().trim(),
}).superRefine((v, ctx) => {
  const need = (field: "monthlyPrice" | "monthlyValidity" | "annualPrice" | "renewalPrice" | "annualValidity", message: string) => {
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
    need(
      "monthlyValidity",
      "Enter the days a month covers.",
    );
    if (Number(v.monthlyValidity) > MONTHLY_VALIDITY_MAX) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom, path: ["monthlyValidity"], message: `At most ${MONTHLY_VALIDITY_MAX} days.`,
      });
    }
  }
  if (v.offered !== "monthly") {
    need(
      "annualPrice",
      "Enter the first-year price.",
    );
    need(
      "renewalPrice",
      "Enter the renewal price.",
    );
    need(
      "annualValidity",
      "Enter the days a year covers.",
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
    status: plan && !plan.isActive ? "inactive" : "active",
    offered: offeredOf(plan),
    monthlyPrice: text(plan?.perDeviceMonthlyNgn),
    monthlyValidity: text(plan?.monthlyValidityDays ?? 30),
    annualPrice: text(plan?.perDeviceYear1Ngn),
    renewalPrice: text(plan?.perDeviceRenewalNgn),
    annualValidity: text(plan?.validityDays ?? 365),
    components: plan?.components ?? [],
    reason: "",
  };
}

/** The prices the form would save; null on a cycle it doesn't offer. */
function pricesOf(v: Values) {
  const monthly = v.offered !== "annual";
  const annual = v.offered !== "monthly";
  return {
    perDeviceMonthlyNgn: monthly ? Number(v.monthlyPrice) : null,
    perDeviceYear1Ngn: annual ? Number(v.annualPrice) : null,
    perDeviceRenewalNgn: annual ? Number(v.renewalPrice) : null,
  };
}

function pricesChanged(plan: PlanView | null, v: Values) {
  if (!plan)
    return false;
  const next = pricesOf(v);
  return next.perDeviceMonthlyNgn !== plan.perDeviceMonthlyNgn
    || next.perDeviceYear1Ngn !== plan.perDeviceYear1Ngn
    || next.perDeviceRenewalNgn !== plan.perDeviceRenewalNgn;
}

function Section({
  title, hint, children,
}: {
  title: string; hint?: string; children: ReactNode;
}) {
  return (
    <section className="space-y-3 border-t border-border/60 pt-5 first:border-t-0 first:pt-0">
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function FeaturePicker({
  value, onChange,
}: {
  value: string[]; onChange: (next: string[]) => void;
}) {
  const featuresQuery = usePlanFeatures();
  const createFeature = useCreatePlanFeature();
  const [
    newName,
    setNewName,
  ] = useState("");
  const [
    newStatus,
    setNewStatus,
  ] = useState<PlanFeatureStatus>("current");
  const catalog = featuresQuery.data?.data.features ?? [];
  const listed = new Set(catalog.map(f => f.name));
  const groups: Array<{
    title: string; names: string[];
  }> = [
    {
      title: "Current", names: catalog.filter(f => f.status === "current").map(f => f.name),
    },
    {
      title: "Upcoming", names: catalog.filter(f => f.status === "upcoming").map(f => f.name),
    },
    {
      title: "Not in the feature list", names: value.filter(name => !listed.has(name)),
    },
  ];

  const toggle = (name: string, on: boolean) =>
    onChange(on ? [
      ...value,
      name,
    ] : value.filter(n => n !== name));

  const add = () => {
    const name = newName.trim();
    if (!name)
      return;
    if (listed.has(name)) {
      if (!value.includes(name)) {
        toggle(
          name,
          true,
        );
      }
      setNewName("");
      return;
    }
    createFeature.mutate(
      {
        data: {
          name, status: newStatus,
        },
      },
      {
        onSuccess: () => {
          if (!value.includes(name)) {
            toggle(
              name,
              true,
            );
          }
          setNewName("");
        },
        onError: err => toast.error(err.message),
      },
    );
  };

  return (
    <div className="space-y-4">
      {featuresQuery.isLoading && <p className="text-sm text-muted-foreground">Loading features…</p>}
      {featuresQuery.isError && <p className="text-sm text-destructive">Couldn't load the feature list.</p>}
      {groups.filter(g => g.names.length > 0).map(group => (
        <div
          key={group.title}
          className="space-y-2"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{group.title}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {group.names.map(name => (
              <label
                key={name}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-xl border border-border/60 px-3 py-2 text-sm",
                  value.includes(name) && "border-primary/40 bg-primary/5",
                )}
              >
                <Checkbox
                  checked={value.includes(name)}
                  onCheckedChange={c => toggle(
                    name,
                    c === true,
                  )}
                />
                {name}
              </label>
            ))}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={newName}
          onChange={e => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Add a feature to the list"
          aria-label="New feature"
          className="min-w-[200px] flex-1 rounded-xl"
        />
        <Select
          value={newStatus}
          onValueChange={v => setNewStatus(v as PlanFeatureStatus)}
        >
          <SelectTrigger
            aria-label="New feature status"
            className="h-10 w-[130px] rounded-xl"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="current">Current</SelectItem>
            <SelectItem value="upcoming">Upcoming</SelectItem>
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="outline"
          className="rounded-xl"
          disabled={!newName.trim() || createFeature.isPending}
          onClick={add}
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Add
        </Button>
      </div>
    </div>
  );
}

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
  const values = form.watch();
  const showMonthly = values.offered !== "annual";
  const showAnnual = values.offered !== "monthly";
  const needsReason = pricesChanged(
    plan,
    values,
  );
  const saving = create.isPending || update.isPending || activate.isPending || deactivate.isPending;

  const save = async (v: Values) => {
    if (pricesChanged(
      plan,
      v,
    ) && !v.reason) {
      form.setError(
        "reason",
        { message: "Give a reason for the price change." },
      );
      return;
    }
    const body: CreatePlanBody = {
      name: v.name,
      description: v.description,
      components: v.components,
      ...pricesOf(v),
      ...(v.offered !== "annual" ? { monthlyValidityDays: Number(v.monthlyValidity) } : {}),
      ...(v.offered !== "monthly" ? { validityDays: Number(v.annualValidity) } : {}),
    };
    try {
      if (plan) {
        await update.mutateAsync({
          code: plan.code,
          data: {
            ...body,
            ...(v.reason ? { reason: v.reason } : {}),
          },
        });
        if ((v.status === "active") !== plan.isActive)
          await (v.status === "active" ? activate : deactivate).mutateAsync({ code: plan.code });
      }
      else {
        await create.mutateAsync({
          data: {
            ...body,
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

  const field = (name: "monthlyPrice" | "monthlyValidity" | "annualPrice" | "renewalPrice" | "annualValidity", label: string, placeholder?: string) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field: f }) => (
        <FormItem>
          <FormLabel className="text-xs text-muted-foreground">{label}</FormLabel>
          <FormControl>
            <Input
              {...f}
              inputMode="numeric"
              placeholder={placeholder}
              className="rounded-xl"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Form {...form}>
      <form
        className="space-y-5"
        onSubmit={form.handleSubmit(save)}
      >
        <Section title="Details">
          <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
            <FormField
              control={form.control}
              name="name"
              render={({ field: f }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground">Plan name</FormLabel>
                  <FormControl>
                    <Input
                      {...f}
                      placeholder="e.g. Fleet Management Subscription"
                      className="rounded-xl"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="status"
              render={({ field: f }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground">Status</FormLabel>
                  <Select
                    value={f.value}
                    onValueChange={f.onChange}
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
                  </Select>
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="description"
            render={({ field: f }) => (
              <FormItem>
                <FormLabel className="text-xs text-muted-foreground">Description</FormLabel>
                <FormControl>
                  <Input
                    {...f}
                    placeholder="e.g. Tracking device, platform licence, SIM and data connectivity, per device"
                    className="rounded-xl"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </Section>

        <Section
          title="Billing"
          hint="Prices are per device, in naira."
        >
          <FormField
            control={form.control}
            name="offered"
            render={({ field: f }) => (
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
                    onClick={() => f.onChange(o.value)}
                    className={cn(
                      "rounded-xl",
                      f.value === o.value && "border-primary bg-primary/10 text-foreground",
                    )}
                  >
                    {o.label}
                  </Button>
                ))}
              </div>
            )}
          />
          {showMonthly && (
            <div className="rounded-xl border border-border/60 p-4">
              <p className="mb-3 text-sm font-medium">Monthly</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {field(
                  "monthlyPrice",
                  "Price per month",
                  "0",
                )}
                {field(
                  "monthlyValidity",
                  "Days covered",
                )}
              </div>
            </div>
          )}
          {showAnnual && (
            <div className="rounded-xl border border-border/60 p-4">
              <p className="mb-3 text-sm font-medium">Annual</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {field(
                  "annualPrice",
                  "First-year price",
                  "0",
                )}
                {field(
                  "renewalPrice",
                  "Renewal price (year 2 on)",
                  "0",
                )}
                {field(
                  "annualValidity",
                  "Days covered",
                )}
              </div>
            </div>
          )}
          {needsReason && (
            <FormField
              control={form.control}
              name="reason"
              render={({ field: f }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground">Reason for price change</FormLabel>
                  <FormControl>
                    <Input
                      {...f}
                      placeholder="Recorded in the price history"
                      className="rounded-xl"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </Section>

        <Section
          title="Features"
          hint="Pick what the plan includes. The same features apply to every billing cycle."
        >
          <FormField
            control={form.control}
            name="components"
            render={({ field: f }) => (
              <FeaturePicker
                value={f.value}
                onChange={f.onChange}
              />
            )}
          />
        </Section>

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
            {plan ? "Save changes" : "Add plan"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

/** Add or edit a plan in one go: details, the cycles it sells on with their prices, and its features. */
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
          <DialogDescription>One plan, one set of features. Choose the billing cycles it sells on and set a price for each.</DialogDescription>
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
