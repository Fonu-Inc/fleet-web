import type { DevicePartnerStatus } from "@truckmoov/api/auth/device-partner";
import { Badge } from "@/components/shadcn/badge";
import { PARTNER_STATUS_LABEL } from "@/features/partners/utils/partnerStatus";
import { cn } from "@/lib/utils";

const TONE: Record<DevicePartnerStatus, string> = {
  invited: "bg-primary/15 text-primary",
  active: "bg-success/15 text-success",
  suspended: "bg-destructive/15 text-destructive",
  terminated: "bg-muted text-muted-foreground",
};

/** Fleetflow's `DpBadge`, limited to the partner statuses. */
export function PartnerStatusBadge({ value }: { value: DevicePartnerStatus }) {
  return (
    <Badge className={cn(
      "whitespace-nowrap rounded-full hover:opacity-100",
      TONE[value],
    )}
    >
      {PARTNER_STATUS_LABEL[value]}
    </Badge>
  );
}
