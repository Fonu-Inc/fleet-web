import type {
  Vehicle, VehicleInput, VehiclePurchaseType, VehicleType,
} from "@truckmoov/api/fleet";
import { GOODS_VEHICLE_TYPES } from "@truckmoov/app-core/apply/applyTypes";

/** Numbers are kept as typed text so an unknown value stays empty instead of becoming 0 or this year. */
export type VehicleFormValues = {
  /** One number: the plate is the registration number. */
  plateNumber: string;
  vin: string;
  make: string;
  model: string;
  year: string;
  type: VehicleType | "";
  /** In tons; only for goods vehicles. */
  capacity: string;
  engineNumber: string;
  color: string;
  purchaseType: VehiclePurchaseType | "";
};

const text = (value: number | null | undefined) => (value === null || value === undefined ? "" : String(value));
const numberOrNull = (value: string) => (value.trim() === "" ? null : Number(value));
const textOrNull = (value: string) => value.trim() || null;

export function carriesGoods(type: string): boolean {
  return GOODS_VEHICLE_TYPES.includes(type);
}

/** A stored capacity in tons; null for volume and pallet capacities, which tons can't express. */
function capacityTons(vehicle: Vehicle): number | null {
  if (vehicle.capacity === null || vehicle.capacity === undefined)
    return null;
  switch (vehicle.capacityUnit ?? "tons") {
    case "tons":
      return vehicle.capacity;
    case "kg":
      return Math.round(vehicle.capacity / 10) / 100;
    case "lb":
      return Math.round(vehicle.capacity * 0.045359237) / 100;
    default:
      return null;
  }
}

/** The edit form's starting values for a server vehicle. */
export function toVehicleFormValue(vehicle: Vehicle): VehicleFormValues {
  return {
    plateNumber: vehicle.plateNumber || vehicle.registrationNumber,
    vin: vehicle.vin ?? "",
    make: vehicle.make ?? "",
    model: vehicle.model,
    year: text(vehicle.year),
    type: vehicle.type ?? "",
    capacity: text(capacityTons(vehicle)),
    engineNumber: vehicle.engineNumber ?? "",
    color: vehicle.color ?? "",
    purchaseType: vehicle.purchaseType ?? "",
  };
}

function capacityFields(values: VehicleFormValues): Pick<VehicleInput, "capacity" | "capacityUnit"> {
  const capacity = carriesGoods(values.type) ? numberOrNull(values.capacity) : null;
  return capacity === null ? {} : {
    capacity, capacityUnit: "tons",
  };
}

/** The POST body; empty optional fields are left out. */
export function toVehicleCreate(values: VehicleFormValues): VehicleInput {
  return {
    plateNumber: values.plateNumber,
    registrationNumber: values.plateNumber,
    vin: values.vin,
    make: values.make,
    model: values.model,
    year: numberOrNull(values.year) ?? undefined,
    type: values.type || undefined,
    ...capacityFields(values),
    engineNumber: textOrNull(values.engineNumber) ?? undefined,
    color: textOrNull(values.color) ?? undefined,
    purchaseType: values.purchaseType || undefined,
    status: "active",
  };
}

/** The PATCH body. An optional field left empty is sent as null only when it held a value before. */
export function toVehicleUpdate(values: VehicleFormValues, original: Vehicle): Partial<VehicleInput> {
  const cleared = <T>(next: T | null, before: unknown) => (next === null && (before === null || before === undefined) ? undefined : next);
  const capacity = capacityFields(values);
  // A volume or pallet capacity has no tons field to show, so leaving it empty keeps it.
  const keepsCapacity = carriesGoods(values.type) && values.capacity.trim() === "" && capacityTons(original) === null;
  return {
    plateNumber: values.plateNumber,
    registrationNumber: values.plateNumber,
    vin: values.vin,
    make: values.make,
    model: values.model,
    year: cleared(
      numberOrNull(values.year),
      original.year,
    ),
    type: values.type || undefined,
    ...(capacity.capacity !== undefined
      ? capacity
      : keepsCapacity
        ? {}
        : {
            capacity: cleared(
              null,
              original.capacity,
            ),
          }),
    engineNumber: cleared(
      textOrNull(values.engineNumber),
      original.engineNumber,
    ),
    color: cleared(
      textOrNull(values.color),
      original.color,
    ),
    purchaseType: cleared(
      values.purchaseType || null,
      original.purchaseType,
    ),
  };
}
