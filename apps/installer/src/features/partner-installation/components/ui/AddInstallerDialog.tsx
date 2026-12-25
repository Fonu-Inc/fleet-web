import type { ReactNode } from "react";
import type { NewInstaller } from "@/shared/stores/partnerStore";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { INSTALLER_CAPABILITIES } from "@/features/partner-installation/utils/installers";
import { cn } from "@/lib/utils";
import { MultiSelect } from "@/shared/components/ui/MultiSelect";
import { usePartnerStore } from "@/shared/stores/partnerStore";
import {
  TIME_SLOTS, WORKING_DAYS,
} from "@/shared/utils/workSchedule";

const STEPS = [
  "Installer Details",
  "Capabilities & Schedule",
  "Review",
];

const EMPTY: NewInstaller = {
  firstName: "",
  middleName: "",
  lastName: "",
  email: "",
  phone: "",
  capabilities: [],
  workingDays: [],
  timeSlots: [],
};
type Errors = Partial<Record<keyof NewInstaller, string>>;

function validate(f: NewInstaller, step: number) {
  const e: Errors = {};
  if (step === 0) {
    if (!f.firstName.trim())
      e.firstName = "Enter a first name.";
    if (/\d/.test(f.middleName))
      e.middleName = "The middle name cannot contain numbers.";
    if (!f.lastName.trim())
      e.lastName = "Enter a last name.";
    if (!/^\S[^\s@]*@\S[^\s.]*\.\S+$/.test(f.email))
      e.email = "Enter a valid email address.";
    if (f.phone.trim().length < 7)
      e.phone = "Enter a valid phone number.";
  }
  if (step === 1) {
    if (!f.capabilities.length)
      e.capabilities = "Select at least one capability.";
    if (!f.workingDays.length)
      e.workingDays = "Select at least one working day.";
    if (!f.timeSlots.length)
      e.timeSlots = "Select at least one working hour.";
  }
  return e;
}

const DETAIL_FIELDS: {
  key: "firstName" | "middleName" | "lastName" | "email" | "phone";
  label: string;
  placeholder?: string;
  type?: string;
}[] = [
  {
    key: "firstName",
    label: "First Name*",
    placeholder: "Tunde",
  },
  {
    key: "middleName",
    label: "Middle Name (Optional)",
  },
  {
    key: "lastName",
    label: "Last Name*",
    placeholder: "Akinwale",
  },
  {
    key: "email",
    label: "Email Address*",
    placeholder: "installer@example.com",
    type: "email",
  },
  {
    key: "phone",
    label: "Phone Number*",
    placeholder: "+234 800 000 0000",
  },
];

function Field({
  id, label, error, hint, full, children,
}: {
  id?: string;
  label: string;
  error?: string;
  hint?: string;
  full?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn(
      "space-y-1.5",
      full && "sm:col-span-2",
    )}
    >
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

/** Add Installer in three steps. The installer adds their location and service areas during their own KYC. */
export function AddInstallerDialog({
  open, onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const inviteInstaller = usePartnerStore(s => s.inviteInstaller);
  const [
    step,
    setStep,
  ] = useState(0);
  const [
    form,
    setForm,
  ] = useState(EMPTY);
  const [
    errors,
    setErrors,
  ] = useState<Errors>({});
  const [
    creating,
    setCreating,
  ] = useState(false);

  const set = <K extends keyof NewInstaller>(key: K, value: NewInstaller[K]) => setForm(prev => ({
    ...prev,
    [key]: value,
  }));

  const close = (next: boolean) => {
    if (!next) {
      setForm(EMPTY);
      setErrors({});
      setStep(0);
    }
    onOpenChange(next);
  };

  const checked = (s: number) => {
    const found = validate(
      form,
      s,
    );
    setErrors(found);
    return !Object.keys(found).length;
  };

  const next = () => {
    if (checked(step))
      setStep(step + 1);
  };

  const submit = async () => {
    for (const s of [
      0,
      1,
    ]) {
      if (!checked(s)) {
        setStep(s);
        return;
      }
    }
    setCreating(true);
    const result = await inviteInstaller({
      ...form,
      firstName: form.firstName.trim(),
      middleName: form.middleName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
    }).finally(() => setCreating(false));
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(
      "Installer added successfully.",
      { description: `An invitation was emailed to ${form.email.trim()} to sign in and complete their KYC.` },
    );
    close(false);
  };

  const review = [
    [
      "First Name",
      form.firstName,
    ],
    [
      "Middle Name",
      form.middleName,
    ],
    [
      "Last Name",
      form.lastName,
    ],
    [
      "Email Address",
      form.email,
    ],
    [
      "Phone Number",
      form.phone,
    ],
    [
      "Installer Capabilities",
      form.capabilities.join(", "),
    ],
    [
      "Working Days",
      form.workingDays.join(", "),
    ],
    [
      "Working Hours",
      form.timeSlots.join(", "),
    ],
  ];

  return (
    <Dialog
      open={open}
      onOpenChange={close}
    >
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Installer</DialogTitle>
          <DialogDescription>Enter the installer's details, then set their capabilities and work schedule. They receive a link to sign in and complete their KYC.</DialogDescription>
        </DialogHeader>

        <ol
          className="flex flex-wrap gap-2 border-y py-3"
          aria-label="Steps"
        >
          {STEPS.map((label, i) => (
            <li
              key={label}
              aria-current={i === step ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium",
                i === step ? "bg-primary/10 text-primary" : i < step ? "bg-success/10 text-success" : "text-muted-foreground",
              )}
            >
              <span className="tabular-nums">
                0
                {i + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {DETAIL_FIELDS.map(f => (
              <Field
                key={f.key}
                id={`add-installer-${f.key}`}
                label={f.label}
                error={errors[f.key]}
              >
                <Input
                  id={`add-installer-${f.key}`}
                  type={f.type}
                  value={form[f.key]}
                  placeholder={f.placeholder}
                  onChange={e => set(
                    f.key,
                    e.target.value,
                  )}
                />
              </Field>
            ))}
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Installer Capabilities*"
              error={errors.capabilities}
              full
            >
              <MultiSelect
                className="h-auto min-h-10 py-1.5"
                options={INSTALLER_CAPABILITIES}
                value={form.capabilities}
                onChange={v => set(
                  "capabilities",
                  v,
                )}
                placeholder="Select capabilities"
              />
            </Field>
            <Field
              label="Working Days*"
              error={errors.workingDays}
              hint="Days this installer is available for installation jobs."
            >
              <MultiSelect
                className="h-auto min-h-10 py-1.5"
                options={WORKING_DAYS}
                value={form.workingDays}
                onChange={v => set(
                  "workingDays",
                  WORKING_DAYS.filter(d => v.includes(d)),
                )}
                placeholder="Select working days"
              />
            </Field>
            <Field
              label="Working Hours*"
              error={errors.timeSlots}
              hint="Times of day this installer can be booked."
            >
              <MultiSelect
                className="h-auto min-h-10 py-1.5"
                options={TIME_SLOTS}
                value={form.timeSlots}
                onChange={v => set(
                  "timeSlots",
                  TIME_SLOTS.filter(t => v.includes(t)),
                )}
                placeholder="Select working hours"
              />
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-3 rounded-2xl border p-4 sm:grid-cols-2">
            {review.map(([
              label,
              value,
            ]) => (
              <div
                key={label}
                className={label === "Installer Capabilities" ? "sm:col-span-2" : undefined}
              >
                <p className="text-xs tracking-wide text-muted-foreground uppercase">{label}</p>
                <p className="text-sm font-medium break-words">{value.trim() || "—"}</p>
              </div>
            ))}
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={() => (step === 0 ? close(false) : setStep(step - 1))}
          >
            {step === 0 ? "Cancel" : "Back"}
          </Button>
          {step < STEPS.length - 1
            ? (
                <Button
                  type="button"
                  onClick={next}
                >
                  Next
                </Button>
              )
            : (
                <Button
                  type="button"
                  onClick={submit}
                  disabled={creating}
                >
                  {creating ? "Creating installer…" : "Add Installer"}
                </Button>
              )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
