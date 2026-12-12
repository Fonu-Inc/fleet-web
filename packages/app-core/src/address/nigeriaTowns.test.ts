import {
  describe, expect, it,
} from "vitest";
import {
  exactOption, filterOptions, townsFor,
} from "./nigeriaTowns";

describe("townsFor", () => {
  it("lists the towns of one LGA, not the LGAs", () => {
    expect(townsFor("Lagos", "Amuwo-Odofin")).toEqual(expect.arrayContaining(["Festac Town", "Satellite Town", "Mile 2", "Kirikiri", "Amuwo"]));
    expect(townsFor("Lagos", "Eti Osa")).toEqual(expect.arrayContaining(["Lekki", "Ajah", "Victoria Island", "Ikoyi"]));
    expect(townsFor("FCT", "Abuja Municipal Area Council")).toEqual(expect.arrayContaining(["Garki", "Wuse", "Maitama", "Asokoro", "Gwarinpa"]));
    expect(townsFor("Lagos", "Amuwo-Odofin")).not.toContain("Amuwo-Odofin");
  });

  it("lists every town of the state without an LGA, once each", () => {
    const towns = townsFor("Lagos");
    expect(towns).toEqual(expect.arrayContaining(["Festac Town", "Ikeja", "Lekki", "Surulere"]));
    expect(new Set(towns).size).toBe(towns.length);
  });

  it("is empty for an unknown state or LGA", () => {
    expect(townsFor("Atlantis")).toEqual([]);
    expect(townsFor("Lagos", "Nowhere")).toEqual([]);
  });
});

describe("filterOptions and exactOption", () => {
  it("keeps options containing every typed word", () => {
    expect(filterOptions(["Festac Town", "Satellite Town", "Mile 2"], "town sat")).toEqual(["Satellite Town"]);
    expect(filterOptions(["Festac Town", "Mile 2"], "")).toEqual(["Festac Town", "Mile 2"]);
  });

  it("finds the listed spelling of a typed name", () => {
    expect(exactOption(["Festac Town"], "  festac   town ")).toBe("Festac Town");
    expect(exactOption(["Festac Town"], "Festac")).toBeUndefined();
  });
});
