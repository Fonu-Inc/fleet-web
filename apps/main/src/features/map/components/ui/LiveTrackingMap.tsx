import type {
  Geofence, TrackingStatus, TrackingVehicle,
} from "@truckmoov/api/fleet";
import type { MarkerAnimator } from "../../lib/markerAnimator";
import type { PlaybackChannel } from "../../lib/playback";
import type { VehicleDetail } from "../../lib/vehicleDetails";
import type { TraceOverlay } from "./VehicleHistoryPanel";
import { escapeHtml as esc } from "@truckmoov/app-core/utils/general-utils";
import { formatRelative } from "@truckmoov/app-core/utils/time-utils";
import {
  MAP_ATTRIBUTION, MAP_TILES_LIGHT,
} from "@truckmoov/reusables/lib/map";
import L from "leaflet";
import {
  useEffect, useRef,
} from "react";
import {
  zoneCategoryKey, zoneTypeColors, zoneTypeLabels,
} from "@/features/fleet/utils/geofenceZones";
import { createMarkerAnimator } from "../../lib/markerAnimator";
import { nearestSample } from "../../lib/playback";
import {
  liveEta, networkOf, trackerBatteryOf, vehiclePowerOf,
} from "../../lib/vehicleDetails";
import "leaflet/dist/leaflet.css";

const STATUS_COLOR: Record<TrackingStatus, string> = {
  active: "#22c55e",
  in_progress: "#3b82f6",
  idle: "#f59e0b",
  offline: "#94a3b8",
};

const STATUS_LABEL: Record<TrackingStatus, string> = {
  active: "Active",
  in_progress: "In progress",
  idle: "Idle",
  offline: "Offline",
};

const SATELLITE_TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const SATELLITE_ATTRIBUTION = "Tiles &copy; Esri | Source: Esri, Maxar, Earthstar Geographics";

const LAGOS: L.LatLngExpression = [
  6.5244,
  3.3792,
];

// Sizes, borders and the selected pulse ring match fleetflow's FleetMap marker.
function vehicleIcon(status: TrackingStatus, rotation: number, selected: boolean) {
  const size = selected ? 48 : 36;
  const iconSize = selected ? 24 : 18;
  const color = STATUS_COLOR[status];
  const border = selected ? "4px solid #facc15" : "3px solid #ffffff";
  const shadow = selected ? "0 4px 16px rgba(250,204,21,.5),0 2px 8px rgba(0,0,0,.3)" : "0 2px 8px rgba(0,0,0,.3)";
  const pulse = selected
    ? `<div style="position:absolute;top:50%;left:50%;width:${size + 20}px;height:${size + 20}px;border-radius:50%;background:rgba(250,204,21,.3);animation:selectedPulse 1.5s ease-out infinite"></div><style>@keyframes selectedPulse{0%{transform:translate(-50%,-50%) scale(.8);opacity:1}100%{transform:translate(-50%,-50%) scale(1.5);opacity:0}}</style>`
    : "";
  return L.divIcon({
    className: "live-vehicle-marker",
    html: `<div style="position:relative;width:${size}px;height:${size}px">${pulse}<div style="position:relative;z-index:10;width:${size}px;height:${size}px;border-radius:50%;background:${color};border:${border};box-shadow:${shadow};display:flex;align-items:center;justify-content:center;transition:transform .8s ease-out;transform:rotate(${rotation}deg)" data-heading><svg width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24" fill="white"><path d="M12 2L4 14h16L12 2z"/></svg></div></div>`,
    iconSize: [
      size,
      size,
    ],
    iconAnchor: [
      size / 2,
      size / 2,
    ],
  });
}

function vehicleLabel(v: TrackingVehicle) {
  return v.plateNumber || v.registrationNumber || v.vehicleId.slice(
    0,
    8,
  );
}

const NETWORK_COLOR = {
  online: "#16a34a", degraded: "#d97706", offline: "#64748b",
};

function healthRows(v: TrackingVehicle, detail?: VehicleDetail) {
  const network = networkOf(
    v.status,
    detail,
  );
  const battery = trackerBatteryOf(detail);
  const power = vehiclePowerOf(detail);
  const rows: string[] = [];
  if (network) {
    rows.push(`<div style="color:#94a3b8;">Network</div><div style="font-weight:500;color:${NETWORK_COLOR[network.tone]};">${network.tone === "offline" ? "📵" : "📶"} ${network.label}${network.percent != null ? ` · ${Math.round(network.percent)}%` : ""}</div>`);
  }
  if (battery) {
    const parts = [
      battery.volts != null ? `${battery.volts.toFixed(1)} V` : null,
      battery.percent != null ? `${Math.round(battery.percent)}%` : null,
    ].filter(Boolean).join(" · ");
    rows.push(`<div style="color:#94a3b8;">Tracker battery</div><div style="font-weight:500;">🔋 ${esc(parts)}</div>`);
  }
  if (power != null) {
    rows.push(`<div style="color:#94a3b8;">Vehicle power</div><div style="font-weight:500;">🔋 ${power.toFixed(1)} V</div>`);
  }
  return rows.length
    ? `<div style="display:grid;grid-template-columns:auto 1fr;gap:6px 12px;font-size:12px;color:#475569;margin-top:10px;">${rows.join("")}</div>`
    : "";
}

// Fleetflow's FleetMap popup.
function vehiclePopup(v: TrackingVehicle, individual: boolean, detail?: VehicleDetail) {
  const model = [
    v.make,
    v.model,
  ].filter(Boolean).join(" ");
  const pill: Record<TrackingStatus, [string, string]> = {
    active: [
      "#dcfce7",
      "#166534",
    ],
    in_progress: [
      "#dbeafe",
      "#1e40af",
    ],
    idle: [
      "#fef3c7",
      "#92400e",
    ],
    offline: [
      "#f1f5f9",
      "#475569",
    ],
  };
  const [
    bg,
    fg,
  ] = pill[v.status];
  const fuel = v.fuelLevelPercent ?? v.fuelLevel;
  const job = v.job;
  const eta = liveEta(v);
  return `
    <div style="min-width:240px;padding:6px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid #e2e8f0;">
        <div style="display:flex;flex-direction:column;gap:1px;min-width:0;">
          <div style="font-weight:700;font-size:15px;">${esc(model || vehicleLabel(v))}</div>
          <div style="font-size:11px;color:#64748b;">${esc(vehicleLabel(v))}</div>
        </div>
        <span style="font-size:11px;padding:2px 8px;background:${bg};color:${fg};border-radius:9999px;white-space:nowrap;">${STATUS_LABEL[v.status]}</span>
      </div>
      ${individual ? "" : `<div style="font-size:13px;color:#334155;margin-bottom:10px;"><strong>Driver:</strong> ${esc(v.driverName || "Unassigned")}</div>`}
      ${job && !individual
        ? `<div style="display:grid;grid-template-columns:auto 1fr;gap:6px 12px;font-size:12px;color:#475569;">
            <div style="color:#94a3b8;">Job</div><div style="font-weight:600;color:#3b82f6;">${esc(job.reference)}</div>
            <div style="color:#94a3b8;">Start</div><div style="font-weight:500;">${esc(job.pickupAddress || "-")}</div>
            <div style="color:#94a3b8;">End</div><div style="font-weight:500;">${esc(job.deliveryAddress || job.dropoffAddress || "-")}</div>
            ${eta ? `<div style="color:#94a3b8;">ETA</div><div style="font-weight:500;">${eta.minutes < 1 ? "Arriving" : `${eta.minutes} min`} · ${eta.distanceKm} km to ${eta.destination.kind}</div>` : ""}
          </div>`
        : ""}
      ${healthRows(
        v,
        detail,
      )}
      <div style="display:flex;gap:10px;margin-top:10px;padding-top:8px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;flex-wrap:wrap;">
        <div>🚗 ${v.position?.speedKph != null ? `${Math.round(v.position.speedKph)} km/h` : "-"}</div>
        ${fuel != null ? `<div>⛽ ${esc(fuel)}%</div>` : ""}
        <div>⏱ ${v.position ? esc(formatRelative(v.position.fixedAt)) : "Never reported"}</div>
      </div>
    </div>`;
}

function alertIcon() {
  return L.divIcon({
    className: "geofence-alert-marker",
    html: `<div style="width:28px;height:28px;background:#ef4444;border-radius:50%;display:flex;align-items:center;justify-content:center;animation:alertPulse 1.5s infinite;box-shadow:0 0 0 rgba(239,68,68,.4)"><svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M12 2L2 22h20L12 2zm0 6v6m0 4h.01"/></svg></div><style>@keyframes alertPulse{0%{box-shadow:0 0 0 0 rgba(239,68,68,.4)}70%{box-shadow:0 0 0 15px rgba(239,68,68,0)}100%{box-shadow:0 0 0 0 rgba(239,68,68,0)}}</style>`,
    iconSize: [
      28,
      28,
    ],
    iconAnchor: [
      14,
      14,
    ],
  });
}

export type MapRoute = {
  vehicleId: string;
  points: [number, number][];
  moving: boolean;
};

const TRACE_COLOR = "#2563eb";

function playbackIcon() {
  return L.divIcon({
    className: "playback-marker",
    html: `<div data-heading style="width:30px;height:30px;border-radius:50%;background:${TRACE_COLOR};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center"><svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M12 2L4 14h16L12 2z"/></svg></div>`,
    iconSize: [
      30,
      30,
    ],
    iconAnchor: [
      15,
      15,
    ],
  });
}

function pinIcon(color: string, label: string, size = 22) {
  return L.divIcon({
    className: "trace-pin",
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;color:#fff;font:600 10px/1 system-ui">${label}</div>`,
    iconSize: [
      size,
      size,
    ],
    iconAnchor: [
      size / 2,
      size / 2,
    ],
  });
}

function zoneSize(g: Geofence) {
  if (g.shape === "CIRCLE" && g.radiusMeters)
    return `Radius ${g.radiusMeters >= 1000 ? `${(g.radiusMeters / 1000).toFixed(1)} km` : `${Math.round(g.radiusMeters)} m`}`;
  if (g.shape === "POLYGON" && g.coordinates.length > 2) {
    const ring = g.coordinates.map(([
      lng,
      lat,
    ]) => L.latLng(
      lat,
      lng,
    ));
    const lat0 = ring[0].lat * Math.PI / 180;
    let twice = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      twice += (a.lng * Math.cos(lat0) * 111_320) * (b.lat * 110_540) - (b.lng * Math.cos(lat0) * 111_320) * (a.lat * 110_540);
    }
    const m2 = Math.abs(twice) / 2;
    return `Area ${m2 >= 1_000_000 ? `${(m2 / 1_000_000).toFixed(2)} km²` : `${Math.round(m2).toLocaleString()} m²`}`;
  }
  return "";
}

function zonePopup(g: Geofence) {
  const key = zoneCategoryKey(g.category);
  return `
    <div style="min-width:180px;padding:6px;">
      <div style="font-weight:700;font-size:14px;margin-bottom:4px;">${esc(g.name)}</div>
      <div style="font-size:12px;color:${zoneTypeColors[key]};margin-bottom:4px;">${esc(zoneTypeLabels[key])}</div>
      <div style="font-size:11px;color:#64748b;">${esc(zoneSize(g))}${g.vehiclesInside !== undefined ? ` · ${g.vehiclesInside} inside` : ""}</div>
    </div>`;
}

export type MapAlertPin = {
  id: string;
  position: [number, number];
  title: string;
  vehicle: string;
  time: string;
};

type Props = {
  vehicles: TrackingVehicle[];
  /** Owner-operator account: popups leave out driver and job. */
  individual?: boolean;
  geofences: Geofence[];
  showGeofences: boolean;
  tileStyle: "map" | "satellite";
  routes: MapRoute[];
  alertPins: MapAlertPin[];
  selectedVehicleId: string | null;
  followVehicleId: string | null;
  onVehicleSelect: (vehicleId: string) => void;
  onMapReady?: (map: L.Map) => void;
  details?: Map<string, VehicleDetail>;
  trace?: TraceOverlay | null;
  playbackChannel?: PlaybackChannel;
};

/**
 * Leaflet map for /map. Markers are keyed by vehicleId and moved in place, so a
 * 5-second socket frame only touches the vehicles in it. Bounds fit once, on the
 * first paint that has positions — never per frame, so it doesn't fight the user.
 */
export function LiveTrackingMap({
  vehicles, individual = false, geofences, showGeofences, tileStyle, routes, alertPins, selectedVehicleId, followVehicleId, onVehicleSelect, onMapReady, details, trace, playbackChannel,
}: Props) {
  // While a recorded route is loaded for replay, live positions would mix past and present.
  const hideLive = Boolean(trace?.playback);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef(new Map<string, L.Marker>());
  const iconKeysRef = useRef(new Map<string, string>());
  const animatorRef = useRef<MarkerAnimator | null>(null);
  const geofenceLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLinesRef = useRef(new Map<string, L.Polyline>());
  const routesRef = useRef(routes);
  const alertLayerRef = useRef<L.LayerGroup | null>(null);
  const traceLayerRef = useRef<L.LayerGroup | null>(null);
  const fittedTraceRef = useRef<string | null>(null);
  const playbackLayerRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const fittedRef = useRef(false);
  const selectRef = useRef(onVehicleSelect);
  useEffect(() => {
    selectRef.current = onVehicleSelect;
    routesRef.current = routes;
  });

  // Create / destroy the map exactly once.
  useEffect(
    () => {
      if (!containerRef.current)
        return;
      const map = L.map(
        containerRef.current,
        { zoomControl: false },
      ).setView(
        LAGOS,
        11,
      );
      geofenceLayerRef.current = L.layerGroup().addTo(map);
      routeLayerRef.current = L.layerGroup().addTo(map);
      alertLayerRef.current = L.layerGroup().addTo(map);
      traceLayerRef.current = L.layerGroup().addTo(map);
      playbackLayerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      const animator = createMarkerAnimator();
      animator.start();
      const routeLines = routeLinesRef.current;
      // The trail's last point rides on the marker, so the line always ends under it.
      animator.onMove((id, at) => {
        const line = routeLines.get(id);
        if (!line)
          return;
        const points = line.getLatLngs() as L.LatLng[];
        points[points.length - 1] = L.latLng(
          at.lat,
          at.lng,
        );
        line.setLatLngs(points);
      });
      animatorRef.current = animator;
      onMapReady?.(map);
      const markers = markersRef.current;
      const iconKeys = iconKeysRef.current;
      return () => {
        animator.stop();
        animatorRef.current = null;
        markers.clear();
        iconKeys.clear();
        routeLines.clear();
        geofenceLayerRef.current = null;
        routeLayerRef.current = null;
        alertLayerRef.current = null;
        traceLayerRef.current = null;
        playbackLayerRef.current = null;
        tileLayerRef.current = null;
        mapRef.current = null;
        map.remove();
      };
    },
    [],
  );

  useEffect(
    () => {
      const map = mapRef.current;
      if (!map)
        return;
      tileLayerRef.current?.remove();
      tileLayerRef.current = L.tileLayer(
        tileStyle === "satellite" ? SATELLITE_TILES : MAP_TILES_LIGHT,
        {
          attribution: tileStyle === "satellite" ? SATELLITE_ATTRIBUTION : MAP_ATTRIBUTION, maxZoom: 19,
        },
      ).addTo(map).bringToBack();
    },
    [tileStyle],
  );

  // Sync markers: add new, glide existing to their new fix, drop vehicles that left the list.
  useEffect(
    () => {
      const map = mapRef.current;
      const animator = animatorRef.current;
      if (!map || !animator)
        return;
      const markers = markersRef.current;
      const iconKeys = iconKeysRef.current;
      if (hideLive) {
        markers.forEach(marker => marker.remove());
        markers.clear();
        iconKeys.clear();
        animator.clear();
        return;
      }
      const seen = new Set<string>();
      for (const v of vehicles) {
        if (!v.position)
          continue; // never reported — nothing to place
        seen.add(v.vehicleId);
        const selected = v.vehicleId === selectedVehicleId;
        const iconKey = `${v.status}|${selected}`;
        const label = esc(vehicleLabel(v));
        const popup = vehiclePopup(
          v,
          individual,
          details?.get(v.vehicleId),
        );
        const zIndexOffset = selected ? 1000 : 0;
        let marker = markers.get(v.vehicleId);
        if (marker) {
          marker.setTooltipContent(label);
          marker.setPopupContent(popup);
          marker.setZIndexOffset(zIndexOffset);
        }
        else {
          marker = L.marker(
            [
              v.position.lat,
              v.position.lng,
            ],
            {
              icon: vehicleIcon(
                v.status,
                v.position.heading ?? 0,
                selected,
              ),
              zIndexOffset,
            },
          )
            .bindPopup(popup)
            .bindTooltip(
              label,
              {
                direction: "top", offset: [
                  0,
                  -14,
                ],
              },
            )
            .on(
              "click",
              () => selectRef.current(v.vehicleId),
            )
            .addTo(map);
          markers.set(
            v.vehicleId,
            marker,
          );
          iconKeys.set(
            v.vehicleId,
            iconKey,
          );
        }
        const trail = routesRef.current.find(r => r.vehicleId === v.vehicleId)?.points;
        const before = trail && trail.length > 1 ? trail[trail.length - 2] : null;
        animator.update(
          v.vehicleId,
          marker,
          v.position,
          v.status === "offline" || v.status === "idle",
          before && {
            lat: before[0], lng: before[1],
          },
        );
        if (iconKeys.get(v.vehicleId) !== iconKey) {
          iconKeys.set(
            v.vehicleId,
            iconKey,
          );
          marker.setIcon(vehicleIcon(
            v.status,
            animator.rotationOf(
              v.vehicleId,
              v.position.heading,
            ),
            selected,
          ));
          animator.refresh(v.vehicleId);
        }
      }
      for (const [
        id,
        marker,
      ] of markers) {
        if (!seen.has(id)) {
          marker.remove();
          markers.delete(id);
          iconKeys.delete(id);
          animator.remove(id);
        }
      }
      if (!fittedRef.current && seen.size > 0) {
        fittedRef.current = true;
        const bounds = L.latLngBounds([...seen].map(id => markers.get(id)!.getLatLng()));
        map.fitBounds(
          bounds,
          {
            padding: [
              60,
              60,
            ], maxZoom: 14,
          },
        );
      }
    },
    [
      vehicles,
      selectedVehicleId,
      individual,
      details,
      hideLive,
    ],
  );

  // Picking a vehicle (list or marker) flies to it once — never per frame.
  const vehiclesRef = useRef(vehicles);
  useEffect(() => {
    vehiclesRef.current = vehicles;
  });
  // Also when the selection arrives before its position, as from a ?vehicle= link.
  const selectedHasPosition = vehicles.some(v => v.vehicleId === selectedVehicleId && v.position);
  useEffect(
    () => {
      const map = mapRef.current;
      const position = vehiclesRef.current.find(v => v.vehicleId === selectedVehicleId)?.position;
      if (!map || !selectedVehicleId || !position)
        return;
      map.flyTo(
        [
          position.lat,
          position.lng,
        ],
        14,
        { duration: 0.8 },
      );
      markersRef.current.get(selectedVehicleId)?.openPopup();
    },
    [
      selectedVehicleId,
      selectedHasPosition,
    ],
  );

  useEffect(
    () => {
      const layer = routeLayerRef.current;
      const lines = routeLinesRef.current;
      if (!layer)
        return;
      layer.clearLayers();
      lines.clear();
      if (hideLive)
        return;
      for (const r of routes) {
        if (r.points.length < 2)
          continue;
        const drawn = animatorRef.current?.position(r.vehicleId);
        const points = drawn
          ? [
              ...r.points.slice(
                0,
                -1,
              ),
              [
                drawn.lat,
                drawn.lng,
              ] as [number, number],
            ]
          : r.points;
        lines.set(
          r.vehicleId,
          L.polyline(
            points,
            {
              color: r.moving ? "#3b82f6" : "#94a3b8", weight: 3, opacity: 0.7, dashArray: "10, 5",
            },
          ).addTo(layer),
        );
      }
    },
    [
      routes,
      hideLive,
    ],
  );

  useEffect(
    () => {
      const layer = alertLayerRef.current;
      if (!layer)
        return;
      layer.clearLayers();
      if (hideLive)
        return;
      for (const a of alertPins) {
        L.marker(
          a.position,
          { icon: alertIcon() },
        ).bindPopup(`
          <div style="min-width:200px;padding:8px;">
            <div style="font-size:14px;font-weight:600;margin-bottom:4px;color:#b91c1c;">Alert</div>
            <div style="font-size:12px;color:#4b5563;margin-bottom:4px;">${esc(a.title)}</div>
            <div style="display:flex;justify-content:space-between;gap:8px;font-size:11px;color:#9ca3af;">
              <span>${esc(a.vehicle)}</span>
              <span>${esc(a.time)}</span>
            </div>
          </div>`).addTo(layer);
      }
    },
    [
      alertPins,
      hideLive,
    ],
  );

  // Follow a vehicle: centre on it once, then the animator pans along with the drawn marker.
  const followHasPosition = Boolean(followVehicleId && vehicles.some(v => v.vehicleId === followVehicleId && v.position));
  useEffect(
    () => {
      const map = mapRef.current;
      const animator = animatorRef.current;
      if (!map || !animator)
        return;
      if (hideLive || !followVehicleId || !followHasPosition) {
        animator.follow(
          null,
          null,
        );
        return;
      }
      const position = animator.position(followVehicleId) ?? vehiclesRef.current.find(v => v.vehicleId === followVehicleId)?.position;
      if (position) {
        map.setView(
          [
            position.lat,
            position.lng,
          ],
          Math.max(
            map.getZoom(),
            15,
          ),
          { animate: true },
        );
      }
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      animator.follow(
        followVehicleId,
        at => map.panTo(
          [
            at.lat,
            at.lng,
          ],
          reduceMotion
            ? { animate: false }
            : {
                animate: true, duration: 1, easeLinearity: 1,
              },
        ),
      );
      return () => animator.follow(
        null,
        null,
      );
    },
    [
      followVehicleId,
      followHasPosition,
      hideLive,
    ],
  );

  // Geofence layer.
  useEffect(
    () => {
      const layer = geofenceLayerRef.current;
      if (!layer)
        return;
      layer.clearLayers();
      if (!showGeofences)
        return;
      for (const g of geofences) {
        const restricted = zoneCategoryKey(g.category) === "restricted";
        const style = {
          color: zoneTypeColors[zoneCategoryKey(g.category)], weight: 2, fillOpacity: 0.15, dashArray: restricted ? "6, 6" : undefined,
        };
        const tip = `${esc(g.name)}${g.vehiclesInside !== undefined ? ` · ${g.vehiclesInside} inside` : ""}`;
        if (g.shape === "CIRCLE" && g.center && g.radiusMeters) {
          L.circle(
            [
              g.center.latitude,
              g.center.longitude,
            ],
            {
              ...style, radius: g.radiusMeters,
            },
          ).bindTooltip(tip).bindPopup(zonePopup(g)).addTo(layer);
        }
        else if (g.shape === "POLYGON" && g.coordinates.length > 2) { // stored GeoJSON-style [lng, lat]
          L.polygon(
            g.coordinates.map(([
              lng,
              lat,
            ]) => [
              lat,
              lng,
            ] as L.LatLngTuple),
            style,
          ).bindTooltip(tip).bindPopup(zonePopup(g)).addTo(layer);
        }
      }
    },
    [
      geofences,
      showGeofences,
    ],
  );

  // A vehicle's history: the path, where it started and ended, each stop and the alerts along it.
  useEffect(
    () => {
      const map = mapRef.current;
      const layer = traceLayerRef.current;
      if (!map || !layer)
        return;
      layer.clearLayers();
      if (!trace || trace.trace.path.length === 0) {
        if (!trace)
          fittedTraceRef.current = null;
        return;
      }
      const replay = trace.playback;
      const line = (replay ?? trace.trace.path).map(p => [
        p.lat,
        p.lng,
      ] as L.LatLngTuple);
      L.polyline(
        line,
        {
          color: "#ffffff", weight: 7, opacity: replay ? 0.5 : 0.9,
        },
      ).addTo(layer);
      const path = L.polyline(
        line,
        {
          color: TRACE_COLOR, weight: 4, opacity: replay ? 0.3 : 0.95,
        },
      ).addTo(layer);
      if (replay && playbackChannel) {
        path.on(
          "click",
          (e: L.LeafletMouseEvent) => {
            const i = nearestSample(
              replay,
              e.latlng.lat,
              e.latlng.lng,
            );
            if (i >= 0)
              playbackChannel.seek?.(replay[i].ms);
          },
        );
      }
      const first = trace.trace.path[0];
      const last = trace.trace.path[trace.trace.path.length - 1];
      L.marker(
        [
          first.lat,
          first.lng,
        ],
        {
          icon: pinIcon(
            "#16a34a",
            "A",
            24,
          ),
        },
      ).bindPopup(`<div style="padding:4px;font-size:12px;"><strong>Start</strong><br/>${esc(new Date(first.at).toLocaleString())}</div>`).addTo(layer);
      L.marker(
        [
          last.lat,
          last.lng,
        ],
        {
          icon: pinIcon(
            "#dc2626",
            "B",
            24,
          ),
        },
      ).bindPopup(`<div style="padding:4px;font-size:12px;"><strong>End</strong><br/>${esc(new Date(last.at).toLocaleString())}</div>`).addTo(layer);
      trace.trace.stops.forEach((stop, i) => {
        const engine = stop.engine_on === true ? "Engine running" : stop.engine_on === false ? "Engine off" : "";
        L.marker(
          [
            stop.lat,
            stop.lng,
          ],
          {
            icon: pinIcon(
              "#f59e0b",
              String(i + 1),
            ),
          },
        ).bindPopup(`<div style="padding:4px;font-size:12px;"><strong>Stop ${i + 1}</strong> · ${stop.minutes} min<br/>${esc(new Date(stop.from).toLocaleString())} – ${esc(new Date(stop.to).toLocaleString())}${engine ? `<br/><span style="color:#64748b;">${engine}</span>` : ""}</div>`).addTo(layer);
      });
      for (const event of trace.events) {
        L.marker(
          event.position,
          {
            icon: pinIcon(
              "#ef4444",
              "!",
              18,
            ),
          },
        ).bindPopup(`<div style="padding:4px;font-size:12px;"><strong>${esc(event.title)}</strong><br/><span style="color:#64748b;">${esc(new Date(event.at).toLocaleString())}</span></div>`).addTo(layer);
      }
      // Frame the path once per vehicle and range; a refetch or new alert keeps the user's view.
      if (fittedTraceRef.current === trace.key)
        return;
      fittedTraceRef.current = trace.key;
      map.fitBounds(
        L.latLngBounds(line),
        {
          padding: [
            60,
            60,
          ], maxZoom: 16,
        },
      );
    },
    [
      trace,
      playbackChannel,
    ],
  );

  // Replay: the part already driven turns solid and a marker moves along it, driven frame by frame through the channel.
  const replaySamples = trace?.playback;
  useEffect(
    () => {
      const map = mapRef.current;
      const layer = playbackLayerRef.current;
      if (!map || !layer || !replaySamples || !playbackChannel)
        return;
      const travelled = L.polyline(
        [],
        {
          color: TRACE_COLOR, weight: 5, opacity: 0.95, interactive: false,
        },
      ).addTo(layer);
      const marker = L.marker(
        [
          replaySamples[0].lat,
          replaySamples[0].lng,
        ],
        {
          icon: playbackIcon(), interactive: false, zIndexOffset: 1000,
        },
      ).addTo(layer);
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      let drawnIndex = -1;
      const onFrame = (frame: PlaybackChannel["frame"]) => {
        if (!frame)
          return;
        const here = L.latLng(
          frame.lat,
          frame.lng,
        );
        if (frame.index !== drawnIndex) {
          drawnIndex = frame.index;
          travelled.setLatLngs([
            ...replaySamples.slice(
              0,
              frame.index + 1,
            ).map(s => L.latLng(
              s.lat,
              s.lng,
            )),
            here,
          ]);
        }
        else {
          const points = travelled.getLatLngs() as L.LatLng[];
          points[points.length - 1] = here;
          travelled.setLatLngs(points);
        }
        marker.setLatLng(here);
        const arrow = marker.getElement()?.querySelector<HTMLElement>("[data-heading]");
        if (arrow)
          arrow.style.transform = `rotate(${frame.heading ?? 0}deg)`;
        if (playbackChannel.autoPan && !map.getBounds().pad(-0.2).contains(here)) {
          map.panTo(
            here,
            { animate: !reduceMotion },
          );
        }
      };
      const stopAutoPan = () => {
        playbackChannel.autoPan = false;
      };
      map.on(
        "dragstart",
        stopAutoPan,
      );
      playbackChannel.focus = (at) => {
        playbackChannel.autoPan = true;
        map.setView(
          [
            at.lat,
            at.lng,
          ],
          15,
          { animate: !reduceMotion },
        );
      };
      playbackChannel.listeners.add(onFrame);
      onFrame(playbackChannel.frame);
      return () => {
        playbackChannel.listeners.delete(onFrame);
        playbackChannel.focus = null;
        map.off(
          "dragstart",
          stopAutoPan,
        );
        layer.clearLayers();
      };
    },
    [
      replaySamples,
      playbackChannel,
    ],
  );

  return (
    <div className="relative w-full h-full rounded-lg overflow-hidden border border-border">
      <div
        ref={containerRef}
        className="w-full h-full"
      />
    </div>
  );
}
