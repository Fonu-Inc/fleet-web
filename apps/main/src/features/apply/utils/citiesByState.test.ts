import {
  CITIES_BY_STATE, NIGERIAN_STATES,
} from "@truckmoov/api/auth";
import { TOWNS_BY_LGA } from "@truckmoov/app-core/address/nigeriaTowns";

it(
  "lists LGAs for every API state, 774 in all",
  () => {
    for (const state of NIGERIAN_STATES) {
      expect(
        CITIES_BY_STATE[state],
        state,
      ).not.toHaveLength(0);
    }
    expect(Object.values(CITIES_BY_STATE).flat()).toHaveLength(774);
  },
);

it(
  "keys towns by real states and their LGAs, every state included",
  () => {
    expect(Object.keys(TOWNS_BY_LGA).sort()).toEqual([...NIGERIAN_STATES].sort());
    for (const [
      state,
      lgas,
    ] of Object.entries(TOWNS_BY_LGA)) {
      for (const lga of Object.keys(lgas)) {
        expect(
          CITIES_BY_STATE[state],
          `${state} / ${lga}`,
        ).toContain(lga);
      }
    }
  },
);
