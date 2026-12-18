import type { InsightSubject } from "@/shared/components/ui/insights/InsightsView";
import {
  useFleetInsights, useVehicles,
} from "@truckmoov/api/fleet";
import { useMemo } from "react";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { InsightsView } from "@/shared/components/ui/insights/InsightsView";

/** `/fleet/insights` — the design app's Vehicle Insights tab (Enterprise Admin only). */
export default function VehicleInsightsPage() {
  const individual = useIsOwnerOperatorAccount();
  const vehiclesQuery = useVehicles();
  const insights = useFleetInsights("vehicles");
  const subjects = useMemo<InsightSubject[]>(
    () => (vehiclesQuery.data?.data ?? []).map(v => ({
      id: v.id,
      name: `${v.make ?? ""} ${v.model}`.trim(),
      secondary: v.registrationNumber,
      history: insights.data?.data.find(s => s.id === v.id)?.history ?? null,
    })),
    [
      vehiclesQuery.data?.data,
      insights.data?.data,
    ],
  );
  return (
    <InsightsView
      kind="vehicle"
      title="Vehicle Insights"
      description={individual ? "Usage, performance and recommendations for each of your vehicles." : "Usage, performance and recommendations for each vehicle in your fleet."}
      subjects={subjects}
      loading={insights.isPending || vehiclesQuery.isPending}
    />
  );
}
