import type { KycStatus } from "@truckmoov/api/auth/device-partner";
import { Badge } from "@/components/shadcn/badge";
import { kycStatusLabel } from "@/features/kyc/utils/kycSubmissions";
import { cn } from "@/lib/utils";
import { statusToneClass } from "@/shared/utils/statusTone";

/** The design's KYC status chip: tone from the label, as its Badge does. */
export function KycStatusBadge({ status }: { status: KycStatus }) {
  const label = kycStatusLabel(status);
  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap rounded-full",
        statusToneClass(label),
      )}
    >
      {label}
    </Badge>
  );
}
