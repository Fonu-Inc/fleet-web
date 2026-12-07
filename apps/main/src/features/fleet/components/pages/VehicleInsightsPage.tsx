import type { InsightSubject } from "@/shared/components/ui/insights/InsightsView";
import { useVehicles } from "@truckmoov/api/fleet";
import { useMemo } from "react";
import { InsightsView } from "@/shared/components/ui/insights/InsightsView";

/** `/fleet/insights` — the design app's Vehicle Insights tab (Enterprise Admin only). */
export default function VehicleInsightsPage() {
  const vehiclesQuery = useVehicles();
  const subjects = useMemo<InsightSubject[]>(
    () => (vehiclesQuery.data?.data ?? []).map(v => ({
      id: v.id,
      name: `${v.make ?? ""} ${v.model}`.trim(),
      secondary: v.registrationNumber,
      // ponytail: the API has no per-vehicle daily usage (distance, engine and idle time,
      // trips, harsh events) yet, so every vehicle has no history and the tab shows
      // "No insights yet", as the design app does for a real account. Wire to packages/api.
      history: null,
    })),
    [vehiclesQuery.data?.data],
  );
  return (
    <InsightsView
      kind="vehicle"
      title="Vehicle Insights"
      description="Usage, performance and recommendations for each vehicle in your fleet."
      subjects={subjects}
    />
  );
}
