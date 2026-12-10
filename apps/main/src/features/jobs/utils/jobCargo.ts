import type { DispatchJob } from "@truckmoov/api/dispatch";
import type { VehicleType } from "@truckmoov/api/fleet";

const KG_PER_UNIT: Record<string, number> = {
  kg: 1, tons: 1000, lbs: 0.45359237,
};
const PACKAGE_UNITS = [
  "pallets",
  "boxes",
];

export function isWeightUnit(unit?: string) {
  return (unit || "kg") in KG_PER_UNIT;
}

export function isPackageUnit(unit?: string) {
  return PACKAGE_UNITS.includes(unit ?? "");
}

/** What the quantity field is called for the chosen unit. */
export function quantityLabel(unit?: string) {
  if (isWeightUnit(unit))
    return "Total Weight";
  return unit === "cbm" ? "Total Volume" : "Total Quantity";
}

/**
 * The form's one quantity + unit, sent to the field it means: a weight as kg,
 * cbm as volume, pallets or boxes as the package count (with the unit naming
 * the kind of package). The fields it does not fill are sent as 0 so an edit
 * that changes the unit clears the old measure.
 */
export function cargoMeasures(quantity: number, unit: string | undefined, packagesCount?: number) {
  const chosen = unit || "kg";
  if (isWeightUnit(chosen)) {
    return {
      load_weight_kg: Math.round(quantity * KG_PER_UNIT[chosen] * 1000) / 1000,
      load_volume_m3: 0,
      packages_count: packagesCount || undefined,
    };
  }
  if (chosen === "cbm") {
    return {
      load_weight_kg: 0, load_volume_m3: quantity, packages_count: packagesCount || undefined,
    };
  }
  return {
    load_weight_kg: 0, load_volume_m3: 0, packages_count: quantity,
  };
}

/** The number to show in the quantity field when a saved job is edited. */
export function quantityFromJob(job: Pick<DispatchJob, "cargo_unit" | "load_weight_kg" | "load_volume_m3" | "packages_count">) {
  if (job.cargo_unit === "cbm")
    return job.load_volume_m3 ?? 0;
  if (isPackageUnit(job.cargo_unit))
    return job.packages_count ?? 0;
  return job.load_weight_kg ?? 0;
}

/** The fleet vehicle class (truck, van or trailer) a job form body type ("Box Truck", "Low Loader") needs. */
export function fleetVehicleClass(bodyType?: string | null): VehicleType | undefined {
  const value = bodyType?.trim().toLowerCase();
  if (!value || value === "any available vehicle")
    return undefined;
  if (value === "low loader" || value.includes("trailer"))
    return "trailer";
  if (value.includes("van"))
    return "van";
  return "truck";
}

/** A weight in kg as the details dialog shows it. */
export function weightText(kg?: number | null) {
  if (!kg)
    return "-";
  if (kg < 1000)
    return `${Math.round(kg * 100) / 100} kg`;
  return `${Math.round(kg / 10) / 100} t`;
}
