import {
  useComplianceDocs, useMissingVehiclePapers,
} from "@truckmoov/api/fleet";
import {
  differenceInCalendarDays, format,
} from "date-fns";
import {
  FileWarning, ShieldAlert,
} from "lucide-react";
import {
  DashboardListCard, DashboardListRow, RowIcon, RowPill,
} from "./DashboardListCard";

const ROW_LIMIT = 5;

/** Vehicle documents that have expired or expire soon, expired first, then required papers not on file. */
export function ComplianceAlertsCard() {
  const docs = useComplianceDocs();
  const missing = useMissingVehiclePapers().data?.data ?? [];
  const alerts = (docs.data?.data ?? [])
    .filter(d => d.status !== "valid")
    .sort((a, b) => (a.expiryDate ?? "").localeCompare(b.expiryDate ?? ""));
  return (
    <DashboardListCard
      icon={ShieldAlert}
      tint="bg-destructive/10 text-destructive"
      title="Compliance Alerts"
      count={docs.isLoading || docs.isError ? undefined : alerts.length + missing.length}
      description="Vehicle documents expired, expiring soon or not on file"
      actionLabel="View Compliance"
      actionHref="/fleet/compliance"
      status={{
        isLoading: docs.isLoading,
        isError: docs.isError,
        onRetry: () => void docs.refetch(),
        isEmpty: alerts.length + missing.length === 0,
        emptyText: "All documents are valid.",
      }}
    >
      {alerts.slice(
        0,
        ROW_LIMIT,
      ).map((d) => {
        const expired = d.status === "expired";
        const days = d.expiryDate
          ? differenceInCalendarDays(
              new Date(d.expiryDate),
              new Date(),
            )
          : null;
        return (
          <DashboardListRow
            key={d.id}
            visual={<RowIcon icon={FileWarning} />}
            title={d.documentName}
            subtitle={[
              d.vehicleRegistrationNumber || d.vehiclePlateNumber,
              d.documentType,
            ].filter(Boolean).join(" · ")}
            right={(
              <RowPill className={expired ? "border-destructive/30 text-destructive" : "border-warning/30 text-warning"}>
                {expired
                  ? (d.expiryDate
                      ? `Expired ${format(
                        new Date(d.expiryDate),
                        "d MMM",
                      )}`
                      : "Expired")
                  : days == null ? "Expiring" : `${days}d left`}
              </RowPill>
            )}
          />
        );
      })}
      {missing.slice(
        0,
        Math.max(
          0,
          ROW_LIMIT - alerts.length,
        ),
      ).map(paper => (
        <DashboardListRow
          key={`${paper.vehicleId}-${paper.documentType}`}
          visual={<RowIcon icon={FileWarning} />}
          title={paper.documentName}
          subtitle={paper.vehicleRegistrationNumber || paper.vehiclePlateNumber || undefined}
          right={<RowPill className="border-warning/30 text-warning">Not on file</RowPill>}
        />
      ))}
    </DashboardListCard>
  );
}
