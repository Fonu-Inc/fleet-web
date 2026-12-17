import type { TripPlace } from "@truckmoov/api/tracking";

export function tripCoordinates(p: TripPlace) {
  return `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;
}

/** The place name when known, else the coordinates. */
export function tripPlaceName(p: TripPlace) {
  return p.place?.trim() || tripCoordinates(p);
}
