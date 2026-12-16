import type { InstallerJobDetail } from "@truckmoov/api/auth";
import { downloadBlob } from "@truckmoov/app-core/utils/general-utils";
import {
  Check,
  Cpu,
  Download,
  Signal,
  Truck,
} from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { InfoTile } from "@/features/jobs/components/ui/InfoTile";
import { InstallationUnitsTabs } from "@/features/jobs/components/ui/InstallationUnitsTabs";
import { installationReportHtml } from "@/features/jobs/utils/installationReport";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";

/** Completed jobs: the design's "Installation report" summary (`Cds`). */
export function InstallationReportCard({
  job, time,
}: {
  job: InstallerJobDetail;
  time: string;
}) {
  const c = job.customer;
  const vehicles = job.units.filter(u => u.vehicle).length;
  const devices = job.units.filter(u => u.device).length;
  const sims = job.units.filter(u => u.sim).length;
  const stats = [
    {
      icon: Truck,
      label: "Vehicles fitted",
      value: vehicles,
    },
    {
      icon: Cpu,
      label: "Devices installed",
      value: devices,
    },
    {
      icon: Signal,
      label: "IoT SIMs activated",
      value: sims,
    },
  ];

  const download = () => downloadBlob(
    new Blob(
      [
        installationReportHtml(
          job,
          time,
        ),
      ],
      { type: "text/html" },
    ),
    `installation-report-${job.jobNumber}.html`,
  );

  return (
    <Card className="rounded-2xl">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-xl">Installation report</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">Summary of the completed installation.</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={download}
          >
            <Download className="mr-1.5 h-4 w-4" />
            {" "}
            Download Report
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {stats.map(({
            icon: Icon, label, value,
          }) => (
            <div
              key={label}
              className="flex items-center gap-3 rounded-xl border bg-muted/20 p-4"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
                <p className="truncate text-xl font-bold">{value}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <InfoTile
            label="Company Name"
            value={c.customerName}
          />
          {/* ponytail: the job detail API has no site contact name yet. */}
          <InfoTile
            label="Site Contact Name"
            value={null}
          />
          <InfoTile
            label="Site Contact Phone No."
            value={c.phone}
          />
          <InfoTile
            label="Installation Address"
            value={c.address}
          />
          <InfoTile
            label="Installation Date and Time"
            value={`${c.scheduledDate}, ${time}`}
          />
          <InfoTile
            label="Vehicles · Devices"
            value={`${vehicles} vehicles · ${devices} devices`}
          />
        </div>
        <InstallationUnitsTabs
          job={job}
          setup="recorded"
        />
        <div className="rounded-xl border p-4">
          <p className="text-sm font-semibold">Installation checklist</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {job.checklist.groups.flatMap(g => g.items).map(i => (
              <li
                key={i.key}
                className="flex items-start gap-2 text-sm text-muted-foreground"
              >
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                {" "}
                {i.label}
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
