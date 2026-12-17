import type {
  PlanView,
  UpdatePlanBody,
} from "@truckmoov/api/billing";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useActivateBillingPlan,
  useCreateBillingPlan,
  useDeactivateBillingPlan,
  usePlanFeatures,
  useUpdateBillingPlan,
} from "@truckmoov/api/billing";
import {
  BellRing,
  CalendarClock,
  Check,
  CirclePlus,
  Coins,
  Info,
  Percent,
  RefreshCw,
  TimerReset,
  Wifi,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import {
  formatIsoDateTime,
  formatNgn,
  NO_ENDPOINT,
} from "@/components/platform/billing/billingFormat";
import { PlanStatusBadge } from "@/components/platform/billing/billingUi";
import {
  billingCyclesLabel,
  cyclePriceText,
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/shadcn/form";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Textarea } from "@/components/shadcn/textarea";
import { cn } from "@/lib/utils";
import { useConfirmAction } from "@/shared/hooks/useConfirmAction";

/** The design's note on View and on the Edit review step (not on Add). */
const SEPARATE_PRICING_NOTE = "Device and installation prices are configured separately under Device & Service Pricing. The first payment combines the one-time device price with the selected subscription price; installation is charged separately.";

function SeparatePricingNote() {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border/60 bg-muted/30 p-3">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <p className="text-sm text-muted-foreground">{SEPARATE_PRICING_NOTE}</p>
    </div>
  );
}

function PlanFact({
  icon: Icon, label, value,
}: {
  icon: LucideIcon; label: string; value: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border/60 p-4">
      <p className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </p>
      <p className="mt-1.5 text-base font-semibold">{value}</p>
    </div>
  );
}

function FeatureList({ features }: { features: string[] }) {
  return (
    <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
      {features.map(feature => (
        <li
          key={feature}
          className="flex items-start gap-2 break-words text-sm text-muted-foreground"
        >
          <Check
            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          {" "}
          {feature}
        </li>
      ))}
    </ul>
  );
}

/** View: everything the editor saves; settings the API doesn't store yet show "-". */
export function SubscriptionPlanDetailsDialog({
  plan, onClose,
}: {
  plan: PlanView | null; onClose: () => void;
}) {
  return (
    <Dialog
      open={!!plan}
      onOpenChange={o => !o && onClose()}
    >
      <DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto rounded-2xl">
        {plan && (
          <>
            <DialogHeader>
              <div className="flex flex-wrap items-start justify-between gap-3 pr-6">
                <div>
                  <DialogTitle className="text-xl">{plan.name}</DialogTitle>
                  <DialogDescription>{plan.description || "Subscription plan details"}</DialogDescription>
                </div>
                <PlanStatusBadge isActive={plan.isActive} />
              </div>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <PlanFact
                  icon={Coins}
                  label={`Monthly price (${plan.monthlyValidityDays} days)`}
                  value={cyclePriceText(
                    plan,
                    "monthly",
                  )}
                />
                <PlanFact
                  icon={Coins}
                  label={`Annual price (${plan.validityDays} days)`}
                  value={cyclePriceText(
                    plan,
                    "annual",
                  )}
                />
                <PlanFact
                  icon={CalendarClock}
                  label="Billing cycles"
                  value={billingCyclesLabel(plan)}
                />
                {/* ponytail: PlanView has no annual discount, included monthly data or data top-up setting. */}
                <PlanFact
                  icon={Percent}
                  label="Annual discount"
                  value={NO_ENDPOINT}
                />
                <PlanFact
                  icon={Wifi}
                  label="Included monthly data"
                  value={NO_ENDPOINT}
                />
                <PlanFact
                  icon={CirclePlus}
                  label="Optional data bundle top-up"
                  value={NO_ENDPOINT}
                />
              </div>
              <section
                className="space-y-2"
                data-testid="plan-service-rules"
              >
                <h3 className="text-sm font-medium">Service rules</h3>
                {/* ponytail: PlanView has no grace period, auto-renewal or reminder interval. */}
                <div className="grid gap-3 sm:grid-cols-3">
                  <PlanFact
                    icon={TimerReset}
                    label="Grace period"
                    value={NO_ENDPOINT}
                  />
                  <PlanFact
                    icon={RefreshCw}
                    label="Auto-renewal"
                    value={NO_ENDPOINT}
                  />
                  <PlanFact
                    icon={BellRing}
                    label="Renewal reminders"
                    value={NO_ENDPOINT}
                  />
                </div>
              </section>
              <section className="space-y-2">
                <h3 className="text-sm font-medium">{`Features (${plan.components.length})`}</h3>
                {plan.components.length === 0
                  ? <p className="text-sm text-muted-foreground">-</p>
                  : <FeatureList features={plan.components} />}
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
              <SeparatePricingNote />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Editor ───────────────────────────────────────────────────────────────────

const STATUS_LABEL = {
  active: "Active",
  inactive: "Inactive",
  draft: "Draft",
} as const;

const positive = (v: string) => v.trim() !== "" && Number.isFinite(Number(v)) && Number(v) > 0;

const schema = z.object({
  name: z.string().trim().min(
    1,
    "Give the plan a name.",
  ).max(
    120,
    "Keep the plan name to 120 characters.",
  ),
  description: z.string().trim().max(
    255,
    "Keep the description to 255 characters.",
  ),
  status: z.enum([
    "active",
    "inactive",
    "draft",
  ]),
  hasMonthly: z.boolean(),
  hasAnnual: z.boolean(),
  monthly: z.string(),
  annual: z.string(),
  features: z.array(z.string()).min(
    1,
    "Tick at least one feature.",
  ),
}).superRefine((v, ctx) => {
  if (!v.hasMonthly && !v.hasAnnual) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom, path: ["hasMonthly"], message: "Enable at least one billing cycle.",
    });
  }
  if (v.hasMonthly && !positive(v.monthly)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom, path: ["monthly"], message: "Enter a monthly price greater than zero.",
    });
  }
  if (v.hasAnnual && !positive(v.annual)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom, path: ["annual"], message: "Enter an annual price greater than zero.",
    });
  }
});
type Values = z.infer<typeof schema>;
type Field = keyof Values;

const STEPS: {
  key: string; label: string; hint: string; fields: Field[];
}[] = [
  {
    key: "general", label: "General", hint: "Name, description and status.", fields: [
      "name",
      "description",
      "status",
    ],
  },
  {
    key: "pricing", label: "Pricing & billing", hint: "Billing cycles, their prices and the data the plan includes.", fields: [
      "hasMonthly",
      "hasAnnual",
      "monthly",
      "annual",
    ],
  },
  {
    key: "features", label: "Features", hint: "Tick the services this plan includes.", fields: ["features"],
  },
  {
    key: "rules", label: "Service rules", hint: "Grace period, auto-renewal and renewal reminders for this plan.", fields: [],
  },
  {
    key: "preview", label: "Review", hint: "Check what you entered, then save.", fields: [],
  },
];

function defaultsOf(plan: PlanView | null): Values {
  return {
    name: plan?.name ?? "",
    description: plan?.description ?? "",
    status: plan && !plan.isActive ? "inactive" : "active",
    hasMonthly: !plan || plan.perDeviceMonthlyNgn != null,
    hasAnnual: !plan || plan.perDeviceYear1Ngn != null,
    monthly: plan?.perDeviceMonthlyNgn == null ? "" : String(plan.perDeviceMonthlyNgn),
    annual: plan?.perDeviceYear1Ngn == null ? "" : String(plan.perDeviceYear1Ngn),
    features: plan?.components ?? [],
  };
}

/** Saving against 12 monthly payments, to one decimal place; null when either price is missing. */
function annualSaving(monthly: number, annual: number) {
  return monthly > 0 && annual > 0 ? Math.round((1 - annual / (monthly * 12)) * 1000) / 10 : null;
}

export const PLAN_FORM_ID = "subscription-plan-form";

const ERROR_CLASS = "text-xs font-medium";
const BOX = "space-y-1.5 rounded-xl border border-border p-4";

/** A disabled control the design shows but the API can't store yet. */
function UnsupportedNumber({
  id, label, help, labelClassName = "text-sm text-muted-foreground",
}: {
  id: string; label: string; help?: string; labelClassName?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label
        htmlFor={id}
        className={labelClassName}
      >
        {label}
      </Label>
      <Input
        id={id}
        type="number"
        placeholder={NO_ENDPOINT}
        disabled
        className="rounded-xl"
      />
      {help && <p className="text-xs text-muted-foreground">{help}</p>}
    </div>
  );
}

function UnsupportedCheckbox({
  id, label, className = "text-sm font-medium",
}: {
  id: string; label: string; className?: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <Checkbox
        id={id}
        checked={false}
        disabled
      />
      <Label
        htmlFor={id}
        className={cn(
          "cursor-pointer",
          className,
        )}
      >
        {label}
      </Label>
    </div>
  );
}

function PlanEditor({
  plan, onClose,
}: {
  plan: PlanView | null; onClose: () => void;
}) {
  const create = useCreateBillingPlan();
  const update = useUpdateBillingPlan();
  const activate = useActivateBillingPlan();
  const deactivate = useDeactivateBillingPlan();
  const catalogue = usePlanFeatures();
  const {
    confirm, confirmDialog,
  } = useConfirmAction();
  const [
    step,
    setStep,
  ] = useState(0);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: defaultsOf(plan),
  });
  const values = form.watch();
  const { errors } = form.formState;
  const current = STEPS[step];
  const last = step === STEPS.length - 1;
  const saving = create.isPending || update.isPending || activate.isPending || deactivate.isPending;
  const saved = annualSaving(
    values.hasMonthly ? Number(values.monthly) : 0,
    values.hasAnnual ? Number(values.annual) : 0,
  );
  const monthlyDays = plan?.monthlyValidityDays ?? 30;
  const annualDays = plan?.validityDays ?? 365;

  // ponytail: PlanFeature has no category, so the catalogue is one group; features a plan lists that
  // aren't in the catalogue sit under the design's "Additional features" heading.
  const catalogueNames = [...(catalogue.data?.data.features ?? [])]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(f => f.name);
  const additional = values.features.filter(f => !catalogueNames.includes(f));
  const groups = [
    {
      category: "Features", features: catalogueNames,
    },
    {
      category: "Additional features", features: additional,
    },
  ].filter(g => g.features.length > 0);

  const stepHasErrors = (index: number) => STEPS[index].fields.some(f => errors[f]);

  /** Moving forward checks every earlier step and stops at the first with a problem. */
  const goTo = async (target: number) => {
    if (target <= step) {
      setStep(target);
      return;
    }
    for (let i = 0; i < target; i++) {
      if (STEPS[i].fields.length > 0 && !(await form.trigger(STEPS[i].fields))) {
        setStep(i);
        return;
      }
    }
    setStep(target);
  };

  const requestClose = () => {
    if (!form.formState.isDirty) {
      onClose();
      return;
    }
    confirm({
      title: "Discard your changes to this plan?",
      confirmLabel: "Discard changes",
      onConfirm: onClose,
    });
  };

  const save = async (v: Values) => {
    const name = v.name.trim();
    const monthly = v.hasMonthly ? Number(v.monthly) : null;
    const annual = v.hasAnnual ? Number(v.annual) : null;
    const base = {
      name,
      description: v.description.trim(),
      components: v.features,
      perDeviceMonthlyNgn: monthly,
      perDeviceYear1Ngn: annual,
    };
    try {
      if (plan) {
        const data: UpdatePlanBody = { ...base };
        // The design has no renewal price: turning annual off clears it, turning it on renews at the annual price.
        if (annual == null)
          data.perDeviceRenewalNgn = null;
        else if (plan.perDeviceRenewalNgn == null)
          data.perDeviceRenewalNgn = annual;
        await update.mutateAsync({
          code: plan.code, data,
        });
        if ((v.status === "active") !== plan.isActive)
          await (v.status === "active" ? activate : deactivate).mutateAsync({ code: plan.code });
      }
      else {
        await create.mutateAsync({
          data: {
            ...base,
            perDeviceRenewalNgn: annual,
            isActive: v.status === "active",
          },
        });
      }
      toast.success(plan ? `${name} updated` : `${name} added to the subscription plans`);
      onClose();
    }
    catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save the subscription plan");
    }
  };

  const onInvalid = () => {
    const first = STEPS.findIndex(s => s.fields.some(f => form.getFieldState(f).invalid));
    if (first >= 0)
      setStep(first);
  };

  const cycleCard = ({
    id, label, priceLabel, enabled, price, note, children,
  }: {
    id: string; label: string; priceLabel: string; enabled: "hasMonthly" | "hasAnnual"; price: "monthly" | "annual"; note: string; children?: ReactNode;
  }) => (
    <div className="rounded-xl border border-border p-4">
      <FormField
        control={form.control}
        name={enabled}
        render={({ field }) => (
          <FormItem className="flex items-center gap-2.5 space-y-0">
            <FormControl>
              <Checkbox
                id={`${id}-on`}
                checked={field.value}
                onCheckedChange={c => field.onChange(c === true)}
              />
            </FormControl>
            <Label
              htmlFor={`${id}-on`}
              className="cursor-pointer text-sm font-semibold"
            >
              {label}
            </Label>
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name={price}
        render={({ field }) => (
          <FormItem className="mt-3 space-y-1.5">
            <FormLabel
              required={values[enabled]}
              className="text-sm text-muted-foreground"
            >
              {priceLabel}
            </FormLabel>
            <FormControl>
              <Input
                {...field}
                type="number"
                min={0}
                disabled={!values[enabled]}
                placeholder="0"
                className="rounded-xl"
              />
            </FormControl>
            <p className="text-xs text-muted-foreground">{note}</p>
            <FormMessage className={ERROR_CLASS} />
            {children}
          </FormItem>
        )}
      />
    </div>
  );

  return (
    <Dialog
      open
      onOpenChange={o => !o && requestClose()}
    >
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle>{plan ? "Edit Subscription Plan" : "Add Subscription Plan"}</DialogTitle>
          <DialogDescription>{current.hint}</DialogDescription>
        </DialogHeader>
        <ol
          aria-label="Plan editor steps"
          className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-3"
        >
          {STEPS.map((s, i) => {
            const done = i < step && !stepHasErrors(i);
            return (
              <li
                key={s.key}
                className="flex min-w-0 flex-1 items-start gap-2 sm:items-center"
              >
                <button
                  type="button"
                  onClick={() => void goTo(i)}
                  aria-current={i === step ? "step" : undefined}
                  className="flex min-w-0 flex-col items-start gap-2 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-center"
                >
                  <span className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors",
                    done && "bg-success text-success-foreground",
                    i === step && "bg-primary text-primary-foreground ring-4 ring-primary/15",
                    i !== step && !done && "bg-muted text-muted-foreground",
                  )}
                  >
                    {done
                      ? (
                          <Check
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        )
                      : String(i + 1).padStart(
                          2,
                          "0",
                        )}
                  </span>
                  <span className={cn(
                    "text-[10px] font-medium leading-tight sm:text-xs",
                    i === step ? "text-foreground" : "text-muted-foreground",
                  )}
                  >
                    {s.label}
                  </span>
                </button>
                {i < STEPS.length - 1 && (
                  <span
                    className="hidden h-px flex-1 bg-border sm:block"
                    aria-hidden
                  />
                )}
              </li>
            );
          })}
        </ol>

        <Form {...form}>
          <form
            id={PLAN_FORM_ID}
            onSubmit={(e) => {
              e.preventDefault();
              // Enter on an earlier step moves on instead of saving.
              if (last) {
                void form.handleSubmit(
                  save,
                  onInvalid,
                )();
              }
              else {
                void goTo(step + 1);
              }
            }}
          >
            <div className="min-h-[18rem] space-y-4">
              {current.key === "general" && (
                <>
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem className="space-y-1.5">
                        <FormLabel required>Plan name</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder="e.g. M2M Standard"
                            className="rounded-xl"
                          />
                        </FormControl>
                        <FormMessage className={ERROR_CLASS} />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem className="space-y-1.5">
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            rows={4}
                            placeholder="A short description of the plan"
                            className="min-h-28 resize-y rounded-xl"
                          />
                        </FormControl>
                        <FormMessage className={ERROR_CLASS} />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem className="space-y-1.5">
                        <FormLabel>Status</FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <FormControl>
                            <SelectTrigger className="rounded-xl">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="inactive">Inactive</SelectItem>
                            {/* ponytail: needs a draft plan status on PlanView / CreatePlanBody. */}
                            <SelectItem
                              value="draft"
                              disabled
                            >
                              Draft
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />
                </>
              )}

              {current.key === "pricing" && (
                <>
                  {errors.hasMonthly && (
                    <p
                      role="alert"
                      className="text-xs font-medium text-destructive"
                    >
                      {errors.hasMonthly.message}
                    </p>
                  )}
                  {cycleCard({
                    id: "plan-monthly",
                    label: "Enable monthly subscription",
                    priceLabel: "Monthly recurring price (₦)",
                    enabled: "hasMonthly",
                    price: "monthly",
                    note: `Valid for ${monthlyDays} days.`,
                  })}
                  {cycleCard({
                    id: "plan-annual",
                    label: "Enable annual subscription",
                    priceLabel: "Annual price (₦)",
                    enabled: "hasAnnual",
                    price: "annual",
                    note: saved !== null && saved > 0
                      ? `Valid for ${annualDays} days. Saves ${saved}% against 12 monthly payments.`
                      : `Valid for ${annualDays} days.`,
                    children: (
                      // ponytail: needs an annual discount (enabled flag and percent) on PlanView / CreatePlanBody / UpdatePlanBody.
                      <div className="space-y-2 border-t border-border/60 pt-3">
                        <UnsupportedCheckbox
                          id="plan-annual-discount-on"
                          label="Include an annual discount"
                        />
                        <UnsupportedNumber
                          id="plan-annual-discount"
                          label="Annual discount (%)"
                          help="Turn this on to record a discount for the annual plan."
                        />
                      </div>
                    ),
                  })}
                  {/* ponytail: needs includedDataMb and allowDataTopUp on PlanView / CreatePlanBody / UpdatePlanBody. */}
                  <div className="space-y-3 rounded-xl border border-border p-4">
                    <h3 className="text-sm font-semibold text-foreground">Connectivity allocation</h3>
                    <UnsupportedNumber
                      id="plan-data"
                      label="Included monthly data (MB)"
                    />
                    <UnsupportedCheckbox
                      id="plan-topup"
                      label="Allow optional data bundle top-up"
                    />
                  </div>
                </>
              )}

              {current.key === "features" && (
                <FormField
                  control={form.control}
                  name="features"
                  render={({ field }) => (
                    <FormItem className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm text-muted-foreground">The same features apply to every billing cycle.</p>
                        <span className="shrink-0 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-foreground">
                          {`${field.value.length} selected`}
                        </span>
                      </div>
                      <FormMessage className={ERROR_CLASS} />
                      {catalogue.isLoading && <Skeleton className="h-40 w-full rounded-xl" />}
                      {catalogue.isError && (
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
                          <p className="font-medium text-destructive">Couldn't load the feature catalogue</p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void catalogue.refetch()}
                          >
                            Try again
                          </Button>
                        </div>
                      )}
                      {groups.map(group => (
                        <fieldset
                          key={group.category}
                          className="rounded-xl border border-border p-4"
                        >
                          <legend className="px-1 text-sm font-semibold text-foreground">{group.category}</legend>
                          <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                            {group.features.map((name) => {
                              const id = `plan-feature-${name.replace(
                                /\W+/g,
                                "-",
                              ).toLowerCase()}`;
                              return (
                                <div
                                  key={name}
                                  className="flex items-start gap-2.5"
                                >
                                  <Checkbox
                                    id={id}
                                    className="mt-0.5"
                                    checked={field.value.includes(name)}
                                    onCheckedChange={c => field.onChange(c === true
                                      ? [
                                          ...field.value,
                                          name,
                                        ]
                                      : field.value.filter(f => f !== name))}
                                  />
                                  <Label
                                    htmlFor={id}
                                    className="cursor-pointer text-sm font-normal leading-5"
                                  >
                                    {name}
                                  </Label>
                                </div>
                              );
                            })}
                          </div>
                        </fieldset>
                      ))}
                      <p className="text-xs text-muted-foreground">New features are added in the Feature Catalogue.</p>
                    </FormItem>
                  )}
                />
              )}

              {current.key === "rules" && (
                // ponytail: needs gracePeriodDays, allowAutoRenewal and reminderIntervalDays per plan on PlanView / CreatePlanBody / UpdatePlanBody.
                <>
                  <div className={BOX}>
                    <UnsupportedNumber
                      id="plan-grace"
                      label="Grace period (days)"
                      labelClassName="text-sm font-semibold"
                      help="How long customers keep service after the plan expires, for example 7 or 14 days."
                    />
                  </div>
                  <div className={BOX}>
                    <UnsupportedCheckbox
                      id="plan-auto-renew"
                      label="Allow auto-renewal"
                      className="text-sm font-semibold"
                    />
                    <p className="text-xs text-muted-foreground">Customers on this plan can choose to turn on auto-renewal from their Billing page.</p>
                  </div>
                  <div className={BOX}>
                    <UnsupportedNumber
                      id="plan-reminder"
                      label="Renewal reminder interval (days)"
                      labelClassName="text-sm font-semibold"
                      help="How often a renewal reminder is sent, for example every 3 days."
                    />
                  </div>
                </>
              )}

              {current.key === "preview" && (
                <>
                  <div
                    data-testid="plan-preview"
                    className="rounded-2xl border border-primary/40 bg-card p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-lg font-semibold text-foreground">{values.name.trim() || "Untitled plan"}</h3>
                        {values.description.trim() && <p className="mt-0.5 text-sm text-muted-foreground">{values.description.trim()}</p>}
                      </div>
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">{STATUS_LABEL[values.status]}</span>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {values.hasMonthly && (
                        <div className="rounded-xl border border-border p-3">
                          <p className="text-xs uppercase tracking-wide text-muted-foreground">Monthly</p>
                          <p className="mt-1 truncate text-xl font-bold text-foreground">{formatNgn(Number(values.monthly) || 0)}</p>
                          <p className="text-xs text-muted-foreground">per month</p>
                        </div>
                      )}
                      {values.hasAnnual && (
                        <div className="rounded-xl border border-border p-3">
                          <p className="text-xs uppercase tracking-wide text-muted-foreground">Annual</p>
                          <p className="mt-1 truncate text-xl font-bold text-foreground">{formatNgn(Number(values.annual) || 0)}</p>
                          <p className="text-xs text-muted-foreground">per year</p>
                        </div>
                      )}
                    </div>
                    {/* ponytail: grace period, auto-renewal, reminders and included data aren't stored by the API yet. */}
                    <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                      {[
                        "Grace period",
                        "Auto-renewal",
                        "Renewal reminders",
                        "Included monthly data",
                      ].map(label => (
                        <div key={label}>
                          <dt className="text-xs text-muted-foreground">{label}</dt>
                          <dd className="font-medium text-foreground">{NO_ENDPOINT}</dd>
                        </div>
                      ))}
                    </dl>
                    <p className="mt-4 text-sm font-semibold text-foreground">What’s included</p>
                    <div className="mt-2">
                      <FeatureList features={values.features} />
                    </div>
                  </div>
                  {plan && <SeparatePricingNote />}
                </>
              )}
            </div>

            <DialogFooter className="mt-4 gap-2 sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                className="rounded-xl"
                onClick={requestClose}
              >
                Discard changes
              </Button>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                {step > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => setStep(step - 1)}
                  >
                    Back
                  </Button>
                )}
                {last
                  ? (
                      <Button
                        type="submit"
                        className="rounded-xl"
                        loading={saving}
                      >
                        {plan ? "Save changes" : "Add plan"}
                      </Button>
                    )
                  : (
                      <Button
                        type="button"
                        className="rounded-xl"
                        onClick={() => void goTo(step + 1)}
                      >
                        Next
                      </Button>
                    )}
              </div>
            </DialogFooter>
          </form>
        </Form>
        {confirmDialog}
      </DialogContent>
    </Dialog>
  );
}

/** One five-step editor for Add and Edit: General, Pricing & billing, Features, Service rules, Review. */
export function SubscriptionPlanEditorDialog({
  open, plan, onClose,
}: {
  open: boolean; plan: PlanView | null; onClose: () => void;
}) {
  if (!open)
    return null;
  return (
    <PlanEditor
      key={plan?.code ?? "new"}
      plan={plan}
      onClose={onClose}
    />
  );
}
