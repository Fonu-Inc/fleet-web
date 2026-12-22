import type { PlatformUsageFilters } from "@truckmoov/api/auth/platform-usage";
import {
  FileText, ListOrdered, ShieldAlert, Sigma,
} from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { EventsTab } from "@/features/platform-costs/components/ui/EventsTab";
import { InvoicesTab } from "@/features/platform-costs/components/ui/InvoicesTab";
import { TotalsTab } from "@/features/platform-costs/components/ui/TotalsTab";
import { usePlatformCostsAccess } from "@/features/platform-costs/hooks/usePlatformCostsAccess";
import { defaultFilters } from "@/features/platform-costs/utils/platformCostsFormat";
import { PageTitle } from "@/shared/components/layout/PageTitle";

const TABS = [
  {
    value: "events", label: "Events", icon: ListOrdered,
  },
  {
    value: "totals", label: "Totals", icon: Sigma,
  },
  {
    value: "invoices", label: "Invoices and reconciliation", icon: FileText,
  },
];

const TAB_HEADINGS: Record<string, {
  title: string; description: string;
}> = {
  events: {
    title: "Platform costs", description: "Every SMS, check, message, upload and server cost the platform logged, row by row.",
  },
  totals: {
    title: "Cost totals", description: "Usage, cost and what tenants paid, grouped the way you need.",
  },
  invoices: {
    title: "Invoices and reconciliation", description: "Record provider invoices and ingest IPs, then reconcile them into an effective unit cost.",
  },
};

/** `/platform-costs` — `manualTitle` in sidebarNav: the heading follows the active tab. */
export default function PlatformCostsPage() {
  const access = usePlatformCostsAccess();
  const [
    tab,
    setTab,
  ] = useState("events");
  const [
    filters,
    setFilters,
  ] = useState<PlatformUsageFilters>(defaultFilters);

  if (access.isLoading) {
    return (
      <Skeleton
        className="h-64 w-full"
        aria-label="Loading"
      />
    );
  }
  if (access.isError) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Could not check your access."
        description="Check your connection and try again."
        actionLabel="Retry"
        onAction={() => void access.refetch()}
      />
    );
  }
  if (!access.canRead) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="You do not have access to platform costs."
        description="Ask an administrator for the platform costs read permission."
      />
    );
  }

  return (
    <div className="space-y-6">
      <Tabs
        value={tab}
        onValueChange={setTab}
        className="space-y-4"
      >
        <div className="overflow-x-auto">
          <TabsList className="mx-auto flex h-10 w-max rounded-xl">
            {TABS.map(t => (
              <TabsTrigger
                key={t.value}
                value={t.value}
                className="gap-1.5 rounded-lg px-3.5"
              >
                <t.icon className="h-3.5 w-3.5" />
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <PageTitle {...TAB_HEADINGS[tab]} />

        <TabsContent value="events">
          <EventsTab
            filters={filters}
            onFiltersChange={setFilters}
            canManage={access.canManage}
          />
        </TabsContent>
        <TabsContent value="totals">
          <TotalsTab
            filters={filters}
            onFiltersChange={setFilters}
          />
        </TabsContent>
        <TabsContent value="invoices">
          <InvoicesTab canManage={access.canManage} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
