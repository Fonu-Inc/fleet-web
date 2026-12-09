import type { KycStatus } from "@truckmoov/api/auth/device-partner";
import { Badge } from "@/components/shadcn/badge";
import { kycStatusLabel } from "@/features/kyc/utils/kycSubmissions";
import { cn } from "@/lib/utils";
import { statusToneClass } from "@/shared/utils/statusTone";

/** The design's KYC status chip: tone from the label, as its Badge does. */
export function KycStatusBadge({
  status, failed = false,
}: {
  status: KycStatus;
  failed?: boolean;
}) {
  const label = kycStatusLabel(
    status,
    failed,
  );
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
