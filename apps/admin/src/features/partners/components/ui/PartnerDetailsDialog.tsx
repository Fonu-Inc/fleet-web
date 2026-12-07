import type { DevicePartner } from "@truckmoov/api/auth/device-partner";
import type { ReactNode } from "react";
import {
  useReactivateDevicePartner, useSuspendDevicePartner,
} from "@truckmoov/api/auth/device-partner";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { usePreferences } from "@/contexts/PreferencesContext";
import { PartnerStatusBadge } from "./PartnerStatusBadge";

function Field({
  k, v,
}: {
  k: string; v: ReactNode;
}) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{k}</p>
      <div className="font-medium break-words">{v || "-"}</div>
    </div>
  );
}

export function PartnerDetailsDialog({
  partner, onOpenChange,
}: {
  partner: DevicePartner | null; onOpenChange: (o: boolean) => void;
}) {
  const { timezone } = usePreferences();
  const suspend = useSuspendDevicePartner();
  const reactivate = useReactivateDevicePartner();
  if (!partner)
    return null;
  const callbacks = (msg: string) => ({
    onSuccess: () => toast.success(msg),
    onError: (error: { message: string }) => toast.error(error.message),
  });
  return (
    <Dialog
      open
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{partner.companyName}</DialogTitle>
          <DialogDescription>Device Partner Details</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 rounded-xl border p-4 text-sm sm:grid-cols-3">
          <Field
            k="Company Name"
            v={partner.companyName}
          />
          <Field
            k="Contact Person"
            v={partner.contactName}
          />
          <Field
            k="Email Address"
            v={partner.email}
          />
          <Field
            k="Phone Number"
            v={partner.phoneNumber}
          />
          <Field
            k="Status"
            v={<PartnerStatusBadge value={partner.status} />}
          />
          <Field
            k="Date Added"
            v={formatDayMonthYearTimeInTimezone(
              partner.createdAt,
              timezone,
            )}
          />
        </div>
        <DialogFooter className="gap-2">
          {partner.status === "active" && (
            <Button
              variant="destructive"
              loading={suspend.isPending}
              onClick={() => suspend.mutate(
                partner.id,
                callbacks("Partner suspended."),
              )}
            >
              Suspend Partner
            </Button>
          )}
          {partner.status === "suspended" && (
            <Button
              loading={reactivate.isPending}
              onClick={() => reactivate.mutate(
                partner.id,
                callbacks("Partner reactivated."),
              )}
            >
              Reactivate Partner
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
