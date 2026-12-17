import type { ReactNode } from "react";
import { useSearchParams } from "react-router";
import {
  Tabs, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { DeviceSummaryView } from "@/features/dashboard/components/ui/DeviceSummaryView";

/** Driver Insights with its two tabs: driving scores (`Driving`) and the end-of-day tracker summary (`?insightTab=devices`). */
export function InsightsTabs({
  title, driving,
}: {
  title: string; driving: ReactNode;
}) {
  const [
    params,
    setParams,
  ] = useSearchParams();
  const tab = params.get("insightTab") === "devices" ? "devices" : "driving";
  const tabs = (
    <Tabs
      value={tab}
      onValueChange={value => setParams(
        value === "devices" ? { insightTab: "devices" } : {},
        { replace: true },
      )}
      className="mb-4 flex justify-center"
    >
      <TabsList className="rounded-xl">
        <TabsTrigger value="driving">Driving</TabsTrigger>
        <TabsTrigger value="devices">Device Summary</TabsTrigger>
      </TabsList>
    </Tabs>
  );
  if (tab === "devices") {
    return (
      <DeviceSummaryView
        title={title}
        tabs={tabs}
      />
    );
  }
  return (
    <>
      {tabs}
      {driving}
    </>
  );
}
