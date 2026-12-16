import type { VehiclesFilterValue } from "./VehiclesFilterDialog";

export function buildDefaultVehiclesFilterValue(): VehiclesFilterValue {
  return {
    statusEnabled: false,
    status: "all",
    typeEnabled: false,
    type: "all",
    yearEnabled: false,
    yearRange: [
      0,
      0,
    ],
  };
}

/** Filters set in the popover (Type, Year); the status select shows its own value. */
export function countActiveVehicleFilters(value: VehiclesFilterValue): number {
  let n = 0;
  if (value.typeEnabled && value.type !== "all")
    n++;
  if (value.yearEnabled)
    n++;
  return n;
}
