import type {
  ComplianceDocument, Vehicle,
} from "@truckmoov/api/fleet";
import { useVehiclePapers } from "@truckmoov/api/auth/vehicle-papers";
import { useComplianceDocs } from "@truckmoov/api/fleet";
import { VEHICLE_TYPE_LABELS } from "@truckmoov/app-core/apply/applyTypes";
import {
  fleetPaperStatus,
  PAPER_STATUS_LABEL,
  VEHICLE_PAPERS,
} from "@truckmoov/app-core/apply/vehiclePapers";
import { formatBytes } from "@truckmoov/app-core/utils/general-utils";
import {
  Download, Eye, FileText, Loader2,
} from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { CARD_CLASS } from "@/features/fleet/components/ui/violations/violationsUi";
import { cn } from "@/lib/utils";

const BADGE_CLASS = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize shadow-none";

const STATUS_CLASS: Record<ComplianceDocument["status"], string> = {
  valid: "bg-success/20 text-success border-success/30",
  expiring: "bg-warning/20 text-warning border-warning/30",
  expired: "bg-destructive/20 text-destructive border-destructive/30",
};

const PAPER_CLASS = {
  verified: "bg-success/20 text-success border-success/30",
  review: "bg-warning/20 text-warning border-warning/30",
  failed: "bg-destructive/20 text-destructive border-destructive/30",
  checking: "bg-muted text-muted-foreground border-border",
};

/** The licence, proof of ownership and roadworthiness certificate filed in the app, and whether they cleared. */
function VehiclePapersPanel({ vehicleId }: { vehicleId: string }) {
  const { data } = useVehiclePapers(vehicleId);
  if (!data || (!data.required && data.papers.every(paper => paper.status === "missing")))
    return null;
  return (
    <div className="space-y-2 rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">Vehicle Papers</p>
        <p className={cn(
          "text-xs",
          data.cleared ? "text-success" : "text-muted-foreground",
        )}
        >
          {data.cleared ? "Cleared for device requests" : "Not yet usable for device requests"}
        </p>
      </div>
      {VEHICLE_PAPERS.map((paper) => {
        const filed = data.papers.find(entry => entry.documentType === paper.type);
        const status = fleetPaperStatus(filed?.status);
        return (
          <div
            key={paper.type}
            className="space-y-0.5 text-sm"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">{paper.label}</span>
              <span className={cn(
                BADGE_CLASS,
                status ? PAPER_CLASS[status] : PAPER_CLASS.checking,
              )}
              >
                {status ? PAPER_STATUS_LABEL[status] : "Missing"}
              </span>
            </div>
            {filed?.message && status !== "verified" && <p className="text-xs text-muted-foreground">{filed.message}</p>}
          </div>
        );
      })}
    </div>
  );
}

const LICENCE_TYPES = new Set([
  "vehicle_license",
  "vehicle_licence",
]);

function isVehicleLicence(doc: ComplianceDocument) {
  return LICENCE_TYPES.has(doc.documentType.trim().toLowerCase().replace(
    /[^a-z]+/g,
    "_",
  ));
}

/** The licence in force: the one that expires last. */
function currentLicence(docs: ComplianceDocument[]) {
  return docs
    .filter(isVehicleLicence)
    .sort((a, b) => (b.expiryDate ?? "").localeCompare(a.expiryDate ?? ""))[0] ?? null;
}

function fileExtension(url: string | null) {
  const match = url?.split("?")[0].match(/\.([a-z0-9]+)$/i);
  return match ? match[1].toUpperCase() : null;
}

/** Vehicle Info tab: the vehicle's records and its licence document. */
export function VehicleDetailsInfoTab({ vehicle }: { vehicle: Vehicle }) {
  const plate = vehicle.registrationNumber || vehicle.plateNumber;
  const documentsQuery = useComplianceDocs({ vehicleId: vehicle.id });
  const licence = currentLicence(documentsQuery.data?.data ?? []);
  const rows: [string, string | number | null | undefined][] = [
    [
      "Plate / Registration Number",
      plate,
    ],
    [
      "Type of Vehicle",
      vehicle.type ? VEHICLE_TYPE_LABELS[vehicle.type] : null,
    ],
    [
      "Vehicle Make",
      vehicle.make,
    ],
    [
      "Vehicle Model",
      vehicle.model,
    ],
    [
      "Year",
      vehicle.year,
    ],
    [
      "Engine No",
      vehicle.engineNumber,
    ],
    [
      "VIN (Chassis Number)",
      vehicle.vin,
    ],
    [
      "Color",
      vehicle.color,
    ],
    [
      "ODO Meter Readings",
      vehicle.odometerKm == null ? null : `${vehicle.odometerKm.toLocaleString()} km`,
    ],
    [
      "Type of Purchase",
      vehicle.purchaseType === "new" ? "New" : vehicle.purchaseType === "used" ? "Used" : null,
    ],
  ];
  const extension = licence ? fileExtension(licence.fileUrl) : null;
  const openFile = () => {
    if (licence?.fileUrl) {
      window.open(
        licence.fileUrl,
        "_blank",
        "noopener",
      );
    }
  };
  const downloadFile = () => {
    if (!licence?.fileUrl)
      return;
    const link = document.createElement("a");
    link.href = licence.fileUrl;
    link.download = licence.documentName;
    link.target = "_blank";
    link.rel = "noopener";
    link.click();
  };

  return (
    <div className={CARD_CLASS}>
      <div className="flex flex-col space-y-1.5 p-6 pb-3">
        <h3 className="tracking-tight text-foreground font-display text-sm font-medium">Vehicle Information</h3>
        <p className="text-sm text-muted-foreground mt-1.5">Registration, make, model and identification details.</p>
      </div>
      <div className="p-6 pt-0 space-y-3">
        {rows.map(([
          label,
          value,
        ]) => (
          <div
            key={label}
            className="flex justify-between gap-4 text-sm"
          >
            <span className="text-muted-foreground">{label}</span>
            <span className="text-right break-all font-mono">{value === null || value === undefined || value === "" ? "-" : value}</span>
          </div>
        ))}
        <div className="pt-2">
          <VehiclePapersPanel vehicleId={vehicle.id} />
        </div>
        <div className="pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                {documentsQuery.isLoading
                  ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  : documentsQuery.isError
                    ? <p className="text-sm text-muted-foreground">Could not load the licence document.</p>
                    : licence
                      ? (
                          <>
                            <p className="truncate text-sm font-medium">{licence.documentName}</p>
                            <p className="text-xs text-muted-foreground">
                              {[
                                "Vehicle License Document",
                                extension,
                                licence.fileSize == null ? null : formatBytes(licence.fileSize),
                              ].filter(Boolean).join(" · ")}
                            </p>
                          </>
                        )
                      : <p className="text-sm text-muted-foreground">No vehicle licence uploaded</p>}
              </div>
            </div>
            {licence && (
              <div className="flex items-center gap-2">
                <div className={cn(
                  BADGE_CLASS,
                  STATUS_CLASS[licence.status],
                )}
                >
                  {licence.status}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!licence.fileUrl}
                  onClick={openFile}
                >
                  <Eye className="mr-2 h-4 w-4" />
                  View Vehicle License
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!licence.fileUrl}
                  onClick={downloadFile}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
