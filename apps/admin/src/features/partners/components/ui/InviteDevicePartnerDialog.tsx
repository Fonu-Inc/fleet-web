import { Send } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import {
  INVITE_DEVICE_PARTNER_FORM_ID, InviteDevicePartnerForm,
} from "@/features/partners/components/forms/InviteDevicePartnerForm";

export function InviteDevicePartnerDialog({
  open, onOpenChange,
}: {
  open: boolean; onOpenChange: (o: boolean) => void;
}) {
  const [
    pending,
    setPending,
  ] = useState(false);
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
        <InviteDevicePartnerForm
          onDone={() => onOpenChange(false)}
          onPendingChange={setPending}
        />
        <DialogFooter>
          <Button
            type="submit"
            form={INVITE_DEVICE_PARTNER_FORM_ID}
            loading={pending}
          >
            <Send className="mr-1.5 h-4 w-4" />
            Send Invitation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
