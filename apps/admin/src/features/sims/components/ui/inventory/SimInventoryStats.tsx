import type { SystemSimsSummary } from "@truckmoov/api/auth";
import {
  AlertTriangle,
  CheckCircle,
  Smartphone,
  Wifi,
  XCircle,
} from "lucide-react";
import { KpiTile } from "@/shared/components/ui/KpiTile";
import { EMPTY_VALUE } from "./simInventoryShared";

type SimInventoryStatsProps = {
  summary: SystemSimsSummary | undefined;
  loading: boolean;
};

export function SimInventoryStats({
  summary,
  loading,
}: SimInventoryStatsProps) {
  const value = (count: number | undefined) => count ?? EMPTY_VALUE;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
      <KpiTile
        label="Total SIMs"
        value={value(summary?.total)}
        icon={Wifi}
        loading={loading}
      />
      <KpiTile
        label="Active"
        value={value(summary?.active)}
        icon={CheckCircle}
        tone="success"
        loading={loading}
      />
      <KpiTile
        label="Assigned"
        value={value(summary?.assignedToTenant)}
        icon={Smartphone}
        loading={loading}
      />
      <KpiTile
        label="Unassigned"
        value={value(summary?.unassigned)}
        icon={AlertTriangle}
        tone="warning"
        loading={loading}
      />
      <KpiTile
        label="Suspended"
        value={value(summary?.suspended)}
        icon={XCircle}
        tone="warning"
        loading={loading}
      />
    </div>
  );
}
