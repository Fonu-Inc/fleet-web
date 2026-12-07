import type { InsightSubject } from "@/shared/components/ui/insights/InsightsView";
import { useDrivers } from "@truckmoov/api/fleet";
import { useMemo } from "react";
import { InsightsView } from "@/shared/components/ui/insights/InsightsView";

/** `/drivers/insights` — the design app's Driver Insights tab. */
export default function DriverInsightsPage() {
  const driversQuery = useDrivers();
  const subjects = useMemo<InsightSubject[]>(
    () => (driversQuery.data?.data ?? []).map(d => ({
      id: d.id,
      name: `${d.firstName} ${d.lastName}`.trim(),
      // ponytail: the API has no per-driver daily driving (distance, driving and idle time,
      // trips, harsh events) yet, so every driver has no history and the tab shows
      // "No insights yet", as the design app does for a real account. Wire to packages/api.
      history: null,
    })),
    [driversQuery.data?.data],
  );
  return (
    <InsightsView
      kind="driver"
      title="Driver Insights"
      description="Scores, safety tips and daily, weekly or monthly summaries for each driver."
      subjects={subjects}
    />
  );
}
