import L from "leaflet";

const AT_SITE_METERS = 50;
/** Once near, GPS drift up to here does not count as leaving. */
const STILL_AT_SITE_METERS = 80;
const MAX_ACCURACY_METERS = 50;
const STOPPED_BELOW_MPS = 3;
const CONFIRM_AFTER_MS = 10_000;

/**
 * Says when the installer has arrived, one position at a time. Starting a fitting cannot be undone, so
 * one good position is never enough: another at least 10 seconds later has to agree, with none
 * against it in between. Same rules as the installer app.
 */
export function createArrivalCheck(places: [number, number][]) {
  let nearSince: number | null = null;
  let last: {
    at: L.LatLng;
    time: number;
  } | null = null;

  return ({
    coords, timestamp,
  }: Pick<GeolocationPosition, "coords" | "timestamp">): boolean => {
    // The same position handed over again proves nothing.
    if (last && timestamp <= last.time)
      return false;

    if (!(coords.accuracy <= MAX_ACCURACY_METERS)) {
      nearSince = null;
      return false;
    }

    const at = L.latLng(
      coords.latitude,
      coords.longitude,
    );
    // Browsers often leave speed out. Without an earlier position to measure from, it stays unknown.
    const speed = coords.speed !== null && coords.speed >= 0
      ? coords.speed
      : last ? at.distanceTo(last.at) / ((timestamp - last.time) / 1000) : Infinity;
    last = {
      at, time: timestamp,
    };

    const limit = nearSince === null ? AT_SITE_METERS : STILL_AT_SITE_METERS;
    if (!(speed < STOPPED_BELOW_MPS) || !places.some(place => at.distanceTo(place) <= limit)) {
      nearSince = null;
      return false;
    }
    nearSince ??= timestamp;
    return timestamp - nearSince >= CONFIRM_AFTER_MS;
  };
}
