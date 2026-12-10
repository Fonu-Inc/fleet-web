import type { LatLngTuple } from "leaflet";

/** Decodes a Google-style encoded polyline; Valhalla shapes use precision 6. */
export function decodePolyline(encoded: string, precision = 6): LatLngTuple[] {
  const factor = 10 ** precision;
  const points: LatLngTuple[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1F) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    lat += next();
    lng += next();
    points.push([
      lat / factor,
      lng / factor,
    ]);
  }
  return points;
}
