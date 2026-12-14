import type {
  ViolationsQuery, ViolationSubject,
} from "@truckmoov/api/fleet";
import {
  Repeat, ShieldAlert, SlidersHorizontal, TriangleAlert, Users,
} from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { driverViolationTypeLabel } from "@/features/drivers/components/ui/violations/driverViolationsUi";
import { ViolationEventsTab } from "@/features/fleet/components/ui/violations/ViolationEventsTab";
import { quotaLabel } from "@/features/fleet/components/ui/violations/violationsUi";

/** Literal class names so Tailwind keeps them. */
const KPI_TONE = {
  primary: {
    bg: "bg-primary/10", text: "text-primary",
  },
  destructive: {
    bg: "bg-destructive/10", text: "text-destructive",
  },
  warning: {
    bg: "bg-warning/10", text: "text-warning",
  },
  success: {
    bg: "bg-success/10", text: "text-success",
  },
} as const;

type DriverRow = Omit<ViolationSubject, "mostFrequent" | "name"> & {
  name: string; mostFrequent: string;
};

/** Driver Violations → View Details: one driver's KPIs and every violation in the period, with the vehicle driven at the time. */
export function DriverViolationDetailsDialog({
  row,
  periodQuery,
  periodLabel,
  onClose,
}: {
  row: DriverRow | null;
  periodQuery: ViolationsQuery;
  periodLabel: string;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={!!row}
      onOpenChange={open => !open && onClose()}
    >
      <DialogContent className="sm:max-w-[960px] max-h-[85vh] overflow-y-auto">
        {row && (
          <>
            <DialogHeader>
              <DialogTitle>{row.name}</DialogTitle>
              <DialogDescription>{`All violations recorded for this driver, with the vehicle used for each incident · ${periodLabel}`}</DialogDescription>
            </DialogHeader>
            <div className="space-y-5 text-sm min-w-0">
              <div className="rounded-2xl border border-border p-4 flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Users className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold truncate">{row.name}</p>
                  <p className="text-xs text-muted-foreground">{`${row.vehiclesInvolved} ${row.vehiclesInvolved === 1 ? "vehicle" : "vehicles"} involved in incidents`}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {([
                  {
                    label: "Total Violations", value: row.total, Icon: TriangleAlert, tone: "primary",
                  },
                  {
                    label: "Critical", value: row.critical, Icon: ShieldAlert, tone: "destructive",
                  },
                  {
                    label: "Most Frequent", value: row.mostFrequent, Icon: Repeat, tone: "warning",
                  },
                  {
                    label: "Quota Used", value: quotaLabel(row.quota), Icon: SlidersHorizontal, tone: "success",
                  },
                ] as const).map(({
                  label, value, Icon, tone,
                }) => (
                  <div
                    key={label}
                    className="rounded-2xl border border-border p-3 flex items-center gap-3 min-w-0"
                  >
                    <div className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center ${KPI_TONE[tone].bg}`}>
                      <Icon className={`h-5 w-5 ${KPI_TONE[tone].text}`} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground truncate">{label}</p>
                      <p className="text-lg font-semibold truncate">{value}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="min-w-0">
                <ViolationEventsTab
                  scope="driver"
                  query={{
                    ...periodQuery,
                    driverId: row.subjectId,
                  }}
                  typeLabel={driverViolationTypeLabel}
                  description={`Every violation ${row.name} has committed, with the vehicle driven at the time · ${periodLabel}`}
                />
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
