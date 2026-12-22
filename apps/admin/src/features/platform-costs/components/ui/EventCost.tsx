import type { PlatformUsageEvent } from "@truckmoov/api/auth/platform-usage";
import { formatKobo } from "@/features/platform-costs/utils/platformCostsFormat";

export function EventCost({ event }: { event: PlatformUsageEvent }) {
  if (event.costKobo != null)
    return <>{formatKobo(event.costKobo)}</>;
  return <span className="text-muted-foreground">Not reconciled</span>;
}
