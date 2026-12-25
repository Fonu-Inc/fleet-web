import type { LatLngTuple } from "leaflet";
import type { RoutePreviewMapRoute } from "@/components/maps/RoutePreviewMap";
import { useQuery } from "@tanstack/react-query";
import { getRoutePreviewQueryOptions } from "@truckmoov/api/dispatch";
import { decodePolyline } from "@truckmoov/app-core/geo/polyline";
import {
  useMemo, useState,
} from "react";
import { useDebouncedValue } from "@/features/data-bundle/utils/dataBundle";

/**
 * Truck road routes through the waypoints in order, from dispatch's Valhalla: the best route
 * first, then up to `alternatives` others. Requests wait until the points stop changing.
 */
export function useRoadRoutes(waypoints: LatLngTuple[], alternatives = 2) {
  const key = waypoints.map(([
    lat,
    lng,
  ]) => `${lat.toFixed(6)},${lng.toFixed(6)}`).join(";");
  const debouncedKey = useDebouncedValue(
    key,
    400,
  );
  const points = useMemo(
    () => (debouncedKey ? debouncedKey.split(";") : []).map((pair) => {
      const [
        latitude,
        longitude,
      ] = pair.split(",").map(Number);
      return {
        latitude, longitude,
      };
    }),
    [debouncedKey],
  );
  const query = useQuery(getRoutePreviewQueryOptions(
    points,
    alternatives,
  ));
  // The choice belongs to one set of points; new points start again from the best route.
  const [
    selection,
    setSelection,
  ] = useState({
    key: "", index: 0,
  });
  const selectedIndex = selection.key === debouncedKey ? selection.index : 0;
  const setSelectedIndex = (index: number) => setSelection({
    key: debouncedKey, index,
  });

  const settled = debouncedKey === key && points.length >= 2;
  const routes = useMemo<RoutePreviewMapRoute[]>(
    () => {
      const preview = query.data?.data;
      if (!preview)
        return [];
      return [
        preview,
        ...(preview.alternatives ?? []),
      ].map(option => ({
        coordinates: option.shapes.flatMap(shape => decodePolyline(shape)),
        distanceKm: option.distance_km,
        durationMinutes: Math.max(
          1,
          Math.round(option.duration_seconds / 60),
        ),
      }));
    },
    [query.data],
  );
  const shown = settled ? routes : [];
  const error = settled && query.isError
    ? (query.error as { statusCode?: number }).statusCode === 422
        ? "No road route joins these points."
        : "Road routing is unavailable right now."
    : null;

  return {
    routes: shown,
    selectedIndex: Math.min(
      selectedIndex,
      Math.max(
        shown.length - 1,
        0,
      ),
    ),
    selectedRoute: shown[selectedIndex] ?? shown[0] ?? null,
    setSelectedIndex,
    loading: waypoints.length >= 2 && (!settled || query.isFetching),
    error,
  };
}
