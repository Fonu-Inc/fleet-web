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
import {
  useEffect, useState,
} from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import {
  formatIsoDateTime,
  formatNgn,
  PRICE_CHANGE_REASON,
} from "@/components/platform/billing/billingFormat";
import { PlanStatusBadge } from "@/components/platform/billing/billingUi";
import {
  annualFromMonthly,
  billingCyclesLabel,
  cyclePriceText,
  discountedAnnualNgn,
  featureCategories,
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
import { EVEN_WITH_FIELD_ERRORS } from "@/lib/zodChecks";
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

const NOT_SET = "Not set";

const settingText = {
  discount: (v: number | null) => (v == null ? NOT_SET : `${v}%`),
  data: (v: number | null) => (v == null ? NOT_SET : `${v.toLocaleString("en-NG")} MB`),
  days: (v: number | null) => (v == null ? NOT_SET : `${v} ${v === 1 ? "day" : "days"}`),
  reminder: (v: number | null) => (v == null ? NOT_SET : `Every ${v} ${v === 1 ? "day" : "days"}`),
  allowed: (v: boolean) => (v ? "Allowed" : "Not allowed"),
};

/** View: everything the editor saves. */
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
                <PlanStatusBadge plan={plan} />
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
                <PlanFact
                  icon={Percent}
                  label="Annual discount"
                  value={settingText.discount(plan.annualDiscountPercent)}
                />
                <PlanFact
                  icon={Wifi}
                  label="Included monthly data"
                  value={settingText.data(plan.includedDataMb)}
                />
                <PlanFact
                  icon={CirclePlus}
                  label="Optional data bundle top-up"
                  value={settingText.allowed(plan.allowDataTopUp)}
                />
              </div>
              <section
                className="space-y-2"
                data-testid="plan-service-rules"
              >
                <h3 className="text-sm font-medium">Service rules</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <PlanFact
                    icon={TimerReset}
                    label="Grace period"
                    value={settingText.days(plan.gracePeriodDays)}
                  />
                  <PlanFact
                    icon={RefreshCw}
                    label="Auto-renewal"
                    value={settingText.allowed(plan.allowAutoRenewal)}
                  />
                  <PlanFact
                    icon={BellRing}
                    label="Renewal reminders"
                    value={settingText.reminder(plan.reminderIntervalDays)}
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

const AMOUNT = /^\d+(?:\.\d{1,2})?$/;
const positive = (v: string) => /^\d+$/.test(v.trim()) && Number(v) > 0;
const wholeOrEmpty = (v: string, max: number) => v.trim() === "" || (/^\d+$/.test(v.trim()) && Number(v) <= max);
const numberOrNull = (v: string) => (v.trim() === "" ? null : Number(v));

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
  hasDiscount: z.boolean(),
  discount: z.string(),
  dataMb: z.string().refine(
    v => wholeOrEmpty(
      v,
      10_000_000,
    ),
    "Enter whole megabytes, or leave it empty.",
  ),
  allowTopUp: z.boolean(),
  graceDays: z.string().refine(
    v => wholeOrEmpty(
      v,
      365,
    ),
    "Enter 0 to 365 days, or leave it empty.",
  ),
  allowAutoRenewal: z.boolean(),
  reminderDays: z.string().refine(
    v => wholeOrEmpty(
      v,
      365,
    ) && v.trim() !== "0",
    "Enter 1 to 365 days, or leave it empty.",
  ),
}).superRefine(
  (v, ctx) => {
    const discount = Number(v.discount);
    if (v.hasDiscount && !(AMOUNT.test(v.discount.trim()) && discount > 0 && discount < 100)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom, path: ["discount"], message: "Enter a discount above 0 and below 100.",
      });
    }
    if (!v.hasMonthly && !v.hasAnnual) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom, path: ["hasMonthly"], message: "Enable at least one billing cycle.",
      });
    }
    if (v.hasMonthly && !positive(v.monthly)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom, path: ["monthly"], message: "Enter a whole-naira monthly price greater than zero.",
      });
    }
    if (v.hasAnnual && !positive(v.annual)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom, path: ["annual"], message: "Enter a whole-naira annual price greater than zero.",
      });
    }
  },
  EVEN_WITH_FIELD_ERRORS,
);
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
      "discount",
      "dataMb",
    ],
  },
  {
    key: "features", label: "Features", hint: "Tick the services this plan includes.", fields: ["features"],
  },
  {
    key: "rules", label: "Service rules", hint: "Grace period, auto-renewal and renewal reminders for this plan.", fields: [
      "graceDays",
      "reminderDays",
    ],
  },
  {
    key: "preview", label: "Review", hint: "Check what you entered, then save.", fields: [],
  },
];

function defaultsOf(plan: PlanView | null): Values {
  return {
    name: plan?.name ?? "",
    description: plan?.description ?? "",
    status: plan?.isDraft ? "draft" : plan && !plan.isActive ? "inactive" : "active",
    hasMonthly: !plan || plan.perDeviceMonthlyNgn != null,
    hasAnnual: !plan || plan.perDeviceYear1Ngn != null,
    monthly: plan?.perDeviceMonthlyNgn == null ? "" : String(plan.perDeviceMonthlyNgn),
    annual: plan?.perDeviceYear1Ngn == null ? "" : String(plan.perDeviceYear1Ngn),
    features: plan?.components ?? [],
    hasDiscount: plan?.annualDiscountPercent != null,
    discount: plan?.annualDiscountPercent == null ? "" : String(plan.annualDiscountPercent),
    dataMb: plan?.includedDataMb == null ? "" : String(plan.includedDataMb),
    allowTopUp: plan?.allowDataTopUp ?? false,
    graceDays: plan?.gracePeriodDays == null ? "" : String(plan.gracePeriodDays),
    allowAutoRenewal: plan?.allowAutoRenewal ?? true,
    reminderDays: plan?.reminderIntervalDays == null ? "" : String(plan.reminderIntervalDays),
  };
}

/** Saving against 12 monthly payments, to one decimal place; null when either price is missing. */

export const PLAN_FORM_ID = "subscription-plan-form";

const ERROR_CLASS = "text-xs font-medium";
const BOX = "space-y-1.5 rounded-xl border border-border p-4";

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
  const bothCycles = values.hasMonthly && values.hasAnnual;
  const discountPercent = values.hasAnnual && values.hasDiscount ? Number(values.discount) : 0;
  const discountValid = discountPercent > 0 && discountPercent < 100;
  const annualNgn = Number(values.annual) || 0;
  const payableAnnualNgn = discountedAnnualNgn(
    annualNgn,
    discountValid ? discountPercent : null,
  );

  // Sold on both cycles: the annual price is twelve monthly payments; the discount comes off it at payment.
  useEffect(
    () => {
      if (!bothCycles || !positive(values.monthly))
        return;
      const next = String(annualFromMonthly(Number(values.monthly)));
      if (form.getValues("annual") !== next) {
        form.setValue(
          "annual",
          next,
          {
            shouldDirty: true, shouldValidate: true,
          },
        );
      }
    },
    [
      bothCycles,
      values.monthly,
      form,
    ],
  );
  const monthlyDays = plan?.monthlyValidityDays ?? 30;
  const annualDays = plan?.validityDays ?? 365;

  // Active features by category, plus whatever the plan already lists so saving never drops it.
  const catalogueFeatures = [...(catalogue.data?.data.features ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  const offered = catalogueFeatures.filter(f => f.isActive || values.features.includes(f.name));
  const additional = values.features.filter(f => !catalogueFeatures.some(c => c.name === f));
  const groups = [
    ...featureCategories(offered).map(category => ({
      category, features: offered.filter(f => f.category === category).map(f => f.name),
    })),
    {
      category: "Other features", features: offered.filter(f => !f.category).map(f => f.name),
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
      isDraft: v.status === "draft",
      // Un-ticking the discount clears it without touching the annual price.
      annualDiscountPercent: v.hasAnnual && v.hasDiscount ? Number(v.discount) : null,
      includedDataMb: numberOrNull(v.dataMb),
      allowDataTopUp: v.allowTopUp,
      gracePeriodDays: numberOrNull(v.graceDays),
      allowAutoRenewal: v.allowAutoRenewal,
      reminderIntervalDays: numberOrNull(v.reminderDays),
    };
    try {
      if (plan) {
        const data: UpdatePlanBody = {
          ...base, reason: PRICE_CHANGE_REASON,
        };
        // The design has no renewal price: turning annual off clears it, turning it on renews at the annual price.
        if (annual == null)
          data.perDeviceRenewalNgn = null;
        else if (plan.perDeviceRenewalNgn == null)
          data.perDeviceRenewalNgn = annual;
        await update.mutateAsync({
          code: plan.code, data,
        });
        if (v.status !== "draft" && (v.status === "active") !== plan.isActive)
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

  const numberField = ({
    id, name, label, help, labelClassName = "text-sm text-muted-foreground", disabled = false,
  }: {
    id: string; name: "discount" | "dataMb" | "graceDays" | "reminderDays"; label: string; help?: string; labelClassName?: string; disabled?: boolean;
  }) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="space-y-1.5">
          <FormLabel
            htmlFor={id}
            className={labelClassName}
          >
            {label}
          </FormLabel>
          <FormControl>
            <Input
              {...field}
              id={id}
              type="text"
              inputMode={name === "discount" ? "decimal" : "numeric"}
              autoComplete="off"
              disabled={disabled}
              className="rounded-xl"
            />
          </FormControl>
          {help && <p className="text-xs text-muted-foreground">{help}</p>}
          <FormMessage className={ERROR_CLASS} />
        </FormItem>
      )}
    />
  );

  const checkField = ({
    id, name, label, className = "text-sm font-medium", disabled = false,
  }: {
    id: string; name: "hasDiscount" | "allowTopUp" | "allowAutoRenewal"; label: string; className?: string; disabled?: boolean;
  }) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex items-center gap-2.5 space-y-0">
          <FormControl>
            <Checkbox
              id={id}
              checked={field.value}
              disabled={disabled}
              onCheckedChange={c => field.onChange(c === true)}
            />
          </FormControl>
          <Label
            htmlFor={id}
            className={cn(
              "cursor-pointer",
              className,
            )}
          >
            {label}
          </Label>
        </FormItem>
      )}
    />
  );

  const cycleCard = ({
    id, label, priceLabel, enabled, price, note, readOnly = false, children,
  }: {
    id: string; label: string; priceLabel: string; enabled: "hasMonthly" | "hasAnnual"; price: "monthly" | "annual"; note: string; readOnly?: boolean; children?: ReactNode;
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
                type="text"
                inputMode="numeric"
                autoComplete="off"
                disabled={!values[enabled]}
                readOnly={readOnly}
                placeholder="0"
                className={cn(
                  "rounded-xl",
                  readOnly && "bg-muted/40",
                )}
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
                            <SelectItem value="draft">Draft</SelectItem>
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
                    readOnly: bothCycles,
                    note: [
                      bothCycles ? "Worked out as 12 × the monthly price." : "",
                      `Valid for ${annualDays} days.`,
                      discountValid && annualNgn > 0 ? `Customers pay ${formatNgn(payableAnnualNgn)} after the ${discountPercent}% discount.` : "",
                    ].filter(Boolean).join(" "),
                    children: (
                      <div className="space-y-2 border-t border-border/60 pt-3">
                        {checkField({
                          id: "plan-annual-discount-on",
                          name: "hasDiscount",
                          label: "Include an annual discount",
                          disabled: !values.hasAnnual,
                        })}
                        {numberField({
                          id: "plan-annual-discount",
                          name: "discount",
                          label: "Annual discount (%)",
                          help: "Turn this on to record a discount for the annual plan.",
                          disabled: !values.hasAnnual || !values.hasDiscount,
                        })}
                      </div>
                    ),
                  })}
                  <div className="space-y-3 rounded-xl border border-border p-4">
                    <h3 className="text-sm font-semibold text-foreground">Connectivity allocation</h3>
                    {numberField({
                      id: "plan-data",
                      name: "dataMb",
                      label: "Included monthly data (MB)",
                    })}
                    {checkField({
                      id: "plan-topup",
                      name: "allowTopUp",
                      label: "Allow optional data bundle top-up",
                    })}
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
                <>
                  <div className={BOX}>
                    {numberField({
                      id: "plan-grace",
                      name: "graceDays",
                      label: "Grace period (days)",
                      labelClassName: "text-sm font-semibold",
                      help: "How long customers keep service after the plan expires, for example 7 or 14 days.",
                    })}
                  </div>
                  <div className={BOX}>
                    {checkField({
                      id: "plan-auto-renew",
                      name: "allowAutoRenewal",
                      label: "Allow auto-renewal",
                      className: "text-sm font-semibold",
                    })}
                    <p className="text-xs text-muted-foreground">Customers on this plan can choose to turn on auto-renewal from their Billing page.</p>
                  </div>
                  <div className={BOX}>
                    {numberField({
                      id: "plan-reminder",
                      name: "reminderDays",
                      label: "Renewal reminder interval (days)",
                      labelClassName: "text-sm font-semibold",
                      help: "How often a renewal reminder is sent, for example every 3 days.",
                    })}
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
                          <p className="mt-1 truncate text-xl font-bold text-foreground">{formatNgn(payableAnnualNgn)}</p>
                          <p className="text-xs text-muted-foreground">
                            per year
                            {discountValid && (
                              <>
                                {" · "}
                                <s>{formatNgn(annualNgn)}</s>
                                {` ${discountPercent}% off`}
                              </>
                            )}
                          </p>
                        </div>
                      )}
                    </div>
                    <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                      {([
                        [
                          "Grace period",
                          settingText.days(numberOrNull(values.graceDays)),
                        ],
                        [
                          "Auto-renewal",
                          settingText.allowed(values.allowAutoRenewal),
                        ],
                        [
                          "Renewal reminders",
                          settingText.reminder(numberOrNull(values.reminderDays)),
                        ],
                        [
                          "Included monthly data",
                          settingText.data(numberOrNull(values.dataMb)),
                        ],
                        ...(values.hasAnnual && values.hasDiscount
                          ? [
                              [
                                "Annual discount",
                                settingText.discount(numberOrNull(values.discount)),
                              ],
                            ]
                          : []),
                      ] as [string, string][]).map(([
                        label,
                        value,
                      ]) => (
                        <div key={label}>
                          <dt className="text-xs text-muted-foreground">{label}</dt>
                          <dd className="font-medium text-foreground">{value}</dd>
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
