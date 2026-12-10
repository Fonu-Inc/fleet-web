import {
  describe, expect, it,
} from "vitest";
import {
  cargoMeasures, fleetVehicleClass, quantityFromJob,
} from "./jobCargo";

describe(
  "cargoMeasures",
  () => {
    it(
      "sends weights as kg and clears volume",
      () => {
        expect(cargoMeasures(
          2,
          "tons",
        )).toEqual({
          load_weight_kg: 2000, load_volume_m3: 0, packages_count: undefined,
        });
        expect(cargoMeasures(
          10,
          "lbs",
        ).load_weight_kg).toBe(4.536);
        expect(cargoMeasures(
          2.5,
          "kg",
          3,
        ).packages_count).toBe(3);
      },
    );

    it(
      "sends cbm as volume and pallets or boxes as the package count",
      () => {
        expect(cargoMeasures(
          12,
          "cbm",
        )).toEqual({
          load_weight_kg: 0, load_volume_m3: 12, packages_count: undefined,
        });
        expect(cargoMeasures(
          6,
          "pallets",
          9,
        )).toEqual({
          load_weight_kg: 0, load_volume_m3: 0, packages_count: 6,
        });
      },
    );

    it(
      "reads the quantity back for the saved unit",
      () => {
        expect(quantityFromJob({
          cargo_unit: "cbm", load_volume_m3: 12,
        })).toBe(12);
        expect(quantityFromJob({
          cargo_unit: "boxes", packages_count: 40,
        })).toBe(40);
        expect(quantityFromJob({
          cargo_unit: "tons", load_weight_kg: 2000,
        })).toBe(2000);
      },
    );
  },
);

describe(
  "fleetVehicleClass",
  () => {
    it(
      "maps form body types onto fleet classes",
      () => {
        expect(fleetVehicleClass("Any Available Vehicle")).toBeUndefined();
        expect(fleetVehicleClass("Box Truck")).toBe("truck");
        expect(fleetVehicleClass("Van")).toBe("van");
        expect(fleetVehicleClass("Low Loader")).toBe("trailer");
      },
    );
  },
);
