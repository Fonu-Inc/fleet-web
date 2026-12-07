import type { MapLocation } from "@/components/maps/MapLocationInput";
import {
  isInsideNigeria, NIGERIA_OUT_OF_BOUNDS_MESSAGE,
} from "@truckmoov/app-core/geo/nigeria";

/** The error for a typed or picked address whose coordinates are missing or outside Nigeria. */
export function locationError(address: string, lat: number, lng: number) {
  return address.trim() && !isInsideNigeria(
    lat,
    lng,
  ) ? NIGERIA_OUT_OF_BOUNDS_MESSAGE : undefined;
}

/** Hands the picker an address only while its coordinates are valid, so typed text still searches. */
export function pickerValue(address: string, lat: number, lng: number): MapLocation {
  return isInsideNigeria(
    lat,
    lng,
  ) ? {
        address, lat, lng,
      } : {
        address: "", lat: 0, lng: 0,
      };
}

/** Straight-line distance in km between two points (haversine). */
export function straightLineKm(a: {
  lat: number; lng: number;
}, b: {
  lat: number; lng: number;
}) {
  const rad = (deg: number) => deg * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The design's route estimate: straight-line legs at an average 50 km/h. */
export function estimateRoute(points: Array<{
  lat: number; lng: number;
}>, now = Date.now()) {
  if (points.length < 2)
    return null;
  let km = 0;
  for (let i = 0; i < points.length - 1; i++) {
    km += straightLineKm(
      points[i],
      points[i + 1],
    );
  }
  const minutes = Math.max(
    1,
    Math.round(km / 50 * 60),
  );
  return {
    km, minutes, eta: new Date(now + minutes * 60_000),
  };
}
