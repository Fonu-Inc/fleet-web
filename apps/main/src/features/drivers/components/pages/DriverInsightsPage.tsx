import { useFleetInsights } from "@truckmoov/api/fleet";
import { InsightsView } from "@/shared/components/ui/insights/InsightsView";
import { InsightsTabs } from "../ui/InsightsTabs";

/** `/drivers/insights` — the design app's Driver Insights tab. */
export default function DriverInsightsPage() {
  const insights = useFleetInsights("drivers");
  return (
    <InsightsTabs
      title="Driver Insights"
      driving={(
        <InsightsView
          kind="driver"
          title="Driver Insights"
          description="Scores, safety tips and daily, weekly or monthly summaries for each driver."
          subjects={insights.data?.data ?? []}
          loading={insights.isPending}
        />
      )}
    />
  );
}
