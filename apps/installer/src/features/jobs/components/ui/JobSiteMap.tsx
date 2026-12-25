import {
  MAP_ATTRIBUTION, MAP_TILES_LIGHT,
} from "@truckmoov/reusables/lib/map";
import L from "leaflet";
import {
  useEffect, useRef,
} from "react";
import { cn } from "@/lib/utils";
import "leaflet/dist/leaflet.css";

const SITE_ICON = L.divIcon({
  className: "",
  iconSize: [
    32,
    32,
  ],
  html: `<span class="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-primary text-primary-foreground shadow-md"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12"/><path d="M6 14h12"/><rect width="12" height="12" x="6" y="10"/></svg></span>`,
});

/** The job's site on our own map, with the road line to it once there is one. */
export function JobSiteMap({
  site, line, className,
}: {
  site: {
    latitude: number;
    longitude: number;
  };
  line?: [number, number][];
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    latitude, longitude,
  } = site;

  useEffect(
    () => {
      if (!containerRef.current)
        return;
      const map = L.map(
        containerRef.current,
        {
          zoomControl: false,
          scrollWheelZoom: false,
          // One finger must keep scrolling the page; two fingers still zoom the map.
          dragging: !L.Browser.mobile,
        },
      );
      map.attributionControl.setPrefix(false).setPosition("bottomleft");
      const frame = () => line && line.length > 1
        ? map.fitBounds(
            L.latLngBounds(line).extend([
              latitude,
              longitude,
            ]),
            {
              padding: [
                36,
                36,
              ],
              maxZoom: 16,
              animate: false,
            },
          )
        : map.setView(
            [
              latitude,
              longitude,
            ],
            15,
            { animate: false },
          );
      frame();
      L.tileLayer(
        MAP_TILES_LIGHT,
        { attribution: MAP_ATTRIBUTION },
      ).addTo(map);
      if (line && line.length > 1) {
        L.polyline(
          line,
          {
            color: "#111827", weight: 5, interactive: false,
          },
        ).addTo(map);
        L.circleMarker(
          line[0],
          {
            radius: 7, color: "#ffffff", weight: 3, fillColor: "#2563eb", fillOpacity: 1, interactive: false,
          },
        ).addTo(map);
      }
      L.marker(
        [
          latitude,
          longitude,
        ],
        {
          icon: SITE_ICON, interactive: false, keyboard: false,
        },
      ).addTo(map);

      const resizeObserver = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
        frame();
      });
      resizeObserver.observe(containerRef.current);
      return () => {
        resizeObserver.disconnect();
        map.remove();
      };
    },
    [
      latitude,
      longitude,
      line,
    ],
  );

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={line ? "Map of the route to the site" : "Map of the site"}
      // Leaflet's layers use z-indexes up to 1000; isolate keeps them under the header and dialogs.
      className={cn(
        "isolate w-full overflow-hidden rounded-xl border bg-muted",
        className,
      )}
    />
  );
}
