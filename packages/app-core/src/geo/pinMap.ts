import type { LatLng } from "./sitePin";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

/**
 * The map a person sets a site pin on, without React: the landing page (React 19) and the
 * other apps (React 18) share it.
 *
 * - `drag`: the pin is dragged, or placed by selecting a spot.
 * - `center`: the pin stays in the middle and the map moves under it (full screen on phones).
 * - `still`: a picture of the map, so a finger still scrolls the page.
 */
export type PinMapMode = "drag" | "center" | "still";

/** Further out than this one tap covers streets, so it zooms in instead of placing the pin. */
const PIN_ZOOM = 15;
const POINT_ZOOM = 17;
const AREA_ZOOM = 13;
const NIGERIA = { center: [9.1, 8.7] as [number, number], zoom: 5 };

export function pinSvg(done = false) {
  const mark = done
    ? "<path d=\"m13 20 5 5 9-10\" fill=\"none\" stroke=\"#fff\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"
    : "<circle cx=\"20\" cy=\"19\" r=\"6.5\" fill=\"#14181f\"/>";
  return `<svg aria-hidden="true" width="40" height="52" viewBox="0 0 40 52" style="display:block"><ellipse cx="20" cy="49" rx="8" ry="2.5" fill="#000" fill-opacity=".25"/><path d="M20 49C12 37 3 30 3 19a17 17 0 0 1 34 0c0 11-9 18-17 30Z" fill="${done ? "#0b7a4b" : "#ffc105"}" stroke="#14181f" stroke-width="2.5"/>${mark}</svg>`;
}

const pinIcon = (done: boolean) => L.divIcon({ className: "", iconSize: [40, 52], iconAnchor: [20, 49], html: pinSvg(done) });

const SMALL_SCREEN = "(max-width: 639px), (pointer: coarse)";
/** For useSyncExternalStore: phones and touch screens set the pin on a full screen map. */
export const smallScreen = {
  subscribe(onChange: () => void) {
    const query = window.matchMedia(SMALL_SCREEN);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  },
  matches: () => window.matchMedia(SMALL_SCREEN).matches,
};

export function createPinMap(
  container: HTMLElement,
  { tiles, attribution, mode, onChange }: {
    tiles: string;
    attribution: string;
    mode: PinMapMode;
    /** `close` is false while a `center` map is too far out to point at a gate. */
    onChange?: (point: LatLng, close: boolean) => void;
  },
) {
  const still = mode === "still";
  const map = L.map(container, {
    zoomControl: false,
    // The wheel and one finger keep scrolling the page, except on the full screen map.
    scrollWheelZoom: mode === "center",
    dragging: mode === "center" || (mode === "drag" && !L.Browser.mobile),
    touchZoom: !still,
    doubleClickZoom: mode === "center",
    boxZoom: false,
    keyboard: !still,
  });
  map.attributionControl.setPrefix(false).setPosition("bottomleft");
  L.tileLayer(tiles, { attribution, maxZoom: 19 }).addTo(map);
  if (!still) {
    const zoom = L.control.zoom({ position: "topright" }).addTo(map);
    zoom.getContainer()?.querySelectorAll("a").forEach(a => Object.assign(a.style, { width: "44px", height: "44px", lineHeight: "44px" }));
  }

  let marker: L.Marker | null = null;
  let shown = "";
  let shownDone = false;

  function moveTo(latlng: L.LatLng) {
    marker?.setLatLng(latlng);
    if (map.getZoom() < PIN_ZOOM)
      map.setView(latlng, POINT_ZOOM);
    shown = `${latlng.lat},${latlng.lng}`;
    onChange?.({ lat: latlng.lat, lng: latlng.lng }, true);
  }

  function addMarker(point: LatLng, done: boolean) {
    marker = L.marker(point, { icon: pinIcon(done), draggable: !still, interactive: !still, keyboard: !still }).addTo(map);
    if (still)
      return;
    marker.on("dragend", () => moveTo(marker!.getLatLng()));
    const el = marker.getElement();
    el?.setAttribute("aria-label", "Pin. Drag it, or use the arrow keys");
    el?.addEventListener("keydown", (event) => {
      const step = ({ ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] } as Record<string, [number, number]>)[event.key];
      if (!step)
        return;
      event.preventDefault();
      event.stopPropagation();
      moveTo(map.containerPointToLatLng(map.latLngToContainerPoint(marker!.getLatLng()).add(step)));
    });
  }

  if (mode === "drag") {
    map.on("click", ({ latlng }) => {
      if (map.getZoom() < PIN_ZOOM)
        map.setView(latlng, Math.min(map.getZoom() + 3, POINT_ZOOM));
      else
        moveTo(latlng);
    });
  }
  if (mode === "center") {
    map.on("moveend", () => {
      const { lat, lng } = map.getCenter();
      onChange?.({ lat, lng }, map.getZoom() >= PIN_ZOOM);
    });
  }

  const resizeObserver = new ResizeObserver(() => map.invalidateSize({ animate: false }));
  resizeObserver.observe(container);

  return {
    /** Shows the pin at `point`, or no pin and the `area` around it. */
    show(point: LatLng | null, area: LatLng | null, done = false) {
      const target = point ?? area;
      const next = target ? `${target.lat},${target.lng}` : "nigeria";
      if (!point) {
        marker?.remove();
        marker = null;
      }
      else if (marker) {
        // Only real changes: a form redraw (leaving a field) mid-drag must not reset the pin.
        if (next !== shown)
          marker.setLatLng(point);
        if (done !== shownDone)
          marker.setIcon(pinIcon(done));
      }
      shownDone = done;
      // The person's own move already shows where they put it: don't recentre under them.
      if (next !== shown) {
        shown = next;
        if (target)
          map.setView(target, point ? POINT_ZOOM : AREA_ZOOM, { animate: false });
        else
          map.setView(NIGERIA.center, NIGERIA.zoom, { animate: false });
      }
      if (mode !== "center" && point && !marker)
        addMarker(point, done);
    },
    destroy() {
      resizeObserver.disconnect();
      map.remove();
    },
  };
}
