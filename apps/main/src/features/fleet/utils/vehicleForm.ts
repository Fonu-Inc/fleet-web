import type {
  CapacityUnit, Vehicle, VehicleInput, VehiclePurchaseType, VehicleType,
} from "@truckmoov/api/fleet";

/** Numbers are kept as typed text so an unknown value stays empty instead of becoming 0 or this year. */
export type VehicleFormValues = {
  requireYear: boolean;
  plateNumber: string;
  vin: string;
  registrationNumber: string;
  make: string;
  model: string;
  year: string;
  type: VehicleType;
  capacity: string;
  capacityUnit: CapacityUnit;
  engineNumber: string;
  color: string;
  engineCapacityCc: string;
  purchaseType: VehiclePurchaseType | "";
};

const text = (value: number | null | undefined) => (value === null || value === undefined ? "" : String(value));
const numberOrNull = (value: string) => (value.trim() === "" ? null : Number(value));
const textOrNull = (value: string) => value.trim() || null;

/** "2800", "2,800 cc", "2.8L" -> 2800. NaN when unreadable, null when empty. */
export function parseEngineCc(value: string): number | null {
  const text = value.trim().toLowerCase().replace(
    /\s+/g,
    "",
  ).replace(
    /,(?=\d{3}(?!\d))/g,
    "",
  );
  if (text === "")
    return null;
  const match = /^(\d+(?:\.\d+)?)(l|litres?|liters?|cc|cm3)?$/.exec(text);
  if (!match)
    return Number.NaN;
  const amount = Number(match[1]);
  // A bare number under 50 is litres; nothing on the road has a 50-litre engine.
  const litres = match[2] ? ![
    "cc",
    "cm3",
  ].includes(match[2]) : amount < 50;
  return litres ? Math.round(amount * 1000) : amount;
}

/** The edit form's starting values for a server vehicle. */
export function toVehicleFormValue(vehicle: Vehicle): VehicleFormValues {
  return {
    requireYear: false,
    plateNumber: vehicle.plateNumber ?? "",
    vin: vehicle.vin ?? "",
    registrationNumber: vehicle.registrationNumber,
    make: vehicle.make ?? "",
    model: vehicle.model,
    year: text(vehicle.year),
    type: vehicle.type ?? "truck",
    capacity: text(vehicle.capacity),
    capacityUnit: vehicle.capacityUnit ?? "tons",
    engineNumber: vehicle.engineNumber ?? "",
    color: vehicle.color ?? "",
    engineCapacityCc: text(vehicle.engineCapacityCc),
    purchaseType: vehicle.purchaseType ?? "",
  };
}

/** The POST body; empty optional fields are left out. */
export function toVehicleCreate(values: VehicleFormValues): VehicleInput {
  return {
    plateNumber: values.plateNumber,
    registrationNumber: values.registrationNumber,
    vin: values.vin,
    make: values.make,
    model: values.model,
    year: numberOrNull(values.year) ?? undefined,
    type: values.type,
    capacity: numberOrNull(values.capacity) ?? undefined,
    capacityUnit: values.capacityUnit,
    engineNumber: textOrNull(values.engineNumber) ?? undefined,
    color: textOrNull(values.color) ?? undefined,
    engineCapacityCc: parseEngineCc(values.engineCapacityCc) ?? undefined,
    purchaseType: values.purchaseType || undefined,
    status: "active",
  };
}

/** The PATCH body. An optional field left empty is sent as null only when it held a value before. */
export function toVehicleUpdate(values: VehicleFormValues, original: Vehicle): Partial<VehicleInput> {
  const cleared = <T>(next: T | null, before: unknown) => (next === null && (before === null || before === undefined) ? undefined : next);
  return {
    plateNumber: values.plateNumber,
    registrationNumber: values.registrationNumber,
    vin: values.vin,
    make: values.make,
    model: values.model,
    year: cleared(
      numberOrNull(values.year),
      original.year,
    ),
    type: values.type,
    capacity: cleared(
      numberOrNull(values.capacity),
      original.capacity,
    ),
    capacityUnit: values.capacityUnit,
    engineNumber: cleared(
      textOrNull(values.engineNumber),
      original.engineNumber,
    ),
    color: cleared(
      textOrNull(values.color),
      original.color,
    ),
    engineCapacityCc: cleared(
      parseEngineCc(values.engineCapacityCc),
      original.engineCapacityCc,
    ),
    purchaseType: cleared(
      values.purchaseType || null,
      original.purchaseType,
    ),
  };
}
