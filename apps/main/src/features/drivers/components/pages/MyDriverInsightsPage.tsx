import type { InsightSubject } from "@/shared/components/ui/insights/InsightsView";
import { InsightsView } from "@/shared/components/ui/insights/InsightsView";

// ponytail: the API has no daily driving history (distance, driving and idle time,
// trips, harsh events) for the owner-operator's vehicles yet, so the page shows
// "No insights yet", as the design app does for a real account. Wire to packages/api.
const SUBJECTS: InsightSubject[] = [
  {
    id: "owner", name: "Your driving", history: null,
  },
];

/** `/driver-insights` — the owner-operator's own Driver Insights (design: `/owner-operator/driver-insights`). */
export default function MyDriverInsightsPage() {
  return (
    <InsightsView
      kind="driver"
      title="Driver Insights"
      description="Your performance score, safety tips and daily, weekly or monthly summaries across your vehicles."
      subjects={SUBJECTS}
      individual
    />
  );
}
