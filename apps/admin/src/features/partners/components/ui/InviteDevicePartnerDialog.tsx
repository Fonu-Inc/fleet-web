import { useInviteDevicePartner } from "@truckmoov/api/auth/device-partner";
import { Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";

const BLANK = {
  contact: "", company: "", email: "", phone: "",
};
const FIELDS = [
  [
    "contact",
    "Full Name",
  ],
  [
    "company",
    "Company Name",
  ],
  [
    "email",
    "Email Address",
  ],
  [
    "phone",
    "Phone Number",
  ],
] as const;

export function InviteDevicePartnerDialog({
  open, onOpenChange,
}: {
  open: boolean; onOpenChange: (o: boolean) => void;
}) {
  const invite = useInviteDevicePartner();
  const [
    f,
    setF,
  ] = useState(BLANK);
  const submit = () => {
    if (!f.company.trim() || !f.contact.trim() || !/^\S[^\s@]*@\S[^\s.]*\.\S+$/.test(f.email) || f.phone.replace(
      /\D/g,
      "",
    ).length < 10) {
      return void toast.error("Complete all required fields");
    }
    invite.mutate(
      {
        fullName: f.contact.trim(), companyName: f.company.trim(), email: f.email.trim(), phoneNumber: f.phone.trim(),
      },
      {
        onSuccess: () => {
          toast.success("Invitation sent.");
          setF(BLANK);
          onOpenChange(false);
        },
        onError: error => toast.error(error.message),
      },
    );
  };
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Invite Device Partner</DialogTitle>
          <DialogDescription>Enter the device partner's details to send an invitation.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {FIELDS.map(([
            k,
            l,
          ]) => (
            <div
              key={k}
              className="space-y-1.5"
            >
              <Label htmlFor={`idp-${k}`}>
                {l}
                {" "}
                (Required)
              </Label>
              <Input
                id={`idp-${k}`}
                value={f[k]}
                onChange={e => setF({
                  ...f, [k]: e.target.value,
                })}
              />
              {k === "email" && <p className="text-xs text-muted-foreground">The invitation link will be sent to this email address.</p>}
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button
            onClick={submit}
            loading={invite.isPending}
          >
            <Send className="mr-1.5 h-4 w-4" />
            Send Invitation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
