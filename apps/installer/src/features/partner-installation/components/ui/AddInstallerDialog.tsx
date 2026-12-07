import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { usePartnerStore } from "@/shared/stores/partnerStore";

const EMPTY = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
};
type Form = typeof EMPTY;

function validate(f: Form) {
  const e: Partial<Record<keyof Form, string>> = {};
  if (!f.firstName.trim())
    e.firstName = "Enter a first name.";
  if (!f.lastName.trim())
    e.lastName = "Enter a last name.";
  if (!/^\S[^\s@]*@\S[^\s.]*\.\S+$/.test(f.email))
    e.email = "Enter a valid email address.";
  if (f.phone.trim().length < 7)
    e.phone = "Enter a valid phone number.";
  return e;
}

const FIELDS: {
  key: keyof Form;
  label: string;
  placeholder: string;
  type?: string;
}[] = [
  {
    key: "firstName",
    label: "First Name*",
    placeholder: "Tunde",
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

/**
 * Add Installer: name and contact only. The installer adds their location, service areas and
 * schedule during their own KYC. ponytail: invites are stored locally; no email is sent.
 */
export function AddInstallerDialog({
  open, onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const inviteInstaller = usePartnerStore(s => s.inviteInstaller);
  const [
    form,
    setForm,
  ] = useState(EMPTY);
  const [
    errors,
    setErrors,
  ] = useState<Partial<Record<keyof Form, string>>>({});
  const [
    creating,
    setCreating,
  ] = useState(false);

  const close = (next: boolean) => {
    if (!next) {
      setForm(EMPTY);
      setErrors({});
    }
    onOpenChange(next);
  };

  const submit = async () => {
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length)
      return;
    setCreating(true);
    const result = await inviteInstaller({
      name: `${form.firstName.trim()} ${form.lastName.trim()}`,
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

  return (
    <Dialog
      open={open}
      onOpenChange={close}
    >
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Installer</DialogTitle>
          <DialogDescription>Enter the installer's name and contact details. They receive a link to sign in and complete their KYC, where they add their location, service areas and working schedule.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4">
          {FIELDS.map(f => (
            <div
              key={f.key}
              className="space-y-1.5"
            >
              <Label htmlFor={`add-installer-${f.key}`}>{f.label}</Label>
              <Input
                id={`add-installer-${f.key}`}
                type={f.type}
                value={form[f.key]}
                placeholder={f.placeholder}
                onChange={e => setForm(prev => ({
                  ...prev,
                  [f.key]: e.target.value,
                }))}
              />
              {errors[f.key] && <p className="text-xs text-destructive">{errors[f.key]}</p>}
            </div>
          ))}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={() => close(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={submit}
            disabled={creating}
          >
            {creating ? "Creating installer…" : "Add Installer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
