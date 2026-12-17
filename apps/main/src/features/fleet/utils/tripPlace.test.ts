import {
  describe, expect, it,
} from "vitest";
import {
  tripCoordinates, tripPlaceName,
} from "./tripPlace";

describe(
  "tripPlace",
  () => {
    it(
      "shows the place name when it is known",
      () => {
        expect(tripPlaceName({
          lat: 6.60276, lng: 3.35144, place: "Acme Road, Lagos",
        })).toBe("Acme Road, Lagos");
      },
    );
    it(
      "falls back to coordinates when the name is missing or blank",
      () => {
        expect(tripPlaceName({
          lat: 6.60276, lng: 3.35144,
        })).toBe("6.60276, 3.35144");
        expect(tripPlaceName({
          lat: 6.60778, lng: 3.35468, place: null,
        })).toBe("6.60778, 3.35468");
        expect(tripPlaceName({
          lat: 6.6, lng: 3.35, place: " ",
        })).toBe("6.60000, 3.35000");
      },
    );
    it(
      "formats coordinates to five decimals",
      () => {
        expect(tripCoordinates({
          lat: 6.602764, lng: 3.351441,
        })).toBe("6.60276, 3.35144");
      },
    );
  },
);
