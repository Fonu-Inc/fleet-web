import type {
  TrackingAlert,
  TrackingAlertFrame,
  TrackingCounts,
  TrackingPositionsFrame,
  TrackingSnapshotResponse,
  TrackingStatus,
  TrackingVehicle,
  TrackingVehicleJobEvent,
} from "@truckmoov/api/fleet";
import type L from "leaflet";
import type { VehicleDetail } from "../../lib/vehicleDetails";
import type {
  MapAlertPin, MapRoute,
} from "@/features/map/components/ui/LiveTrackingMap";
import type { TraceOverlay } from "@/features/map/components/ui/VehicleHistoryPanel";
import {
  useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  FLEET_QUERY_KEY,
  getAllDevicesQueryOptions,
  useFleetGroups,
  useGeofences,
  useShareVehicleLocation,
  useTrackingAlerts,
  useTrackingLive,
  useTrackingVehicles,
} from "@truckmoov/api/fleet";
import {
  getDailyDrivingQueryOptions,
  getVehicleStateQueryOptions,
  getVehicleTrailsQueryOptions,
  TRACKING_QUERY_KEY,
} from "@truckmoov/api/tracking";
import { debounce } from "@truckmoov/app-core/utils/general-utils";
import {
  formatDateTime,
  formatRelative,
} from "@truckmoov/app-core/utils/time-utils";
import {
  AlertTriangle, BatteryMedium, ChevronDown, Clock, Cpu, Crosshair, Eye, Fuel, Gauge, History, Key, LayoutGrid,
  Loader2, Map as MapIcon, MapPin, Maximize2, Minimize2, Minus, Navigation,
  Package, Plus, Route, Satellite, Search, Settings, Shield, Signal, Truck, Wifi, WifiOff, X, Zap,
} from "lucide-react";
import {
  useEffect, useMemo, useRef, useState,
} from "react";
import { toast } from "sonner";
import { DriverCommunicationActions } from "@/components/communications/DriverCommunicationActions";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { Switch } from "@/components/shadcn/switch";
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@/components/shadcn/tooltip";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { EmptyState } from "@/features/dashboard/components/ui/EmptyState";
import { GeofenceManagementDialog } from "@/features/fleet/components/ui/GeofenceManagementDialog";
import {
  zoneTypeColors, zoneTypeLabels,
} from "@/features/fleet/utils/geofenceZones";
import { LiveTrackingMap } from "@/features/map/components/ui/LiveTrackingMap";
import { VehicleHistoryPanel } from "@/features/map/components/ui/VehicleHistoryPanel";
import {
  useRealtimeEvent, useRealtimeStatus,
} from "@/features/map/hooks/useRealtime";
import { cn } from "@/lib/utils";
import {
  alertFromFrame, alertHeadline, alertPosition, alertTime, ZONE_ALERT_TYPES,
} from "../../lib/alertText";
import {
  compass, formatMinutes, liveEta, networkOf, trackerBatteryOf, vehiclePowerOf, viewerTimeZone, viewerToday, zonesAt,
} from "../../lib/vehicleDetails";

type PanelKey = "settings" | "vehicles" | "alerts" | null;

const STATUS_META: Record<TrackingStatus, {
  label: string; dot: string; text: string;
}> = {
  active: {
    label: "Active", dot: "bg-success", text: "text-success",
  },
  in_progress: {
    label: "In progress", dot: "bg-primary", text: "text-primary",
  },
  idle: {
    label: "Idle", dot: "bg-warning", text: "text-warning",
  },
  offline: {
    label: "Offline", dot: "bg-muted-foreground", text: "text-muted-foreground",
  },
};

const ALERT_LIMIT = 50;
/** Acknowledged and resolved alerts are not live, so the map lists and pins only these. */
const ALERTS_QUERY = {
  params: {
    limit: ALERT_LIMIT, status: "open,escalated",
  },
};
/** The batch trail endpoint takes at most 500 vehicles. */
const ROUTE_VEHICLE_LIMIT = 500;
const TRAIL_WINDOW_MS = 60 * 60_000;
/** The trail window start moves in steps so the request is not new on every render. */
const TRAIL_STEP_MS = 5 * 60_000;

function WhatsAppIcon() {
  return (
    <svg
      className="h-3.5 w-3.5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12.002 2C6.488 2 2 6.394 2 11.81c0 1.68.465 3.284 1.27 4.67L2 22l5.666-1.232A9.85 9.85 0 0 0 12.002 22c5.514 0 10-4.394 10-9.81S17.516 2 12.002 2zm.003 17.79a7.98 7.98 0 0 1-4.12-1.142l-.296-.176-3.45.75.745-3.354-.177-.282A7.95 7.95 0 0 1 4 11.81c0-4.42 3.582-8.01 8.005-8.01 4.42 0 8.005 3.59 8.005 8.01s-3.585 8.01-8.005 8.01zm4.49-6.22c-.246-.123-1.46-.72-1.686-.802-.226-.082-.39-.123-.554.123-.164.246-.636.802-.78.967-.144.164-.288.185-.533.062-.246-.123-1.04-.384-1.98-1.224-.732-.653-1.226-1.46-1.37-1.705-.144-.246-.015-.38.108-.503.11-.11.246-.288.37-.432.122-.144.164-.246.246-.41.082-.164.041-.307-.02-.43-.062-.123-.554-1.335-.76-1.828-.2-.48-.405-.415-.554-.422l-.472-.01c-.164 0-.43.062-.656.307-.226.246-.867.846-.867 2.062 0 1.216.886 2.39 1.01 2.554.123.164 1.747 2.666 4.234 3.738.592.256 1.054.41 1.415.525.595.19 1.136.163 1.562.1.476-.07 1.46-.596 1.665-1.172.205-.575.205-1.068.144-1.172-.062-.103-.226-.164-.472-.287z"
        fill="#25D366"
      />
    </svg>
  );
}

function GoogleMapsIcon() {
  return (
    <svg
      className="h-3.5 w-3.5 shrink-0"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M12 1.5C7.86 1.5 4.5 4.86 4.5 9c0 5.4 6.38 12.37 6.65 12.66a1.15 1.15 0 0 0 1.7 0C13.12 21.37 19.5 14.4 19.5 9c0-4.14-3.36-7.5-7.5-7.5z"
        fill="#34A853"
      />
      <path
        d="M12 1.5c-2.3 0-4.36 1.04-5.74 2.67l3.4 2.86A3 3 0 0 1 15 9l3.6-1.5A7.5 7.5 0 0 0 12 1.5z"
        fill="#1A73E8"
      />
      <path
        d="M6.26 4.17A7.47 7.47 0 0 0 4.5 9c0 1.45.46 3 1.17 4.5L9.67 7.03z"
        fill="#EA4335"
      />
      <path
        d="M15 9a3 3 0 0 1-5.12 2.12l-4.2 2.38c1.86 3.94 5.3 7.94 5.47 8.16a1.15 1.15 0 0 0 1.7 0c.27-.29 6.65-7.26 6.65-12.66 0-.52-.05-1.02-.15-1.5z"
        fill="#FBBC04"
        opacity="0.9"
      />
      <circle
        cx="12"
        cy="9"
        r="2.6"
        fill="#fff"
      />
    </svg>
  );
}

/** Signal, battery and ignition come from the trackers' newest reports; refreshed off socket frames, at most this often. */
const STATE_REFRESH_MS = 60_000;

function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-[calc(100dvh-4rem)] w-full flex-col overflow-hidden">
      {children}
    </div>
  );
}

function vehicleName(v: TrackingVehicle) {
  return [
    v.make,
    v.model,
  ].filter(Boolean).join(" ") || vehicleLabel(v);
}

const REFUSED_COPY: Record<string, string> = {
  origin_not_allowed: "Live updates blocked for this origin",
  capacity_reached: "Live updates are at capacity. Try again shortly",
  unauthenticated: "Live updates need you to sign in again",
  scope_unavailable: "Live updates are unavailable right now. Try again shortly",
  tenant_suspended: "Live updates are paused while this account is suspended",
  app_check_failed: "Live updates couldn't verify this app",
};

function trailWindowStart() {
  return new Date(Math.floor(Date.now() / TRAIL_STEP_MS) * TRAIL_STEP_MS - TRAIL_WINDOW_MS).toISOString();
}

function vehicleLabel(v: TrackingVehicle) {
  return v.plateNumber || v.registrationNumber || v.vehicleId.slice(
    0,
    8,
  );
}

function isNewer(next: string, current?: string | null) {
  return !current || Date.parse(next) > Date.parse(current);
}

// ponytail: frames carry no status, so this mirrors the server's rules (ticket §2, in order) to keep
// markers honest between snapshots. Swap for a server field if frames ever carry status.
function resolveStatus(
  v: TrackingVehicle,
  activeJobStatuses: string[],
  offlineAfterMinutes: number,
  now = Date.now(),
): TrackingStatus {
  const fixedAt = v.position?.fixedAt;
  if (!fixedAt || now - Date.parse(fixedAt) > offlineAfterMinutes * 60_000)
    return "offline";
  if (v.job && activeJobStatuses.includes(v.job.status))
    return "in_progress";
  return (v.position?.speedKph ?? 0) > 5 ? "active" : "idle";
}

const OFFLINE_SWEEP_MS = 30_000;

export default function LiveMap() {
  const queryClient = useQueryClient();
  // Owner-operators are individuals: no driver or job details on their vehicles.
  const individual = useIsOwnerOperatorAccount();
  const liveQuery = useTrackingLive();
  const snapshot = liveQuery.data?.data;
  const vehicles = useMemo(
    () => snapshot?.vehicles ?? [],
    [snapshot],
  );
  const counts = snapshot?.counts;
  const vehicleNameFor = (id?: string | null) => {
    const found = vehicles.find(x => x.vehicleId === id);
    return found ? vehicleLabel(found) : null;
  };

  const [
    selectedVehicle,
    setSelectedVehicle,
  ] = useState<string | null>(() => new URLSearchParams(window.location.search).get("vehicle"));
  const [
    trackedVehicle,
    setTrackedVehicle,
  ] = useState<string | null>(null);
  const [
    showGeofences,
    setShowGeofences,
  ] = useState(true);
  const [
    showRoutes,
    setShowRoutes,
  ] = useState(true);
  const [
    showAlerts,
    setShowAlerts,
  ] = useState(true);
  const [
    showLegend,
    setShowLegend,
  ] = useState(true);
  const [
    mapStyle,
    setMapStyle,
  ] = useState<"map" | "satellite">("map");
  const [
    fleetFilter,
    setFleetFilter,
  ] = useState("all");
  const [
    searchInput,
    setSearchInput,
  ] = useState("");
  const [
    search,
    setSearch,
  ] = useState("");
  const [
    geofenceDialogOpen,
    setGeofenceDialogOpen,
  ] = useState(false);
  const [
    streetView,
    setStreetView,
  ] = useState<{
    lat: number; lng: number; heading: number;
  } | null>(null);
  const [
    panel,
    setPanel,
  ] = useState<PanelKey>(null);
  const [
    isFullscreen,
    setIsFullscreen,
  ] = useState(false);
  const [
    lastFrameAt,
    setLastFrameAt,
  ] = useState<string | null>(null);
  const [
    historyFor,
    setHistoryFor,
  ] = useState<string | null>(null);
  const [
    traceOverlay,
    setTraceOverlay,
  ] = useState<TraceOverlay | null>(null);
  const [
    expanded,
    setExpanded,
  ] = useState<string | null>(null);
  const mapInstance = useRef<L.Map | null>(null);

  const debouncedSetSearch = useMemo(
    () => debounce(
      (v: string) => setSearch(v.trim()),
      300,
    ),
    [],
  );
  useEffect(
    () => () => debouncedSetSearch.cancel(),
    [debouncedSetSearch],
  );

  // Search goes to the server as typed (it ignores plate punctuation). Its counts are
  // fleet-wide too, but the status bar keeps reading the live snapshot either way.
  const searchQuery = useTrackingVehicles(search ? { params: { query: search } } : undefined);
  const searchIds = useMemo(
    () => (search ? new Set((searchQuery.data?.data?.vehicles ?? []).map(v => v.vehicleId)) : null),
    [
      search,
      searchQuery.data,
    ],
  );
  const fleets = useFleetGroups().data?.data ?? [];
  const fleetIds = fleetFilter === "all" ? null : new Set(fleets.find(f => f.id === fleetFilter)?.vehicleIds ?? []);
  // List the live rows (current positions) for whichever ids the search and fleet matched.
  const listedVehicles = vehicles.filter(v => (!searchIds || searchIds.has(v.vehicleId)) && (!fleetIds || fleetIds.has(v.vehicleId)));

  const alertsQuery = useTrackingAlerts(
    ALERTS_QUERY,
    panel === "alerts" || showAlerts,
  );
  const alertsTotal = alertsQuery.data?.data?.total;
  const alerts = useMemo(
    () => alertsQuery.data?.data?.items ?? [],
    [alertsQuery.data],
  );
  const geofencesQuery = useGeofences({ params: { status: "ACTIVE" } });
  const geofences = useMemo(
    () => geofencesQuery.data?.data ?? [],
    [geofencesQuery.data],
  );

  const alertPins = useMemo<MapAlertPin[]>(
    () => (showAlerts
      ? alerts.flatMap((a) => {
          const position = alertPosition(a);
          const found = vehicles.find(v => v.vehicleId === a.vehicleId);
          const time = alertTime(a);
          return position
            ? [
                {
                  id: a.id,
                  position,
                  title: alertHeadline(
                    a,
                    found ? vehicleLabel(found) : null,
                  ),
                  vehicle: found ? vehicleLabel(found) : "",
                  time: time ? formatRelative(time) : "",
                },
              ]
            : [];
        })
      : []),
    [
      showAlerts,
      alerts,
      vehicles,
    ],
  );

  // Selected vehicle's trail, else every moving vehicle in the list (fleetflow draws one per vehicle).
  const routeVehicles = (selectedVehicle
    ? vehicles.filter(v => v.vehicleId === selectedVehicle)
    : listedVehicles.filter(v => v.status !== "offline")).filter(v => v.position).slice(
    0,
    ROUTE_VEHICLE_LIMIT,
  );
  const [
    trailSince,
    setTrailSince,
  ] = useState(trailWindowStart);
  useEffect(
    () => {
      const id = setInterval(
        () => setTrailSince(trailWindowStart()),
        TRAIL_STEP_MS,
      );
      return () => clearInterval(id);
    },
    [],
  );
  const trailsQuery = useQuery({
    ...getVehicleTrailsQueryOptions({
      vehicleIds: routeVehicles.map(v => v.vehicleId).sort(),
      since: trailSince,
    }),
    enabled: showRoutes && routeVehicles.length > 0,
    staleTime: 60_000,
  });
  const trailsByVehicle = new Map((trailsQuery.data?.items ?? []).map(t => [
    t.vehicle_id,
    t.history,
  ]));
  const routes: MapRoute[] = showRoutes
    ? routeVehicles.map((v) => {
        const history = [...(trailsByVehicle.get(v.vehicleId) ?? [])]
          .filter(p => p.latitude != null && p.longitude != null)
          .sort((a, b) => Date.parse(a.observed_at ?? a.fix_time ?? "") - Date.parse(b.observed_at ?? b.fix_time ?? ""))
          .map(p => [
            p.latitude!,
            p.longitude!,
          ] as [number, number]);
        // History lags the socket; end the line where the marker is now.
        if (v.position) {
          history.push([
            v.position.lat,
            v.position.lng,
          ]);
        }
        return {
          vehicleId: v.vehicleId,
          points: history,
          moving: v.status === "active" || v.status === "in_progress",
        };
      })
    : [];

  // Keyed on the id list, not the rows, so a position frame doesn't refetch tracker state.
  const vehicleIdKey = vehicles.map(v => v.vehicleId).sort().join(",");
  const vehicleIds = useMemo(
    () => (vehicleIdKey ? vehicleIdKey.split(",") : []),
    [vehicleIdKey],
  );
  const realtime = useRealtimeStatus();
  // Position frames refresh tracker state while the socket is up; without it, poll.
  const statePoll = realtime.state === "connected" ? false : STATE_REFRESH_MS;
  const timeZone = viewerTimeZone();
  const stateQuery = useQuery({
    ...getVehicleStateQueryOptions(vehicleIds),
    staleTime: STATE_REFRESH_MS,
    refetchInterval: statePoll,
  });
  const dailyQuery = useQuery({
    ...getDailyDrivingQueryOptions(
      vehicleIds,
      1,
      timeZone,
    ),
    staleTime: STATE_REFRESH_MS,
    refetchInterval: statePoll,
  });
  const devicesQuery = useQuery({
    ...getAllDevicesQueryOptions({ assigned: true }),
    enabled: vehicleIds.length > 0,
    staleTime: 5 * 60_000,
  });
  const details = useMemo(
    () => {
      const today = viewerToday();
      const states = new Map((stateQuery.data?.items ?? []).map(s => [
        s.vehicle_id,
        s,
      ]));
      const daily = new Map((dailyQuery.data ?? []).filter(d => d.date === today).map(d => [
        d.vehicle_id,
        d,
      ]));
      const devices = new Map((devicesQuery.data ?? []).filter(d => d.vehicleId).map(d => [
        d.vehicleId!,
        d,
      ]));
      const out = new Map<string, VehicleDetail>();
      for (const v of vehicles) {
        const d = daily.get(v.vehicleId);
        out.set(
          v.vehicleId,
          {
            state: states.get(v.vehicleId),
            device: devices.get(v.vehicleId),
            today: d
              ? {
                  distanceKm: d.distance_km, drivingMinutes: d.driving_minutes, idleMinutes: d.idle_minutes, trips: d.trips,
                }
              : undefined,
            zones: v.position
              ? zonesAt(
                  geofences,
                  v.position.lat,
                  v.position.lng,
                )
              : [],
          },
        );
      }
      return out;
    },
    [
      vehicles,
      stateQuery.data,
      dailyQuery.data,
      devicesQuery.data,
      geofences,
    ],
  );
  const stateRefreshedRef = useRef(0);

  const share = useShareVehicleLocation();
  const [
    sharingId,
    setSharingId,
  ] = useState<string | null>(null);

  // After a dropped connection, frames missed in the gap are gone — repaint from REST once.
  const wasDisconnectedRef = useRef(false);
  useEffect(
    () => {
      if (realtime.state === "connected") {
        if (wasDisconnectedRef.current)
          queryClient.invalidateQueries({ queryKey: FLEET_QUERY_KEY.trackingLive });
        wasDisconnectedRef.current = false;
      }
      else if (realtime.state !== "idle" && realtime.state !== "connecting") {
        wasDisconnectedRef.current = true;
      }
    },
    [
      realtime.state,
      queryClient,
    ],
  );

  // ─── Socket → cache. REST painted once; these move it. Only tracker state polls, and only while the socket is down. ─────────
  const patchSnapshot = (fn: (s: NonNullable<typeof snapshot>) => NonNullable<typeof snapshot>) =>
    queryClient.setQueryData<TrackingSnapshotResponse>(
      FLEET_QUERY_KEY.trackingLive,
      old =>
        old?.data ? {
          ...old, data: fn(old.data),
        } : old,
    );

  // Ids already refetched for, so an unknown vehicle costs one snapshot request, not one per frame.
  const refetchedForRef = useRef(new Set<string>());
  useRealtimeEvent<TrackingPositionsFrame>(
    "tracking.positions",
    (frame) => {
      const byId = new Map(frame.positions.map(p => [
        p.vehicleId,
        p,
      ]));
      // A vehicle we've never seen (added since first paint) needs the snapshot's row, not just a fix.
      const unknown = snapshot
        ? frame.positions.filter(p => !refetchedForRef.current.has(p.vehicleId) && !snapshot.vehicles.some(v => v.vehicleId === p.vehicleId))
        : [];
      if (unknown.length) {
        unknown.forEach(p => refetchedForRef.current.add(p.vehicleId));
        queryClient.invalidateQueries({ queryKey: FLEET_QUERY_KEY.trackingLive });
      }
      // A vehicle absent from the frame had no new fix — leave it exactly where it is.
      // fixedAt is authoritative, so an older fix never overwrites a newer one.
      patchSnapshot(s => ({
        ...s,
        vehicles: s.vehicles.map((v) => {
          const p = byId.get(v.vehicleId);
          if (!p || !isNewer(
            p.fixedAt,
            v.position?.fixedAt,
          )) {
            return v;
          }
          const {
            vehicleId: _id, ...position
          } = p;
          const next = {
            ...v, position,
          };
          return {
            ...next,
            status: resolveStatus(
              next,
              s.activeJobStatuses,
              s.offlineAfterMinutes,
            ),
          };
        }),
      }));
      setLastFrameAt(new Date().toISOString());
      if (Date.now() - stateRefreshedRef.current > STATE_REFRESH_MS) {
        stateRefreshedRef.current = Date.now();
        queryClient.invalidateQueries({ queryKey: TRACKING_QUERY_KEY.vehicleState(vehicleIds) });
        queryClient.invalidateQueries({
          queryKey: TRACKING_QUERY_KEY.dailyDriving(
            vehicleIds,
            1,
            timeZone,
          ),
        });
      }
    },
  );

  // A vehicle that stops reporting sends no frame — age it out locally. No API call, so not polling.
  useEffect(
    () => {
      const id = setInterval(
        () => queryClient.setQueryData<TrackingSnapshotResponse>(
          FLEET_QUERY_KEY.trackingLive,
          (old) => {
            const s = old?.data;
            if (!old || !s)
              return old;
            const aged = s.vehicles.map(v => (v.status !== "offline" && resolveStatus(
              v,
              s.activeJobStatuses,
              s.offlineAfterMinutes,
            ) === "offline"
              ? {
                  ...v, status: "offline" as const,
                }
              : v));
            return aged.some((v, i) => v !== s.vehicles[i])
              ? {
                  ...old,
                  data: {
                    ...s, vehicles: aged,
                  },
                }
              : old;
          },
        ),
        OFFLINE_SWEEP_MS,
      );
      return () => clearInterval(id);
    },
    [queryClient],
  );

  useRealtimeEvent<TrackingCounts>(
    "tracking.counts",
    (next) => {
      patchSnapshot(s => ({
        ...s, counts: next,
      }));
    },
  );

  // Jobs are not on position frames; this keeps a marker's "in progress" and job card in step with the status bar.
  useRealtimeEvent<TrackingVehicleJobEvent>(
    "tracking.vehicle_jobs",
    (event) => {
      patchSnapshot(s => ({
        ...s,
        vehicles: s.vehicles.map((v) => {
          if (v.vehicleId !== event.vehicle_id)
            return v;
          const next = {
            ...v, job: event.job,
          };
          return {
            ...next,
            status: resolveStatus(
              next,
              s.activeJobStatuses,
              s.offlineAfterMinutes,
            ),
          };
        }),
      }));
    },
  );

  useRealtimeEvent<TrackingAlertFrame>(
    "alert.triggered",
    (frame) => {
      const alert = alertFromFrame(frame);
      queryClient.setQueryData<{
        data: {
          total: number; items: TrackingAlert[];
        };
      }>(
        FLEET_QUERY_KEY.trackingAlerts(ALERTS_QUERY),
        old => (old?.data ? {
          ...old,
          data: {
            total: old.data.total + 1,
            items: [
              alert,
              ...old.data.items,
            ].slice(
              0,
              ALERT_LIMIT,
            ),
          },
        } : old),
      );
      toast.warning(alertHeadline(
        alert,
        vehicleNameFor(alert.vehicleId),
      ));
      // Zone alerts mean vehiclesInside changed — refresh that one list, on the event, not on a timer.
      if (ZONE_ALERT_TYPES.has(alert.type))
        queryClient.invalidateQueries({ queryKey: FLEET_QUERY_KEY.geofencesRoot });
    },
  );

  const selected = vehicles.find(v => v.vehicleId === selectedVehicle) ?? null;

  const togglePanel = (key: Exclude<PanelKey, null>) => setPanel(p => (p === key ? null : key));
  const openVehicle = (vehicleId: string) => {
    setSelectedVehicle(vehicleId);
    setHistoryFor(null);
    setExpanded(vehicleId);
    setPanel("vehicles");
    requestAnimationFrame(() => document.querySelector(`[data-vehicle-row="${vehicleId}"]`)?.scrollIntoView({ block: "nearest" }));
  };

  const toggleFollow = (v: TrackingVehicle) => {
    if (trackedVehicle === v.vehicleId) {
      setTrackedVehicle(null);
      toast.info(`Stopped tracking ${vehicleName(v)}`);
    }
    else {
      setTrackedVehicle(v.vehicleId);
      toast.success(`Now following ${vehicleName(v)} on the map`);
    }
  };
  const historyVehicle = historyFor ? vehicles.find(v => v.vehicleId === historyFor) ?? null : null;

  const handleShare = (v: TrackingVehicle) => {
    // Open the tab on the click itself so popup blockers allow it; point it at WhatsApp once the link exists.
    const win = window.open(
      "about:blank",
      "_blank",
    );
    if (win)
      win.opener = null;
    setSharingId(v.vehicleId);
    share.mutate(
      { id: v.vehicleId },
      {
        onSuccess: async ({ data }) => {
          if (data.alreadyShared || !data.url) {
            win?.close();
            // One live link per vehicle; its URL was shown once to whoever minted it.
            toast.info(
              `A live link is already out for ${vehicleLabel(v)}`,
              { description: `It expires ${formatDateTime(data.expiresAt)}. The link itself can't be shown again.` },
            );
            return;
          }
          let copied = false;
          try {
            await navigator.clipboard.writeText(data.url);
            copied = true;
          }
          catch {}
          const text = `Track ${data.jobReference ? `delivery ${data.jobReference}` : "your delivery"} live: ${data.url}`;
          const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
          if (win) {
            win.location.href = waUrl;
          }
          else {
            window.open(
              waUrl,
              "_blank",
              "noopener",
            );
          }
          // The URL is shown once and never again — if the clipboard refused it, show it here instead.
          toast.success(
            copied ? "Tracking link copied and WhatsApp opened" : "WhatsApp opened, but the link couldn't be copied",
            {
              description: copied
                ? `This is the only time the link is shown. Expires ${formatDateTime(data.expiresAt)}.`
                : `${data.url} (it won't be shown again). Expires ${formatDateTime(data.expiresAt)}.`,
              duration: copied ? undefined : 30_000,
            },
          );
        },
        onError: (error) => {
          win?.close();
          toast.error(error.statusCode === 404 ? "This vehicle can't be shared" : error.message);
        },
        onSettled: () => setSharingId(null),
      },
    );
  };

  if (liveQuery.isLoading) {
    return (
      <PageFrame>
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </PageFrame>
    );
  }

  if (snapshot && vehicles.length === 0) {
    return (
      <PageFrame>
        <div className="p-4 md:p-6">
          <EmptyState
            icon={Truck}
            title="No vehicles to track"
            description="Add vehicles to your fleet to see them on the live map"
            actionLabel="Add Vehicle"
            actionHref="/fleet"
          />
        </div>
      </PageFrame>
    );
  }

  const railItems: {
    key: Exclude<PanelKey, null> | "geofences" | "streetview" | "satellite" | "viewall"; icon: typeof Settings; label: string; onClick: () => void;
  }[] = [
    {
      key: "settings", icon: Settings, label: "Map settings", onClick: () => togglePanel("settings"),
    },
    {
      key: "geofences", icon: MapIcon, label: "Manage geofences", onClick: () => setGeofenceDialogOpen(true),
    },
    {
      key: "vehicles", icon: Search, label: "Search vehicles", onClick: () => togglePanel("vehicles"),
    },
    {
      key: "alerts", icon: AlertTriangle, label: "Alerts", onClick: () => togglePanel("alerts"),
    },
    {
      key: "streetview",
      icon: Eye,
      label: selected?.position ? "Street view" : "Street view (select a vehicle with a position)",
      onClick: () => {
        if (!selected) {
          toast.info("Select a vehicle to open Street View");
          return;
        }
        if (!selected.position) {
          toast.info(`${vehicleLabel(selected)} hasn't reported a position yet`);
          return;
        }
        setStreetView({
          lat: selected.position.lat, lng: selected.position.lng, heading: selected.position.heading ?? 0,
        });
      },
    },
    {
      key: "satellite",
      icon: Satellite,
      label: "Satellite view",
      onClick: () => setMapStyle(m => (m === "satellite" ? "map" : "satellite")),
    },
    {
      key: "viewall", icon: LayoutGrid, label: "View all vehicles", onClick: () => setSelectedVehicle(null),
    },
  ];

  const liveBadge = realtime.state === "connected"
    ? {
        icon: Wifi, text: "Live", className: "text-success", dot: "bg-success animate-pulse",
      }
    : realtime.state === "refused"
      ? {
          icon: WifiOff, text: REFUSED_COPY[realtime.reason] ?? `Live updates refused (${realtime.reason})`, className: "text-destructive", dot: "bg-destructive",
        }
      : realtime.state === "disconnected"
        ? {
            icon: WifiOff, text: "Offline, reconnecting", className: "text-warning", dot: "bg-warning",
          }
        : {
            icon: WifiOff, text: "Connecting...", className: "text-warning", dot: "bg-warning",
          };
  const LiveIcon = liveBadge.icon;

  const mapSurface = (
    <div className={isFullscreen ? "fixed inset-0 isolate z-40 bg-background" : "absolute inset-0 isolate"}>
      {liveQuery.isError
        ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
              <p>Unable to load live tracking.</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => liveQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          )
        : (
            <LiveTrackingMap
              vehicles={vehicles}
              individual={individual}
              geofences={geofences}
              showGeofences={showGeofences}
              tileStyle={mapStyle}
              routes={routes}
              alertPins={alertPins}
              selectedVehicleId={selectedVehicle}
              followVehicleId={trackedVehicle}
              onVehicleSelect={openVehicle}
              onMapReady={(m) => {
                mapInstance.current = m;
              }}
              details={details}
              trace={traceOverlay}
            />
          )}

      {/* Connection badge — FleetMap's realtime badge. */}
      <div
        className="absolute top-4 left-4 bg-card/95 backdrop-blur-sm rounded-full px-3 py-1.5 border border-border shadow-lg z-[1000] flex items-center gap-2"
        title={snapshot ? `Frames every ${Math.round(snapshot.frameIntervalMs / 1000)}s · offline after ${snapshot.offlineAfterMinutes} min without a fix` : undefined}
      >
        <LiveIcon className={`h-3.5 w-3.5 ${liveBadge.className}`} />
        <div className={`h-2 w-2 rounded-full ${liveBadge.dot}`} />
        <span className="text-xs font-medium">{liveBadge.text}</span>
        {realtime.state === "connected" && lastFrameAt && (
          <span className="text-xs text-muted-foreground ml-1">{formatRelative(lastFrameAt)}</span>
        )}
      </div>

      {trackedVehicle && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[1000] flex items-center gap-2 rounded-full border border-primary/30 bg-card/95 px-3 py-1.5 shadow-lg backdrop-blur-md">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
          </span>
          <span className="text-xs font-medium">
            {`Tracking ${(() => {
              const v = vehicles.find(x => x.vehicleId === trackedVehicle);
              return v ? vehicleName(v) : trackedVehicle;
            })()}`}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-5 w-5"
            aria-label="Stop tracking"
            onClick={() => {
              const v = vehicles.find(x => x.vehicleId === trackedVehicle);
              if (v)
                toggleFollow(v);
              else
                setTrackedVehicle(null);
            }}
          >
            <X className="h-3 w-3" />
          </Button>
        </div>
      )}

      {panel && (
        <div className="absolute top-0 left-0 h-full w-[320px] max-w-[85vw] z-[1000] bg-card/95 backdrop-blur-md border-r border-border shadow-xl flex flex-col animate-in slide-in-from-left duration-200">
          <div className="flex items-center justify-between p-3 border-b border-border">
            <p className="text-sm font-semibold">
              {panel === "settings" && "Map layers"}
              {panel === "vehicles" && (historyVehicle ? "Vehicle history" : `Vehicles (${listedVehicles.length})`)}
              {panel === "alerts" && `Open alerts${alertsTotal === undefined ? "" : ` (${alertsTotal})`}`}
            </p>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => {
                setPanel(null);
                setHistoryFor(null);
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {panel === "settings" && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-sm flex items-center gap-2">
                    <MapIcon className="h-4 w-4 text-muted-foreground" />
                    {" "}
                    Map type
                  </Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={mapStyle === "map" ? "default" : "outline"}
                      className="h-8 text-xs gap-1.5"
                      onClick={() => setMapStyle("map")}
                    >
                      <MapIcon className="h-3.5 w-3.5" />
                      {" "}
                      Map
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={mapStyle === "satellite" ? "default" : "outline"}
                      className="h-8 text-xs gap-1.5"
                      onClick={() => setMapStyle("satellite")}
                    >
                      <Satellite className="h-3.5 w-3.5" />
                      {" "}
                      Satellite
                    </Button>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="geofences"
                    className="text-sm flex items-center gap-2"
                  >
                    <Shield className="h-4 w-4 text-muted-foreground" />
                    Geofences
                  </Label>
                  <Switch
                    id="geofences"
                    checked={showGeofences}
                    onCheckedChange={setShowGeofences}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="routes"
                    className="text-sm flex items-center gap-2"
                  >
                    <Route className="h-4 w-4 text-muted-foreground" />
                    Routes (last hour)
                  </Label>
                  <Switch
                    id="routes"
                    checked={showRoutes}
                    onCheckedChange={setShowRoutes}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="alerts"
                    className="text-sm flex items-center gap-2"
                  >
                    <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                    Alerts
                  </Label>
                  <Switch
                    id="alerts"
                    checked={showAlerts}
                    onCheckedChange={setShowAlerts}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="legend"
                    className="text-sm flex items-center gap-2"
                  >
                    <LayoutGrid className="h-4 w-4 text-muted-foreground" />
                    Legend
                  </Label>
                  <Switch
                    id="legend"
                    checked={showLegend}
                    onCheckedChange={setShowLegend}
                  />
                </div>
              </div>
            )}

            {panel === "vehicles" && historyVehicle && (
              <VehicleHistoryPanel
                key={historyVehicle.vehicleId}
                vehicleId={historyVehicle.vehicleId}
                vehicleName={vehicleName(historyVehicle)}
                onTrace={setTraceOverlay}
                onFocus={position => mapInstance.current?.flyTo(
                  position,
                  16,
                  { duration: 0.6 },
                )}
                onClose={() => setHistoryFor(null)}
              />
            )}

            {panel === "vehicles" && !historyVehicle && (
              <>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search vehicles..."
                    className="pl-8 h-9"
                    value={searchInput}
                    onChange={(e) => {
                      setSearchInput(e.target.value);
                      debouncedSetSearch(e.target.value);
                    }}
                  />
                  {search && searchQuery.isFetching && (
                    <Loader2 className="absolute right-2.5 inset-y-0 my-auto h-4 w-4 animate-spin text-muted-foreground" />
                  )}
                </div>
                <Select
                  value={fleetFilter}
                  onValueChange={setFleetFilter}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="All fleets" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All fleets</SelectItem>
                    {fleets.map(f => (
                      <SelectItem
                        key={f.id}
                        value={f.id}
                      >
                        {f.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="space-y-1.5">
                  {listedVehicles.map((vehicle) => {
                    const meta = STATUS_META[vehicle.status];
                    const isSelected = selectedVehicle === vehicle.vehicleId;
                    const isExpanded = expanded === vehicle.vehicleId;
                    const detail = details.get(vehicle.vehicleId);
                    const state = detail?.state;
                    const network = networkOf(
                      vehicle.status,
                      detail,
                    );
                    const battery = trackerBatteryOf(detail);
                    const power = vehiclePowerOf(detail);
                    const eta = liveEta(vehicle);
                    const heading = compass(vehicle.position?.heading);
                    const fuel = vehicle.fuelLevelPercent ?? vehicle.fuelLevel ?? state?.fuel_level;
                    const facts: {
                      icon: typeof Gauge; label: string; value: string; tone?: string;
                    }[] = [];
                    if (vehicle.position) {
                      facts.push({
                        icon: MapPin,
                        label: "Position",
                        value: `${vehicle.position.lat.toFixed(5)}, ${vehicle.position.lng.toFixed(5)}${detail?.zones.length ? ` · in ${detail.zones.join(", ")}` : ""}`,
                      });
                      facts.push({
                        icon: Clock,
                        label: "Last GPS position",
                        value: formatDateTime(vehicle.position.fixedAt),
                      });
                    }
                    if (state) {
                      facts.push({
                        icon: Satellite,
                        label: "GPS",
                        value: `${state.gps_valid ? "Valid fix" : "No fix in last report"}${state.satellites != null ? ` · ${state.satellites} satellites` : ""}`,
                        tone: state.gps_valid ? undefined : "text-warning",
                      });
                      if (state.engine_on != null) {
                        facts.push({
                          icon: Key,
                          label: "Ignition",
                          value: `${state.engine_on ? "On" : "Off"}${state.engine_on_at ? ` · as of ${formatRelative(state.engine_on_at)}` : ""}`,
                        });
                      }
                      if (battery) {
                        facts.push({
                          icon: BatteryMedium,
                          label: "Tracker battery",
                          value: [
                            battery.percent != null ? `${Math.round(battery.percent)}%` : null,
                            battery.volts != null ? `${battery.volts.toFixed(2)} V` : null,
                          ].filter(Boolean).join(" · "),
                        });
                      }
                      if (power != null) {
                        facts.push({
                          icon: Zap, label: "Vehicle power", value: `${power.toFixed(1)} V`,
                        });
                      }
                      if (state.odometer_km != null) {
                        facts.push({
                          icon: Gauge, label: "Odometer", value: `${Math.round(state.odometer_km).toLocaleString()} km`,
                        });
                      }
                      if (state.distance_tracked_km != null) {
                        facts.push({
                          icon: Gauge, label: "Distance tracked", value: `${state.distance_tracked_km.toLocaleString(
                            undefined,
                            { maximumFractionDigits: 1 },
                          )} km since install`,
                        });
                      }
                      if (state.alarm) {
                        facts.push({
                          icon: AlertTriangle, label: "Alarm", value: state.alarm, tone: "text-destructive",
                        });
                      }
                    }
                    if (detail?.today) {
                      facts.push({
                        icon: Route,
                        label: "Today",
                        value: `${detail.today.distanceKm.toFixed(1)} km · ${formatMinutes(detail.today.drivingMinutes)} driving · ${formatMinutes(detail.today.idleMinutes)} idling · ${detail.today.trips} ${detail.today.trips === 1 ? "trip" : "trips"}`,
                      });
                    }
                    if (detail?.device) {
                      facts.push({
                        icon: Cpu,
                        label: "Tracker",
                        value: `${[
                          detail.device.manufacturer,
                          detail.device.model,
                        ].filter(Boolean).join(" ")} · IMEI …${detail.device.imei.slice(-4)}`,
                      });
                    }
                    return (
                      <div
                        key={vehicle.vehicleId}
                        data-vehicle-row={vehicle.vehicleId}
                        className={`p-2.5 rounded-xl cursor-pointer transition-all ${isSelected ? "bg-primary/10 border border-primary/30" : "bg-muted/30 hover:bg-muted/50 border border-transparent"}`}
                        onClick={() => setSelectedVehicle(vehicle.vehicleId)}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className={`h-2 w-2 rounded-full shrink-0 ${meta.dot}`} />
                            <div className="min-w-0">
                              <span className="font-medium text-sm block truncate">{vehicleName(vehicle)}</span>
                              <span className="text-[10px] text-muted-foreground block truncate">{vehicleLabel(vehicle)}</span>
                            </div>
                          </div>
                          <Badge
                            variant="outline"
                            className={`text-[10px] shrink-0 ${meta.text}`}
                          >
                            {meta.label}
                          </Badge>
                        </div>
                        {!individual && <p className="text-xs text-muted-foreground mb-1.5 truncate">{vehicle.driverName || "Unassigned"}</p>}
                        {!individual && vehicle.job && (
                          <div className="mb-1.5 rounded-lg bg-primary/5 border border-primary/20 px-2 py-1.5">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-primary">
                              <Package className="h-3 w-3 shrink-0" />
                              <span className="truncate">{vehicle.job.reference}</span>
                              {eta && (
                                <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                                  {`ETA ${eta.minutes < 1 ? "now" : formatMinutes(eta.minutes)}`}
                                </span>
                              )}
                            </div>
                            {(vehicle.job.pickupAddress || vehicle.job.deliveryAddress || vehicle.job.dropoffAddress) && (
                              <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                                {`${vehicle.job.pickupAddress ?? "-"} → ${vehicle.job.deliveryAddress ?? vehicle.job.dropoffAddress ?? "-"}`}
                              </p>
                            )}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Navigation
                              className="h-3 w-3"
                              style={vehicle.position?.heading != null ? { transform: `rotate(${vehicle.position.heading - 45}deg)` } : undefined}
                            />
                            {vehicle.position?.speedKph != null ? `${Math.round(vehicle.position.speedKph)} km/h${heading ? ` ${heading}` : ""}` : "-"}
                          </span>
                          {fuel != null && (
                            <span className="flex items-center gap-1">
                              <Fuel className="h-3 w-3" />
                              {`${Math.round(fuel)}%`}
                            </span>
                          )}
                          {network && (
                            <span
                              title="GSM signal"
                              className={`flex items-center gap-1 ${network.tone === "degraded" ? "text-warning" : ""}`}
                            >
                              <Signal className="h-3 w-3" />
                              {network.percent != null ? `${Math.round(network.percent)}%` : network.label}
                            </span>
                          )}
                          {battery?.percent != null && (
                            <span
                              title="Tracker battery"
                              className="flex items-center gap-1"
                            >
                              <BatteryMedium className="h-3 w-3" />
                              {`${Math.round(battery.percent)}%`}
                            </span>
                          )}
                          <span className="flex items-center gap-1 truncate">
                            <Clock className="h-3 w-3" />
                            {vehicle.position ? formatRelative(vehicle.position.fixedAt) : "Never reported"}
                          </span>
                        </div>

                        {facts.length > 0 && (
                          <button
                            type="button"
                            className="mt-1.5 flex items-center gap-1 text-[10px] font-medium text-primary"
                            aria-expanded={isExpanded}
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpanded(x => (x === vehicle.vehicleId ? null : vehicle.vehicleId));
                            }}
                          >
                            <ChevronDown className={`h-3 w-3 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                            {isExpanded ? "Less detail" : "More detail"}
                          </button>
                        )}
                        {isExpanded && (
                          <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 rounded-lg bg-background/60 p-2 text-[10px]">
                            {facts.map(({
                              icon: Icon, label, value, tone,
                            }) => (
                              <div
                                key={label}
                                className="contents"
                              >
                                <dt className="flex items-center gap-1 text-muted-foreground">
                                  <Icon className="h-3 w-3" />
                                  {label}
                                </dt>
                                <dd className={`min-w-0 break-words font-medium ${tone ?? "text-foreground"}`}>{value}</dd>
                              </div>
                            ))}
                          </dl>
                        )}

                        {isSelected && (
                          <div className="mt-2 pt-2 border-t border-border/30 space-y-2">
                            {!individual && vehicle.driverId && (
                              <DriverCommunicationActions
                                driverId={vehicle.driverId}
                                driverName={vehicle.driverName ?? ""}
                                driverPhone={vehicle.driverPhone ?? ""}
                                variant="inline"
                                size="sm"
                              />
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full text-xs gap-1.5"
                              onClick={(e) => {
                                e.stopPropagation();
                                setHistoryFor(vehicle.vehicleId);
                              }}
                            >
                              <History className="h-3.5 w-3.5" />
                              History
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full text-xs gap-1.5"
                              disabled={!vehicle.position}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (vehicle.position) {
                                  window.open(
                                    `https://www.google.com/maps/dir/?api=1&destination=${vehicle.position.lat},${vehicle.position.lng}`,
                                    "_blank",
                                    "noopener",
                                  );
                                }
                              }}
                            >
                              <GoogleMapsIcon />
                              Navigate to Vehicle via Google Map
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full text-xs gap-1.5"
                              disabled={sharingId === vehicle.vehicleId}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleShare(vehicle);
                              }}
                            >
                              {sharingId === vehicle.vehicleId ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <WhatsAppIcon />}
                              Share location via WhatsApp
                            </Button>
                            <Button
                              variant={trackedVehicle === vehicle.vehicleId ? "gradient" : "outline"}
                              size="sm"
                              className="w-full text-xs gap-1.5"
                              disabled={!vehicle.position}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFollow(vehicle);
                              }}
                            >
                              <Crosshair className="h-3.5 w-3.5" />
                              {trackedVehicle === vehicle.vehicleId ? "Stop tracking" : "Track vehicle"}
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {listedVehicles.length === 0 && (liveQuery.isLoading || (search && (searchQuery.isPending || searchQuery.isPlaceholderData))
                    ? (
                        <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          {liveQuery.isLoading ? "Loading vehicles..." : "Searching..."}
                        </div>
                      )
                    : (
                        <p className="text-xs text-muted-foreground text-center py-6">
                          {search || fleetIds ? "No vehicles match your search" : "No vehicles yet"}
                        </p>
                      ))}
                </div>
              </>
            )}

            {panel === "alerts" && (
              alertsQuery.isLoading
                ? <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin text-muted-foreground" />
                : alertsQuery.isError
                  ? <p className="text-xs text-destructive text-center py-6">Unable to load alerts.</p>
                  : alerts.length === 0
                    ? <p className="text-xs text-muted-foreground text-center py-6">No open alerts</p>
                    : (
                        <div className="space-y-1.5">
                          {alerts.map(alert => (
                            <div
                              key={alert.id}
                              className={`p-2.5 rounded-xl text-xs ${alert.severity === "critical" || alert.severity === "high" ? "bg-destructive/10" : alert.severity === "medium" ? "bg-warning/10" : "bg-muted/30"}`}
                            >
                              <div className="min-w-0">
                                <p className="font-medium">
                                  {alertHeadline(
                                    alert,
                                    vehicleNameFor(alert.vehicleId),
                                  )}
                                </p>
                                <p className="text-muted-foreground mt-0.5 flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {formatRelative(alertTime(alert))}
                                </p>
                              </div>
                              {alert.vehicleId && (
                                <div className="flex justify-end mt-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="shrink-0 h-6 text-[10px] px-2 gap-1 border border-border"
                                    onClick={() => {
                                      const v = vehicles.find(x => x.vehicleId === alert.vehicleId);
                                      setSelectedVehicle(alert.vehicleId ?? null);
                                      setPanel(null);
                                      if (v && trackedVehicle !== v.vehicleId)
                                        toggleFollow(v);
                                    }}
                                  >
                                    <MapPin className="h-3 w-3" />
                                    Track vehicle
                                  </Button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )
            )}
          </div>
        </div>
      )}

      <TooltipProvider delayDuration={200}>
        <div className="absolute top-36 right-4 z-[1000] flex flex-col gap-2 sm:top-4">
          {railItems.map(({
            key, icon: Icon, label, onClick,
          }) => (
            <Tooltip key={key}>
              <TooltipTrigger asChild>
                <Button
                  variant={(key === "satellite" ? mapStyle === "satellite" : panel === key) ? "default" : "secondary"}
                  size="icon"
                  className="h-10 w-10 rounded-full shadow-lg"
                  onClick={onClick}
                  aria-label={label}
                >
                  <Icon className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="left">{label}</TooltipContent>
            </Tooltip>
          ))}

          <div className="mt-1 flex flex-col gap-2">
            <Button
              variant="secondary"
              size="icon"
              className="h-10 w-10 rounded-full shadow-lg"
              onClick={() => mapInstance.current?.zoomIn()}
              aria-label="Zoom in"
            >
              <Plus className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              className="h-10 w-10 rounded-full shadow-lg"
              onClick={() => mapInstance.current?.zoomOut()}
              aria-label="Zoom out"
            >
              <Minus className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </TooltipProvider>

      {/* Fleet-wide counts from the server (snapshot, then tracking.counts) — never from the list or the search. */}
      {counts && (
        <div className={cn(
          "absolute top-14 left-3 right-3 z-[1000] grid grid-cols-2 items-center gap-2 rounded-2xl border border-border bg-card/95 backdrop-blur-md px-3 py-2 shadow-lg sm:top-4 sm:right-auto sm:-translate-x-1/2 sm:flex",
          panel ? "max-sm:hidden sm:left-[calc(50%+160px)]" : "sm:left-1/2",
        )}
        >
          {(Object.keys(STATUS_META) as TrackingStatus[]).map(key => (
            <div
              key={key}
              className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-muted/40"
            >
              <span className={`h-2 w-2 rounded-full ${STATUS_META[key].dot}`} />
              <span className={`text-sm font-semibold ${STATUS_META[key].text}`}>{counts[key] ?? 0}</span>
              <span className="text-[11px] text-muted-foreground whitespace-nowrap">{STATUS_META[key].label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Legend — FleetMap's; zone dots use the same colours the circles are drawn with. */}
      {showLegend && (
        <div className={cn(
          "absolute bottom-4 bg-card/95 backdrop-blur-sm rounded-lg border border-border p-3 shadow-lg z-[1000]",
          panel ? "max-sm:hidden left-[336px]" : "left-4",
        )}
        >
          <p className="text-xs font-medium mb-2">Legend</p>
          <div className="space-y-1.5">
            {(Object.keys(STATUS_META) as TrackingStatus[]).map(key => (
              <div
                key={key}
                className="flex items-center gap-2"
              >
                <div className={`h-3 w-3 rounded-full ${STATUS_META[key].dot}`} />
                <span className="text-xs text-muted-foreground">{STATUS_META[key].label}</span>
              </div>
            ))}
            {traceOverlay && (
              <>
                <div className="h-px bg-border my-1.5" />
                <div className="flex items-center gap-2">
                  <div className="h-1 w-3 rounded-full bg-[#2563eb]" />
                  <span className="text-xs text-muted-foreground">History trace</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-[#f59e0b]" />
                  <span className="text-xs text-muted-foreground">Stop (5 min or more)</span>
                </div>
              </>
            )}
            {showGeofences && (
              <>
                <div className="h-px bg-border my-1.5" />
                {Object.entries(zoneTypeLabels).map(([
                  category,
                  label,
                ]) => (
                  <div
                    key={category}
                    className="flex items-center gap-2"
                  >
                    <div
                      className={`h-3 w-3 rounded-full border-2 ${category === "restricted" ? "border-dashed" : ""}`}
                      style={{
                        borderColor: zoneTypeColors[category],
                        background: `${zoneTypeColors[category]}33`,
                      }}
                    />
                    <span className="text-xs text-muted-foreground">{label}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      <div className="absolute bottom-4 right-4 z-[1000]">
        <Button
          variant="secondary"
          size="icon"
          className="h-10 w-10 rounded-full shadow-lg"
          onClick={() => {
            setIsFullscreen(f => !f);
            setTimeout(
              () => mapInstance.current?.invalidateSize(),
              250,
            );
          }}
          aria-label={isFullscreen ? "Minimize map" : "Maximize map"}
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <PageFrame>
        <div className="relative min-h-0 w-full flex-1 overflow-hidden">
          {mapSurface}
        </div>
      </PageFrame>

      <GeofenceManagementDialog
        open={geofenceDialogOpen}
        onOpenChange={setGeofenceDialogOpen}
      />

      {/* ponytail: street view is client-side per spec §8 — Google's keyless embed, pointed with the fix's heading. */}
      <Dialog
        open={!!streetView}
        onOpenChange={o => !o && setStreetView(null)}
      >
        <DialogContent className="max-w-4xl p-0 overflow-hidden">
          <DialogHeader className="p-4 pb-2">
            <DialogTitle>Street View</DialogTitle>
            <DialogDescription>
              {streetView ? `${streetView.lat.toFixed(5)}, ${streetView.lng.toFixed(5)}` : ""}
            </DialogDescription>
          </DialogHeader>
          {streetView && (
            <iframe
              title="Street view"
              className="h-[60vh] w-full border-0"
              loading="lazy"
              allowFullScreen
              src={`https://maps.google.com/maps?q=&layer=c&cbll=${streetView.lat},${streetView.lng}&cbp=11,${Math.round(streetView.heading)},0,0,0&output=svembed`}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
