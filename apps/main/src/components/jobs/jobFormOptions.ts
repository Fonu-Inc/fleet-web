// The design app's option lists (fleetflow `Fks`, `Bks`, `$ks`, `Uks`, `zks`).

export const CARGO_CATEGORIES = [
  "Food",
  "Electronics",
  "Furniture",
  "Chemicals",
  "Medical Supplies",
  "General Goods",
  "Fragile Goods",
  "Textiles",
  "Automotive Parts",
  "Other",
] as const;

export const CARGO_UNITS = [
  "kg",
  "tons",
  "lbs",
  "cbm",
  "pallets",
  "boxes",
] as const;

export const VEHICLE_TYPES = [
  "Any Available Vehicle",
  "Pickup Truck",
  "Van",
  "Box Truck",
  "Flatbed Truck",
  "Refrigerated Truck",
  "Tanker",
  "Trailer",
  "Low Loader",
] as const;

export const SPECIAL_HANDLING = [
  "Fragile",
  "Refrigerated",
  "Hazardous",
  "High Value",
  "Oversized",
  "Keep Upright",
  "Temperature Controlled",
  "Requires Crane",
  "Requires Forklift",
  "Do Not Stack",
  "Other",
] as const;

export const EQUIPMENT_OPTIONS = [
  "Crane",
  "Forklift",
  "Pallet Jack",
  "Liftgate",
  "Dolly",
  "Other",
] as const;

export const MAX_FILE_BYTES = 3 * 1024 * 1024;

export const ANY_VEHICLE_TYPE = "Any Available Vehicle";

/** Units that are not weights: the number typed is stored as given. */
export const NON_WEIGHT_UNITS: readonly string[] = [
  "cbm",
  "pallets",
  "boxes",
];
