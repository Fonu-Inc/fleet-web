import type { ColumnDef } from "@tanstack/react-table";
import type {
  FilterDraft, FilterField,
} from "@/components/shadcn/platform-filter-popover";
import type { KycSubmission } from "@/features/kyc/utils/kycSubmissions";
import { formatDayMonthYearTimeInTimezone } from "@truckmoov/app-core/utils/time-utils";
import {
  CircleCheck, CircleX, Clock, FileCheck, Search,
} from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Button } from "@/components/shadcn/button";
import { DataTable } from "@/components/shadcn/data-table";
import { ExportButton } from "@/components/shadcn/export-button";
import { Input } from "@/components/shadcn/input";
import {
  buildEmptyDraft, countActiveFilters, PlatformFilterPopover,
} from "@/components/shadcn/platform-filter-popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/shadcn/tabs";
import { usePreferences } from "@/contexts/PreferencesContext";
import { KycReviewDialog } from "@/features/kyc/components/ui/KycReviewDialog";
import { KycStatusBadge } from "@/features/kyc/components/ui/KycStatusBadge";
import { useKycSubmissions } from "@/features/kyc/hooks/useKycSubmissions";
import {
  kycStatusLabel, SUBMITTER_TYPES,
} from "@/features/kyc/utils/kycSubmissions";
import { PageTitle } from "@/shared/components/layout/PageTitle";
import { KpiTile } from "@/shared/components/ui/KpiTile";

const FILTER_FIELDS: FilterField[] = [
  {
    key: "submittedBy",
    label: "Submitted by",
    type: "select",
    options: SUBMITTER_TYPES.map(t => ({
      value: t, label: t,
    })),
  },
  {
    key: "dateSubmitted", label: "Date submitted", type: "date",
  },
];

type Tab = "open" | "completed";

const TAB_COPY: Record<Tab, {
  title: string; description: string; statuses: string[];
}> = {
  open: {
    title: "KYC Needing Manual Review",
    description: "Submissions the automatic check could not decide. Approve or reject them yourself.",
    // ponytail: the API has no separate "Failed" state; every KYC waiting for a person reads
    // "Under Review", so the Failed option matches nothing yet.
    statuses: [
      "Failed",
      "Under Review",
    ],
  },
  completed: {
    title: "Completed KYC Reviews",
    description: "Submissions approved or rejected by the system or by a Platform Admin",
    statuses: [
      "Approved",
      "Rejected",
    ],
  },
};

function SubmissionTable({
  tab, rows, isLoading, isError, onRetry, onView,
}: {
  tab: Tab;
  rows: KycSubmission[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onView: (row: KycSubmission) => void;
}) {
  const { timezone } = usePreferences();
  const copy = TAB_COPY[tab];
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    status,
    setStatus,
  ] = useState("all");
  const [
    filters,
    setFilters,
  ] = useState<FilterDraft>(() => buildEmptyDraft(FILTER_FIELDS));

  const submitted = (r: KycSubmission) => formatDayMonthYearTimeInTimezone(
    r.kyc?.submittedAt,
    timezone,
    "-",
  );
  const term = search.trim().toLowerCase();
  const by = filters.submittedBy;
  const date = filters.dateSubmitted;
  const visible = rows.filter((r) => {
    const day = r.kyc?.submittedAt?.slice(
      0,
      10,
    );
    return (!term || [
      r.name,
      r.company ?? "",
      r.email,
    ].some(v => v.toLowerCase().includes(term)))
    && (status === "all" || kycStatusLabel(r.status) === status)
    && (!by?.enabled || !by.value || r.type === by.value)
    && (!date?.enabled || (!!day && (!date.from || day >= date.from) && (!date.to || day <= date.to)));
  });

  const columns: ColumnDef<KycSubmission>[] = [
    {
      id: "name",
      header: "Name",
      cell: ({ row: { original: r } }) => (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileCheck className="h-4 w-4" />
          </span>
          <div>
            <p className="font-medium">{r.name}</p>
            <p className="text-xs text-muted-foreground">{r.company ?? "-"}</p>
          </div>
        </div>
      ),
    },
    {
      id: "submittedBy",
      header: "Submitted By",
      cell: ({ row: { original: r } }) => r.type,
    },
    {
      id: "contact",
      header: "Contact",
      cell: ({ row: { original: r } }) => (
        <>
          <p>{r.email}</p>
          <p className="text-xs text-muted-foreground">{r.phone || "-"}</p>
        </>
      ),
    },
    {
      id: "submitted",
      header: "Date Submitted",
      meta: { className: "text-muted-foreground" },
      cell: ({ row: { original: r } }) => submitted(r),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row: { original: r } }) => <KycStatusBadge status={r.status} />,
    },
    ...(tab === "completed"
      ? [
          {
            id: "decidedBy",
            header: "Decided By",
            // ponytail: the API does not say whether the system or an admin decided
            cell: () => "-",
          } satisfies ColumnDef<KycSubmission>,
        ]
      : []),
    {
      id: "action",
      header: "Action",
      meta: { className: "text-right" },
      cell: ({ row: { original: r } }) => (
        <Button
          variant="outline"
          size="sm"
          aria-label={`Review KYC for ${r.name}`}
          onClick={() => onView(r)}
        >
          {tab === "open" ? "Review" : "View"}
        </Button>
      ),
    },
  ];

  return (
    <div className="rounded-2xl surface-sleek text-card-foreground min-w-0">
      <div className="flex flex-col p-6 pb-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold leading-none tracking-tight text-foreground font-display">{copy.title}</h3>
            <p className="text-sm text-muted-foreground">{copy.description}</p>
          </div>
          <ExportButton
            filename={tab === "open" ? "kyc-manual-review" : "kyc-completed"}
            rows={visible}
            columns={[
              {
                header: "Name", accessor: r => r.name,
              },
              {
                header: "Company", accessor: r => r.company ?? "-",
              },
              {
                header: "Submitted By", accessor: r => r.type,
              },
              {
                header: "Email", accessor: r => r.email,
              },
              {
                header: "Phone Number", accessor: r => r.phone,
              },
              {
                header: "Date Submitted", accessor: submitted,
              },
              {
                header: "Status", accessor: r => kycStatusLabel(r.status),
              },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full px-1">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name, company or email…"
              className="pl-9 h-9 w-full border-border bg-transparent font-semibold placeholder:font-normal hover:bg-secondary"
            />
          </div>
          <Select
            value={status}
            onValueChange={setStatus}
          >
            <SelectTrigger className="h-9 w-[150px] shrink-0 border-border bg-transparent font-semibold hover:bg-secondary">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              {copy.statuses.map(s => (
                <SelectItem
                  key={s}
                  value={s}
                >
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <PlatformFilterPopover
            entity="KYC submissions"
            fields={FILTER_FIELDS}
            value={filters}
            onApply={setFilters}
            onReset={() => setFilters(buildEmptyDraft(FILTER_FIELDS))}
          />
        </div>
      </div>
      <div className="p-6 pt-0">
        <DataTable
          columns={columns}
          data={visible}
          isLoading={isLoading}
          isError={isError}
          errorMessage="Couldn't load KYC submissions."
          onRetry={onRetry}
          hasActiveFilters={!!term || status !== "all" || countActiveFilters(filters) > 0}
          emptyState={tab === "open" ? "No KYC needs manual review" : "No completed KYC reviews yet"}
          filteredEmptyState="No KYC submissions match your search or filters."
        />
      </div>
    </div>
  );
}

export default function KycReviewPage() {
  const [
    searchParams,
    setSearchParams,
  ] = useSearchParams();
  const tab: Tab = searchParams.get("tab") === "completed" ? "completed" : "open";
  const view = searchParams.get("view");
  const {
    rows, isLoading, isError, refetch,
  } = useKycSubmissions();

  const open = rows.filter(r => r.status === "manual_review");
  const completed = rows.filter(r => r.status !== "manual_review");
  const count = (status: KycSubmission["status"]) => rows.filter(r => r.status === status).length;

  const setParams = (next: {
    tab?: Tab; view?: string | null;
  }) => {
    const params = new URLSearchParams(searchParams);
    if (next.tab) {
      next.tab === "open" ? params.delete("tab") : params.set(
        "tab",
        next.tab,
      );
    }
    if (next.view !== undefined) {
      next.view ? params.set(
        "view",
        next.view,
      ) : params.delete("view");
    }
    setSearchParams(params);
  };

  const table = (which: Tab) => (
    <SubmissionTable
      tab={which}
      rows={which === "open" ? open : completed}
      isLoading={isLoading}
      isError={isError}
      onRetry={refetch}
      onView={r => setParams({ view: r.key })}
    />
  );

  return (
    <div className="space-y-6">
      <PageTitle
        title="KYC Review"
        description="KYC from device partners, channel partners and installers is approved or rejected automatically. Step in only when the automatic check fails."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label="Total KYC Submissions"
          value={rows.length}
          loading={isLoading}
          icon={FileCheck}
        />
        <KpiTile
          label="Needs Manual Review"
          value={open.length}
          loading={isLoading}
          icon={Clock}
          tone="warning"
        />
        <KpiTile
          label="Approved"
          value={count("verified")}
          loading={isLoading}
          icon={CircleCheck}
          tone="success"
        />
        <KpiTile
          label="Rejected"
          value={count("rejected")}
          loading={isLoading}
          icon={CircleX}
          tone="warning"
        />
      </div>
      <Tabs
        value={tab}
        onValueChange={v => setParams({ tab: v as Tab })}
        className="space-y-6 min-w-0"
      >
        <TabsList>
          <TabsTrigger value="open">KYC Review</TabsTrigger>
          <TabsTrigger value="completed">Completed KYC Review</TabsTrigger>
        </TabsList>
        <TabsContent value="open">{table("open")}</TabsContent>
        <TabsContent value="completed">{table("completed")}</TabsContent>
      </Tabs>
      <KycReviewDialog
        submission={rows.find(r => r.key === view) ?? null}
        onOpenChange={o => !o && setParams({ view: null })}
      />
    </div>
  );
}
