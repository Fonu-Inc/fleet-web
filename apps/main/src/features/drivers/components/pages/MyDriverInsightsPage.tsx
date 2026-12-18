import type { InsightSubject } from "@/shared/components/ui/insights/InsightsView";
import { useFleetInsights } from "@truckmoov/api/fleet";
import { useMemo } from "react";
import { InsightsView } from "@/shared/components/ui/insights/InsightsView";
import {
  habitsFromBehaviorTypes, mergeHistories,
} from "@/shared/utils/insights";
import { InsightsTabs } from "../ui/InsightsTabs";

/** `/driver-insights` — the owner-operator's own Driver Insights (design: `/owner-operator/driver-insights`). */
export default function MyDriverInsightsPage() {
  const insights = useFleetInsights("vehicles");
  const subjects = useMemo<InsightSubject[]>(
    () => {
      const histories = (insights.data?.data ?? []).flatMap(s => (s.history ? [s.history] : []));
      return [
        {
          id: "owner",
          name: "Your driving",
          history: histories.length > 0 ? mergeHistories(histories) : null,
        },
      ];
    },
    [insights.data?.data],
  );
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
          description="Your performance score, safety tips and daily, weekly or monthly summaries across your vehicles."
          subjects={subjects}
          loading={insights.isPending}
          habits={habits}
          individual
        />
      )}
    />
  );
}
