import { useFleetInsights } from "@truckmoov/api/fleet";
import { useMemo } from "react";
import { InsightsView } from "@/shared/components/ui/insights/InsightsView";
import { habitsFromBehaviorTypes } from "@/shared/utils/insights";
import { InsightsTabs } from "../ui/InsightsTabs";

/** `/drivers/insights` — the design app's Driver Insights tab. */
export default function DriverInsightsPage() {
  const insights = useFleetInsights("drivers");
  const behaviorTypes = insights.data?.behaviorTypes;
  const habits = useMemo(
    () => habitsFromBehaviorTypes(behaviorTypes),
    [behaviorTypes],
  );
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
          habits={habits}
        />
      )}
    />
  );
}
