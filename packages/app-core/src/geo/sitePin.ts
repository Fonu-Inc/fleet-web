import { isInsideNigeria, NIGERIA_BBOX } from "./nigeria";

export type LatLng = { lat: number; lng: number };

/** A pin a person confirmed on the map, and the address (`key`) they confirmed it for. */
export type SitePin = LatLng & { key: string };

/** Where the map opens. `area` names the place shown when the address itself wasn't found. */
export type SiteStart = { point: LatLng; area?: string };

export const PIN_NOT_CONFIRMED = "Confirm the pin on the map before you book.";
export const PIN_OUTSIDE_NIGERIA = "This pin is outside Nigeria. Move it to your site in Nigeria.";

const PHOTON_API_URL = "https://photon.komoot.io/api";

export function sitePinKey(address?: string, state?: string) {
  return `${(address ?? "").trim()}|${(state ?? "").trim()}`.replace(/\s+/g, " ").toLowerCase();
}

/** A pin counts only for the address and state it was confirmed for; changing either voids it. */
export function isSitePinConfirmed(pin: SitePin | null | undefined, address?: string, state?: string) {
  return Boolean(pin) && pin!.key === sitePinKey(address, state);
}

export function sitePinError(pin: SitePin | null | undefined, address?: string, state?: string) {
  if (!pin || !isSitePinConfirmed(pin, address, state))
    return PIN_NOT_CONFIRMED;
  return isInsideNigeria(pin.lat, pin.lng) ? null : PIN_OUTSIDE_NIGERIA;
}

async function findPoint(query: string, signal?: AbortSignal): Promise<LatLng | null> {
  const params = new URLSearchParams({
    q: query,
    limit: "5",
    bbox: `${NIGERIA_BBOX.minLng},${NIGERIA_BBOX.minLat},${NIGERIA_BBOX.maxLng},${NIGERIA_BBOX.maxLat}`,
  });
  const response = await fetch(`${PHOTON_API_URL}?${params}`, { signal });
  if (!response.ok)
    throw new Error("Location search failed");
  const { features } = await response.json() as {
    features: { geometry: { coordinates: [number, number] }; properties: { countrycode?: string } }[];
  };
  const found = features.find(f => f.properties.countrycode?.toUpperCase() === "NG");
  return found ? { lat: found.geometry.coordinates[1], lng: found.geometry.coordinates[0] } : null;
}

/** A search slower than this must not hold up a booking: the person places the pin instead. */
const SEARCH_LIMIT_MS = 8000;

/**
 * The address if the search knows it, else its LGA, else its state; null when none is found.
 * Rejects when the search fails or takes too long: treat that as not found.
 */
export async function findSiteStart(
  { address, lga, state }: { address?: string; lga?: string; state: string },
  signal?: AbortSignal,
): Promise<SiteStart | null> {
  // Not AbortSignal.any: phones older than 2024 lack it.
  const search = new AbortController();
  const stop = () => search.abort();
  const timer = setTimeout(stop, SEARCH_LIMIT_MS);
  signal?.addEventListener("abort", stop);
  try {
    const exact = address ? await findPoint(`${address}, ${state}`, search.signal) : null;
    if (exact)
      return { point: exact };
    for (const area of [lga, state]) {
      const point = area ? await findPoint(area === state ? `${state}, Nigeria` : `${area}, ${state}`, search.signal) : null;
      if (point)
        return { point, area };
    }
    return null;
  }
  finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}
