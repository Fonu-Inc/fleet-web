import type { InstallerJobDetail } from "@truckmoov/api/auth";
import { Eye } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/shadcn/table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/shadcn/tabs";
import { DeviceGuideSection } from "@/features/jobs/components/ui/DeviceGuideSection";
import {
  DeviceSetupSummary, UnitSetupPanel,
} from "@/features/jobs/components/ui/DeviceSetup";
import { DetailTile } from "@/features/jobs/components/ui/InfoTile";
import { useJobVerification } from "@/features/jobs/hooks/useJobVerification";
import { guideForDevice } from "@/features/jobs/utils/deviceGuide";
import { SETUP_STATE } from "@/features/jobs/utils/deviceSetup";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";

type Unit = InstallerJobDetail["units"][number];

/** Make and model over the registration (change log #30). */
function VehicleCell({ unit }: { unit: Unit }) {
  if (!unit.vehicle)
    return <span className="text-muted-foreground">-</span>;
  return (
    <>
      <p className="text-sm font-medium">{`${unit.vehicle.make} ${unit.vehicle.model}`}</p>
      <p className="text-xs text-muted-foreground">{unit.vehicle.registrationNumber}</p>
    </>
  );
}

/** Manufacturer and model over the IMEI, never the device ID (change log #31). */
function DeviceCell({ unit }: { unit: Unit }) {
  if (!unit.device)
    return <span className="text-muted-foreground">-</span>;
  return (
    <>
      <p className="text-sm">{`${unit.device.manufacturer} ${unit.device.model}`.trim() || "-"}</p>
      {unit.device.imei && <p className="font-mono text-[11px] text-muted-foreground">{`IMEI ${unit.device.imei}`}</p>}
    </>
  );
}

/**
 * The design's Vehicles / Devices / SIMs tabs for a job's units (`qme`), with the vehicle and
 * device detail dialogs. The design has no device brand; the manufacturer stands in for it.
 *
 * `setup` adds device setup: "live" on an installation under way (progress, a Device Setup column
 * and each device's setup in its details), "recorded" on a completed report (the column only,
 * "—" where no setup was recorded).
 *
 * ponytail: the design applies this to platform-assigned jobs only, but the API can't tell them
 * from partner-assigned ones, so every job gets it.
 */
export function InstallationUnitsTabs({
  job, setup,
}: {
  job: InstallerJobDetail; setup?: "live" | "recorded";
}) {
  const units = job.units;
  const verification = useJobVerification(job);
  const [
    openIndex,
    setOpenIndex,
  ] = useState<number | null>(null);
  const open = units.find(u => u.index === openIndex) ?? null;
  const [
    deviceIndex,
    setDeviceIndex,
  ] = useState<number | null>(null);
  const device = units.find(u => u.index === deviceIndex) ?? null;
  const deviceGuide = guideForDevice(
    job.deviceGuides,
    device?.device,
  );

  const setupCell = (u: Unit) => {
    if (setup === "recorded") {
      const recorded = u.device?.verificationStatus;
      return recorded
        ? <StatusBadge value={SETUP_STATE[recorded]} />
        : <span className="text-muted-foreground">—</span>;
    }
    return <StatusBadge value={SETUP_STATE[verification.statusOf(u)]} />;
  };

  return (
    <>
      {setup === "live" && (
        <div className="mb-4">
          <DeviceSetupSummary
            job={job}
            verification={verification}
          />
        </div>
      )}
      <Tabs defaultValue="vehicles">
        <TabsList className="grid w-full grid-cols-3 sm:inline-grid sm:w-auto">
          <TabsTrigger value="vehicles">Vehicles</TabsTrigger>
          <TabsTrigger value="devices">Devices</TabsTrigger>
          <TabsTrigger value="sims">SIMs</TabsTrigger>
        </TabsList>
        <TabsContent
          value="vehicles"
          className="mt-4"
        >
          <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Registration</TableHead>
                  <TableHead>Make / Model</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Device to fit</TableHead>
                  {setup && <TableHead>Device Setup</TableHead>}
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {units.map(u => (
                  <TableRow key={`v-${u.index}`}>
                    <TableCell className="font-medium">{u.vehicle?.registrationNumber ?? "-"}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {u.vehicle ? `${u.vehicle.make} ${u.vehicle.model}` : "-"}
                    </TableCell>
                    <TableCell>{u.vehicle?.vehicleType ?? "-"}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <DeviceCell unit={u} />
                    </TableCell>
                    {setup && <TableCell>{setupCell(u)}</TableCell>}
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setOpenIndex(u.index)}
                      >
                        <Eye className="mr-1.5 h-4 w-4" />
                        {" "}
                        View details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
        <TabsContent
          value="devices"
          className="mt-4"
        >
          <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>IMEI</TableHead>
                  <TableHead>Brand</TableHead>
                  <TableHead>Manufacturer / Model</TableHead>
                  <TableHead>SIM attached</TableHead>
                  <TableHead>Vehicle</TableHead>
                  {setup && <TableHead>Device Setup</TableHead>}
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {units.map(u => (
                  <TableRow key={`d-${u.index}`}>
                    <TableCell className="font-mono text-xs">{u.device?.imei ?? "-"}</TableCell>
                    <TableCell className="whitespace-nowrap">{u.device?.manufacturer || "-"}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {u.device ? `${u.device.manufacturer} ${u.device.model}` : "-"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {u.sim
                        ? (
                            <div>
                              <p className="text-sm">{u.sim.msisdn ?? u.sim.iccid}</p>
                              <p className="text-[11px] text-muted-foreground">{u.sim.carrier}</p>
                            </div>
                          )
                        : <span className="text-muted-foreground">Not attached</span>}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <VehicleCell unit={u} />
                    </TableCell>
                    {setup && (
                      <TableCell data-testid={`device-setup-state-${u.index}`}>{setupCell(u)}</TableCell>
                    )}
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!u.device}
                        onClick={() => setDeviceIndex(u.index)}
                        data-testid={`device-details-${u.index}`}
                      >
                        <Eye className="mr-1.5 h-4 w-4" />
                        {" "}
                        View details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
        <TabsContent
          value="sims"
          className="mt-4"
        >
          <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ICCID</TableHead>
                  <TableHead>IMSI</TableHead>
                  <TableHead>Phone number</TableHead>
                  <TableHead>Carrier</TableHead>
                  <TableHead>Device attached</TableHead>
                  <TableHead>Vehicle</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!units.some(u => u.sim) && (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-8 text-center text-sm text-muted-foreground"
                    >
                      No SIMs attached to this job.
                    </TableCell>
                  </TableRow>
                )}
                {units.map(u => u.sim
                  ? (
                      <TableRow key={`s-${u.index}`}>
                        <TableCell className="font-mono text-xs">{u.sim.iccid}</TableCell>
                        <TableCell className="font-mono text-xs">{u.sim.imsi ?? "-"}</TableCell>
                        <TableCell className="whitespace-nowrap">{u.sim.msisdn ?? "-"}</TableCell>
                        <TableCell>{u.sim.carrier}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <DeviceCell unit={u} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <VehicleCell unit={u} />
                        </TableCell>
                      </TableRow>
                    )
                  : null)}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog
        open={!!open}
        onOpenChange={o => !o && setOpenIndex(null)}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{open.vehicle?.registrationNumber ?? `Unit ${open.index + 1}`}</DialogTitle>
                <DialogDescription>Vehicle and the device to be fitted in it.</DialogDescription>
              </DialogHeader>
              <div className="space-y-5">
                <section>
                  <p className="text-sm font-semibold">Vehicle details</p>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <DetailTile
                      label="Registration number"
                      value={open.vehicle?.registrationNumber}
                    />
                    <DetailTile
                      label="Vehicle type"
                      value={open.vehicle?.vehicleType}
                    />
                    <DetailTile
                      label="Make"
                      value={open.vehicle?.make}
                    />
                    <DetailTile
                      label="Model"
                      value={open.vehicle?.model}
                    />
                    <DetailTile
                      label="Year"
                      value={open.vehicle?.year}
                    />
                    <DetailTile
                      label="Colour"
                      value={open.vehicle?.colour}
                    />
                    <DetailTile
                      label="Chassis number"
                      value={open.vehicle?.chassisNumber}
                    />
                    <DetailTile
                      label="Engine number"
                      value={open.vehicle?.engineNumber}
                    />
                    <DetailTile
                      label="Engine capacity"
                      value={open.vehicle?.engineCapacity}
                    />
                    <DetailTile
                      label="Odometer reading"
                      value={open.vehicle?.odometer != null ? `${open.vehicle.odometer.toLocaleString()} km` : null}
                    />
                  </div>
                </section>
                <section>
                  <p className="text-sm font-semibold">Device Attached</p>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <DetailTile
                      label="IMEI"
                      value={open.device?.imei}
                    />
                    <DetailTile
                      label="Manufacturer"
                      value={open.device?.manufacturer}
                    />
                    <DetailTile
                      label="Model"
                      value={open.device?.model}
                    />
                    <DetailTile
                      label="SIM phone number"
                      value={open.sim?.msisdn}
                    />
                    <DetailTile
                      label="SIM carrier"
                      value={open.sim?.carrier}
                    />
                  </div>
                </section>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!device?.device}
        onOpenChange={o => !o && setDeviceIndex(null)}
      >
        <DialogContent
          className="max-h-[88vh] overflow-y-auto sm:max-w-3xl"
          data-testid="device-details-dialog"
        >
          {device?.device && (
            <>
              <DialogHeader>
                <DialogTitle>{`${device.device.manufacturer} ${device.device.model}`}</DialogTitle>
                <DialogDescription>
                  {`This device, how to fit it and how to set it up, for vehicle ${device.vehicle?.registrationNumber ?? `Unit ${device.index + 1}`}.`}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-6">
                <section>
                  <p className="text-sm font-semibold">Device details</p>
                  <div className="mt-2 grid gap-3 sm:grid-cols-3">
                    <DetailTile
                      label="IMEI"
                      value={device.device.imei}
                    />
                    <DetailTile
                      label="Brand"
                      value={deviceGuide?.brand || device.device.manufacturer}
                    />
                    <DetailTile
                      label="Manufacturer"
                      value={device.device.manufacturer}
                    />
                    <DetailTile
                      label="Model"
                      value={device.device.model}
                    />
                    <DetailTile
                      label="Vehicle"
                      value={device.vehicle ? `${device.vehicle.registrationNumber} · ${device.vehicle.make} ${device.vehicle.model}` : null}
                    />
                    <DetailTile
                      label="SIM attached"
                      value={device.sim ? `${device.sim.msisdn ?? device.sim.iccid} · ${device.sim.carrier}` : "Not attached"}
                    />
                  </div>
                </section>
                {setup === "live" && (
                  <UnitSetupPanel
                    job={job}
                    unit={device}
                    verification={verification}
                  />
                )}
                <DeviceGuideSection
                  jobId={job.id}
                  unitIndex={device.index}
                  live={job.status === "in_progress"}
                  setup={job.commandSetup}
                  manufacturer={device.device.manufacturer}
                  model={device.device.model}
                  deviceType={device.device.deviceType}
                  guide={deviceGuide}
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
