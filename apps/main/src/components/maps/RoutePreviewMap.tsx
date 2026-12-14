import type {
  LatLngExpression, LatLngTuple, Map as LeafletMap,
} from "leaflet";
import { formatHumanDuration } from "@truckmoov/app-core/utils/time-utils";
import {
  MAP_ATTRIBUTION, MAP_TILES_LIGHT,
} from "@truckmoov/reusables/lib/map";
import L from "leaflet";
import {
  Check, Loader2, Minus, Plus, Sparkles,
} from "lucide-react";
import {
  useEffect, useRef,
} from "react";
import { getBrowserCoordinates } from "@/lib/browserLocation";
import "leaflet/dist/leaflet.css";

export type RoutePreviewMapProps = {
  center?: LatLngExpression;
  zoom?: number;
  minZoom?: number;
  maxZoom?: number;
  attributionControl?: boolean;
  className?: string;
  tileUrl?: string;
  tileAttribution?: string;
  markers?: RoutePreviewMapMarker[];
  fitMarkers?: boolean;
  routeCoordinates?: LatLngExpression[];
  /** Road routes to draw, best first (useRoadRoutes); the selected one replaces routeCoordinates. */
  routes?: RoutePreviewMapRoute[];
  selectedRouteIndex?: number;
  /** Shows the route choices when given. */
  onSelectRoute?: (index: number) => void;
  routeLoading?: boolean;
  routeError?: string | null;
  /** Shows an Optimize button that reorders the stops. */
  onOptimize?: () => void;
  isOptimizing?: boolean;
  routeColor?: string;
  onMapReady?: (map: LeafletMap) => void;
};

export type RoutePreviewMapMarker = {
  position: LatLngExpression;
  label?: string;
  color?: string;
  /** Makes the pin draggable; called with the new position when the drag ends. */
  onDragEnd?: (position: {
    lat: number;
    lng: number;
  }) => void;
};

export type RoutePreviewMapRoute = {
  coordinates: LatLngTuple[];
  distanceKm: number;
  durationMinutes: number;
};

const DEFAULT_CENTER: LatLngExpression = [
  6.5244,
  3.3792,
];

function createLocationPin(color: string) {
  return L.divIcon({
    className: "route-preview-map-location-pin",
    html: `
      <svg viewBox="0 0 32 42" width="32" height="42" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M16 1C7.72 1 1 7.72 1 16c0 10.31 15 24.5 15 24.5S31 26.31 31 16C31 7.72 24.28 1 16 1Z" fill="${color}" stroke="#ffffff" stroke-width="2" />
        <circle cx="16" cy="16" r="5.5" fill="#ffffff" />
      </svg>
    `,
    iconSize: [
      32,
      42,
    ],
    iconAnchor: [
      16,
      42,
    ],
    popupAnchor: [
      0,
      -42,
    ],
  });
}

/**
 * Locked Leaflet route preview with light tiles, markers and route drawing. Road routes and
 * stop optimisation come from the caller; this only draws them and offers the choices.
 */
export function RoutePreviewMap({
  center,
  zoom = 12,
  minZoom = 3,
  maxZoom = 19,
  attributionControl = true,
  className,
  tileUrl = MAP_TILES_LIGHT,
  tileAttribution = MAP_ATTRIBUTION,
  markers = [],
  fitMarkers = false,
  routeCoordinates = [],
  routes = [],
  selectedRouteIndex = 0,
  onSelectRoute,
  routeLoading = false,
  routeError = null,
  onOptimize,
  isOptimizing = false,
  routeColor = "#2563eb",
  onMapReady,
}: RoutePreviewMapProps) {
  const initialCenter = center ?? DEFAULT_CENTER;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRefs = useRef<L.Marker[]>([]);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  // The last framing applied, replayed when the container resizes: a map framed while its
  // dialog step was still laying out keeps the wrong zoom otherwise.
  const refitRef = useRef<(() => void) | null>(null);
  const onMapReadyRef = useRef(onMapReady);

  onMapReadyRef.current = onMapReady;
  const onSelectRouteRef = useRef(onSelectRoute);
  onSelectRouteRef.current = onSelectRoute;

  const selectedRoute = routes[selectedRouteIndex] ?? routes[0] ?? null;
  const displayedRouteCoordinates = selectedRoute?.coordinates ?? routeCoordinates;

  useEffect(
    () => {
      if (!containerRef.current || mapRef.current)
        return;

      const map = L.map(
        containerRef.current,
        {
          minZoom,
          maxZoom,
          zoomControl: false,
          dragging: false,
          scrollWheelZoom: false,
          doubleClickZoom: false,
          touchZoom: false,
          boxZoom: false,
          keyboard: false,
          attributionControl,
        },
      ).setView(
        initialCenter,
        zoom,
      );

      L.tileLayer(
        tileUrl,
        {
          attribution: tileAttribution,
          minZoom,
          maxZoom,
        },
      ).addTo(map);

      mapRef.current = map;
      onMapReadyRef.current?.(map);
      // Dialogs and wizard steps change the container's size after mount; Leaflet leaves
      // untiled grey bands unless told.
      const resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
        refitRef.current?.();
      });
      resizeObserver.observe(containerRef.current);

      return () => {
        resizeObserver.disconnect();
        map.remove();
        mapRef.current = null;
        markerRefs.current = [];
        routeLayerRef.current = null;
      };
    // Map construction options are intentionally read only on mount.
    },
    [],
  );

  // Callers pass a fresh array each render; only a real move should pan the map, or it jumps
  // away from the drawn route whenever anything else on the form changes.
  const centerKey = center ? L.latLng(center).toString() : "";
  const centerRef = useRef(center);
  centerRef.current = center;
  useEffect(
    () => {
      if (centerRef.current) {
        mapRef.current?.setView(
          centerRef.current,
          zoom,
        );
      }
    },
    [
      centerKey,
      zoom,
    ],
  );

  useEffect(
    () => {
      if (centerKey)
        return;

      let isActive = true;
      void getBrowserCoordinates().then((coordinates) => {
        if (isActive && coordinates && mapRef.current) {
          mapRef.current.setView(
            [
              coordinates.lat,
              coordinates.lng,
            ],
            zoom,
          );
        }
      });

      return () => {
        isActive = false;
      };
    },
    [
      centerKey,
      zoom,
    ],
  );

  useEffect(
    () => {
      const map = mapRef.current;
      if (!map)
        return;

      markerRefs.current.forEach(marker => marker.remove());
      markerRefs.current = markers.map((markerConfig) => {
        const marker = L.marker(
          markerConfig.position,
          {
            icon: createLocationPin(markerConfig.color ?? "#16a34a"),
            draggable: Boolean(markerConfig.onDragEnd),
          },
        ).addTo(map);
        if (markerConfig.onDragEnd) {
          const onDragEnd = markerConfig.onDragEnd;
          marker.on(
            "dragend",
            () => {
              const {
                lat, lng,
              } = marker.getLatLng();
              onDragEnd({
                lat,
                lng,
              });
            },
          );
        }

        if (markerConfig.label)
          marker.bindPopup(markerConfig.label);
        return marker;
      });

      if (fitMarkers && !selectedRoute) {
        refitRef.current = null;
        if (markers.length === 1) {
          map.setView(
            markers[0].position,
            Math.max(
              zoom,
              15,
            ),
          );
        }
        else if (markers.length > 1) {
          const bounds = L.latLngBounds(markers.map(marker => L.latLng(marker.position)));
          refitRef.current = () => map.fitBounds(
            bounds,
            {
              padding: [
                60,
                60,
              ], maxZoom: 15,
            },
          );
          refitRef.current();
        }
      }
    },
    [
      fitMarkers,
      markers,
      selectedRoute,
      zoom,
    ],
  );

  useEffect(
    () => {
      const map = mapRef.current;
      if (!map)
        return;

      routeLayerRef.current?.remove();
      routeLayerRef.current = null;

      if (displayedRouteCoordinates.length < 2)
        return;

      const otherRoutes = routes.flatMap((route, index) => route === selectedRoute
        ? []
        : [
            L.polyline(
              route.coordinates,
              {
                color: "#64748b",
                weight: 5,
                opacity: 0.55,
                lineCap: "round",
                lineJoin: "round",
              },
            ).on(
              "click",
              () => onSelectRouteRef.current?.(index),
            ),
          ]);
      routeLayerRef.current = L.layerGroup([
        ...otherRoutes,
        L.polyline(
          displayedRouteCoordinates,
          {
            color: "#ffffff",
            weight: 9,
            opacity: 0.9,
            lineCap: "round",
            lineJoin: "round",
          },
        ),
        L.polyline(
          displayedRouteCoordinates,
          {
            color: routeColor,
            weight: 5,
            opacity: 1,
            lineCap: "round",
            lineJoin: "round",
          },
        ),
      ]).addTo(map);

      const routeBounds = L.latLngBounds(routes.length > 0 ? routes.flatMap(route => route.coordinates) : displayedRouteCoordinates);
      refitRef.current = () => map.fitBounds(
        routeBounds,
        {
          padding: [
            70,
            70,
          ],
          maxZoom: 16,
        },
      );
      refitRef.current();
    },
    [
      displayedRouteCoordinates,
      routes,
      selectedRoute,
      routeColor,
    ],
  );

  return (
    <div
      className={`relative overflow-hidden ${className ?? ""}`}
      style={{
        height: "100%", width: "100%", background: "#f8fafc",
      }}
    >
      <div
        ref={containerRef}
        className="absolute inset-0"
      />

      <div className="absolute left-3 top-3 z-[1000] overflow-hidden rounded-md border border-border bg-card text-card-foreground shadow-md">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          className="flex h-9 w-9 items-center justify-center transition-colors hover:bg-muted"
          aria-label="Zoom in"
          title="Zoom in"
        >
          <Plus className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          className="flex h-9 w-9 items-center justify-center border-t border-border transition-colors hover:bg-muted"
          aria-label="Zoom out"
          title="Zoom out"
        >
          <Minus className="h-5 w-5" />
        </button>
      </div>

      {(onSelectRoute || onOptimize || routeLoading || routeError) && (
        <div className="absolute right-3 top-3 z-[1000] flex max-w-[calc(100%-4.5rem)] flex-col items-end gap-2">
          {onSelectRoute && routes.length > 0 && (
            <div
              className="flex max-w-full gap-1 overflow-x-auto rounded-lg border border-border bg-card/95 p-1 text-card-foreground shadow-md backdrop-blur-sm"
              role="radiogroup"
              aria-label="Route options"
            >
              {routes.map((route, index) => {
                const isSelected = selectedRoute === route;
                return (
                  <button
                    key={`${route.distanceKm}-${route.durationMinutes}-${index}`}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => onSelectRoute(index)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-left transition-colors ${
                      isSelected
                        ? "border-primary bg-primary/10"
                        : "border-border bg-muted/40 hover:bg-muted"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/50"
                      }`}
                    >
                      {isSelected && <Check className="h-2.5 w-2.5" />}
                    </span>
                    <span>
                      <span className="block text-[11px] font-medium leading-tight">
                        {index === 0 ? "Recommended" : `Route ${index + 1}`}
                      </span>
                      <span className="block text-[10px] leading-tight text-muted-foreground">
                        {route.distanceKm.toFixed(1)}
                        {" "}
                        km &middot;
                        {" "}
                        {formatHumanDuration(route.durationMinutes * 60)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {routeLoading && (
            <p className="flex items-center gap-1.5 rounded-md border border-border bg-card/95 px-2.5 py-1.5 text-xs text-card-foreground shadow-md">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Finding road route…
            </p>
          )}

          {routeError && !routeLoading && (
            <p className="max-w-xs rounded-md bg-destructive px-2.5 py-1.5 text-xs text-destructive-foreground shadow-md">
              {routeError}
            </p>
          )}

          {onOptimize && (
            <button
              type="button"
              onClick={onOptimize}
              disabled={isOptimizing}
              className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-md transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isOptimizing
                ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )
                : (
                    <Sparkles className="h-4 w-4" />
                  )}
              {isOptimizing ? "Optimising stop order…" : "Optimise stop order"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
