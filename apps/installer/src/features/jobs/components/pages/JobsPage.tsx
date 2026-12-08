import type { InstallerJobListItem } from "@truckmoov/api/auth";
import {
  useInstallerDisplayPreferences,
  useInstallerJobs,
} from "@truckmoov/api/auth";
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Cpu,
  Inbox,
  Loader,
  MapPin,
  Truck,
} from "lucide-react";
import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { StatCard } from "@/components/dashboard/StatCard";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/shadcn/tabs";
import { JobsTableCard } from "@/features/jobs/components/ui/JobsTableCard";
import { OffersTableCard } from "@/features/jobs/components/ui/OffersTableCard";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import { useOnboardingStore } from "@/shared/stores/onboardingStore";

// Display Preferences default (TRU-FE-21) until the installer picks another zone.
const DEFAULT_ZONE = "Africa/Lagos";
// ponytail: each list loads one page of up to 100 jobs and filters on the client, like the
// design. Page on the server once the jobs API takes a status list.
const LIST_LIMIT = 100;

type TopTab = "installations" | "offers";
type View = "active" | "issues" | "history";
const VIEWS: View[] = [
  "active",
  "issues",
  "history",
];

const HEADINGS: Record<TopTab, [string, string]> = {
  installations: [
    "Installations",
    "Track your active installations, reported issues and completed work.",
  ],
  offers: [
    "Installation Offers",
    "Review new installation offers and accept or reject them.",
  ],
};

const ACTIVE_STATUSES = new Set([
  "scheduled",
  "in_progress",
  "overdue",
]);

function useZone() {
  return useInstallerDisplayPreferences().data?.data.timezone ?? DEFAULT_ZONE;
}

/**
 * Installations (`/jobs`): Installations (Installations List / Issues Reported / Installation
 * History, `?view=`) and Installation Offers (`?tab=offers`), as in the design app. Data comes
 * from GET /auth/installer/jobs.
 */
export default function JobsPage() {
  const [
    params,
    setParams,
  ] = useSearchParams();
  const tabParam = params.get("tab");
  const tab: TopTab = tabParam === "offers" ? "offers" : "installations";
  // `?tab=issues|history` was the old shape of these links; read it as the view.
  const viewParam = params.get("view") ?? tabParam;
  const view: View = VIEWS.find(v => v === viewParam) ?? "active";
  const markStep = useOnboardingStore(s => s.markStep);
  const zone = useZone();

  // Opening the offers ticks Get Started's "Review Your Installations".
  useEffect(
    () => {
      if (tab === "offers")
        markStep("offers");
    },
    [
      tab,
      markStep,
    ],
  );

  const offers = useInstallerJobs({
    status: "assigned",
    limit: LIST_LIMIT,
  });
  const offerRows = offers.data?.data.items ?? [];
  const counters = offers.data?.data.counters;

  const open = (next: {
    tab?: TopTab;
    view?: View;
  }) => setParams(
    () => {
      const p = new URLSearchParams();
      if (next.tab === "offers") {
        p.set(
          "tab",
          "offers",
        );
      }
      if (next.view && next.view !== "active") {
        p.set(
          "view",
          next.view,
        );
      }
      return p;
    },
    { replace: true },
  );

  return (
    <Tabs
      value={tab}
      onValueChange={v => open({ tab: v as TopTab })}
      className="space-y-6"
    >
      <div className="flex justify-center">
        <TabsList className="grid w-full grid-cols-2 lg:inline-grid lg:w-auto">
          <TabsTrigger
            value="installations"
            className="gap-2"
          >
            <CalendarClock className="h-4 w-4" />
            Installations
          </TabsTrigger>
          <TabsTrigger
            value="offers"
            className="gap-2"
          >
            <Inbox className="h-4 w-4" />
            Installation Offers
            {offerRows.length > 0 && (
              <span className="rounded-full bg-primary/15 px-1.5 text-xs font-semibold text-primary">{offerRows.length}</span>
            )}
          </TabsTrigger>
        </TabsList>
      </div>
      <PageTitle
        title={HEADINGS[tab][0]}
        description={HEADINGS[tab][1]}
      />

      <TabsContent
        value="installations"
        className="space-y-6"
      >
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
          <StatCard
            title="Total Installations"
            value={counters?.total ?? 0}
            icon={ClipboardList}
            loading={offers.isLoading}
          />
          <StatCard
            title="Scheduled"
            value={counters?.scheduled ?? 0}
            icon={CalendarClock}
            loading={offers.isLoading}
          />
          <StatCard
            title="In Progress"
            value={counters?.inProgress ?? 0}
            icon={Loader}
            variant="warning"
            loading={offers.isLoading}
          />
          <StatCard
            title="Completed"
            value={counters?.completed ?? 0}
            icon={CheckCircle2}
            variant="success"
            loading={offers.isLoading}
          />
          <StatCard
            title="Cancelled"
            value={counters?.cancelled ?? 0}
            icon={Ban}
            loading={offers.isLoading}
          />
          <StatCard
            title="Issues Reported"
            value={counters?.issueReported ?? 0}
            icon={AlertTriangle}
            variant="danger"
            loading={offers.isLoading}
          />
        </div>

        <Tabs
          value={view}
          onValueChange={v => open({ view: v as View })}
          className="space-y-6"
        >
          <TabsList className="flex h-auto w-fit max-w-full flex-wrap justify-start">
            <TabsTrigger value="active">Installations List</TabsTrigger>
            <TabsTrigger value="issues">Issues Reported</TabsTrigger>
            <TabsTrigger value="history">Installation History</TabsTrigger>
          </TabsList>
          <TabsContent value="active">
            <ActiveList zone={zone} />
          </TabsContent>
          <TabsContent value="issues">
            <IssuesList zone={zone} />
          </TabsContent>
          <TabsContent value="history">
            <HistoryList zone={zone} />
          </TabsContent>
        </Tabs>
      </TabsContent>

      <TabsContent
        value="offers"
        className="space-y-6"
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            title="Total Installation Offers"
            value={offerRows.length}
            icon={Inbox}
            loading={offers.isLoading}
          />
          <StatCard
            title="Vehicles to Install"
            value={sum(
              offerRows,
              j => j.vehicleCount,
            )}
            icon={Truck}
            loading={offers.isLoading}
          />
          <StatCard
            title="Devices to Install"
            value={sum(
              offerRows,
              j => j.deviceCount,
            )}
            icon={Cpu}
            loading={offers.isLoading}
          />
          <StatCard
            title="Installation Locations"
            value={new Set(offerRows.map(j => `${j.city}|${j.state}`)).size}
            icon={MapPin}
            loading={offers.isLoading}
          />
        </div>
        <OffersTableCard
          offers={offerRows}
          loading={offers.isLoading}
          error={offers.isError ? offers.error?.message || "Unable to load your offers." : undefined}
          zone={zone}
        />
      </TabsContent>
    </Tabs>
  );
}

function sum(jobs: InstallerJobListItem[], pick: (j: InstallerJobListItem) => number) {
  return jobs.reduce(
    (total, j) => total + pick(j),
    0,
  );
}

/** Scheduled and in-progress jobs: the active scope minus offers and reported issues. */
function ActiveList({ zone }: { zone: string }) {
  const query = useInstallerJobs({
    scope: "active",
    limit: LIST_LIMIT,
  });
  const jobs = (query.data?.data.items ?? []).filter(j => ACTIVE_STATUSES.has(j.status));
  return (
    <JobsTableCard
      title="Installations List"
      description="Scheduled and in-progress installations assigned to you."
      filename="installer-active-installations"
      jobs={jobs}
      loading={query.isLoading}
      error={query.isError ? query.error?.message || "Unable to load your installations." : undefined}
      statusOptions={[
        {
          value: "scheduled",
          label: "Scheduled",
        },
        {
          value: "in_progress",
          label: "In Progress",
        },
      ]}
      searchPlaceholder="Search company, job, location or vehicle"
      empty="No active installations. New installations appear once you accept an offer."
      zone={zone}
    />
  );
}

function IssuesList({ zone }: { zone: string }) {
  const query = useInstallerJobs({
    status: "issue_reported",
    limit: LIST_LIMIT,
  });
  return (
    <JobsTableCard
      title="Issues Reported"
      description="Installations where a problem was reported and still needs attention."
      filename="installer-issues-reported"
      jobs={query.data?.data.items ?? []}
      loading={query.isLoading}
      error={query.isError ? query.error?.message || "Unable to load your installations." : undefined}
      statusOptions={[
        {
          value: "issue_reported",
          label: "Issue Reported",
        },
        // ponytail: the API has no unable_to_complete status yet, so this option matches nothing.
        {
          value: "unable_to_complete",
          label: "Unable to Complete",
        },
      ]}
      searchPlaceholder="Search installations with issues"
      empty="No installations with reported issues."
      zone={zone}
    />
  );
}

/** Completed (the history scope) and cancelled jobs. */
function HistoryList({ zone }: { zone: string }) {
  const completed = useInstallerJobs({
    scope: "history",
    limit: LIST_LIMIT,
  });
  const cancelled = useInstallerJobs({
    status: "cancelled",
    limit: LIST_LIMIT,
  });
  const jobs = [
    ...(completed.data?.data.items ?? []),
    ...(cancelled.data?.data.items ?? []),
  ].filter((j, i, all) => all.findIndex(x => x.id === j.id) === i).sort((a, b) => (b.completedAt ?? b.scheduledAt).localeCompare(a.completedAt ?? a.scheduledAt));
  const failed = completed.isError || cancelled.isError;
  return (
    <JobsTableCard
      title="Installation History"
      description="Installations that were completed or cancelled."
      filename="installer-history"
      jobs={jobs}
      loading={completed.isLoading || cancelled.isLoading}
      error={failed ? "Unable to load your installation history." : undefined}
      statusOptions={[
        {
          value: "completed",
          label: "Completed",
        },
        {
          value: "cancelled",
          label: "Cancelled",
        },
      ]}
      searchPlaceholder="Search past installations"
      empty="No past installations found."
      zone={zone}
    />
  );
}
