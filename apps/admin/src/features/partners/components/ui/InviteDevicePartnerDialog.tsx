import type { DevicePartner } from "@truckmoov/api/auth/device-partner";
import {
  Save, Send,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import {
  INVITE_DEVICE_PARTNER_FORM_ID, InviteDevicePartnerForm,
} from "@/features/partners/components/forms/InviteDevicePartnerForm";

export function InviteDevicePartnerDialog({
  open, onOpenChange, partner,
}: {
  open: boolean; onOpenChange: (o: boolean) => void; partner?: DevicePartner;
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
          <DialogTitle>{partner ? "Edit Device Partner" : "Invite Device Partner"}</DialogTitle>
          <DialogDescription>{partner ? `Update ${partner.companyName}'s details.` : "Enter the device partner's details to send an invitation."}</DialogDescription>
        </DialogHeader>
        <InviteDevicePartnerForm
          key={partner?.id ?? "new"}
          partner={partner}
          onDone={() => onOpenChange(false)}
          onPendingChange={setPending}
        />
        <DialogFooter>
          <Button
            type="submit"
            form={INVITE_DEVICE_PARTNER_FORM_ID}
            loading={pending}
          >
            {partner ? <Save className="mr-1.5 h-4 w-4" /> : <Send className="mr-1.5 h-4 w-4" />}
            {partner ? "Save Changes" : "Send Invitation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
