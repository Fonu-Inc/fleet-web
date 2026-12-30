import type {
  TrackerHeartbeatEvent,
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
import type { ReactNode } from "react";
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
  getAlertsQueryOptions,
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
  AlertTriangle, Battery, Clock, Cpu, Crosshair, Eye, Fuel, Gauge, History, KeyRound, LayoutGrid,
  Loader2, Map as MapIcon, MapPin, Maximize2, Minimize2, Minus, Navigation,
  Plus, Route, Satellite, Search, Settings, Shield, Signal, Truck, Wifi, WifiOff, X,
} from "lucide-react";
import {
  useCallback, useEffect, useMemo, useRef, useState,
} from "react";
import { toast } from "sonner";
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
import { zoneTypeColors } from "@/features/fleet/utils/geofenceZones";
import { LiveTrackingMap } from "@/features/map/components/ui/LiveTrackingMap";
import { VehicleHistoryPanel } from "@/features/map/components/ui/VehicleHistoryPanel";
import {
  PinMetric, PinRow, PinSummaryLine,
} from "@/features/map/components/ui/VehiclePin";
import {
  useRealtimeEvent, useRealtimeStatus,
} from "@/features/map/hooks/useRealtime";
import { createPlaybackChannel } from "@/features/map/lib/playback";
import { cn } from "@/lib/utils";
import {
  alertFromFrame, alertHeadline, alertPosition, alertTime, ZONE_ALERT_TYPES, zoneNameOf,
} from "../../lib/alertText";
import {
  formatMinutes, heldPosition, pinSummary, shownValue, vehiclePowerOf, viewerTimeZone, viewerToday, zonesAt,
} from "../../lib/vehicleDetails";

type PanelKey = "settings" | "vehicles" | "alerts" | null;

const STATUS_META: Record<TrackingStatus, {
  label: string; dot: string; text: string; badge: string;
}> = {
  active: {
    label: "Active", dot: "bg-success", text: "text-success", badge: "shadow-none border-success/20 bg-success/10 text-success hover:bg-success/10 dark:border-success/20 dark:bg-success/10 dark:text-success",
  },
  in_progress: {
    label: "In progress", dot: "bg-primary", text: "text-primary", badge: "shadow-none border-info/20 bg-info/10 text-info hover:bg-info/10 dark:border-info/20 dark:bg-info/10 dark:text-info",
  },
  idle: {
    label: "Idle", dot: "bg-warning", text: "text-warning", badge: "",
  },
  offline: {
    label: "Offline", dot: "bg-muted-foreground", text: "text-muted-foreground", badge: "",
  },
};

/** The design's legend names the two zone types in sentence case. */
const LEGEND_ZONE_LABELS: Record<string, string> = {
  custom: "Custom zone",
  restricted: "Restricted zone",
};

const WHATSAPP_PATH = "M12 2a10 10 0 0 0-8.66 15L2 22l5.15-1.35A10 10 0 1 0 12 2Zm0 18a8 8 0 0 1-4.1-1.13l-.36-.21-3.06.8.82-2.98-.24-.38A8 8 0 1 1 12 20Zm4.4-5.6c-.24-.12-1.42-.7-1.64-.78-.22-.08-.38-.12-.54.12s-.62.78-.76.94-.28.18-.52.06a6.6 6.6 0 0 1-1.92-1.18 7.2 7.2 0 0 1-1.33-1.65c-.14-.24-.01-.37.1-.49l.36-.42c.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42s-.54-1.3-.74-1.78c-.2-.46-.4-.4-.54-.4h-.46c-.16 0-.42.06-.64.3s-.84.82-.84 2 .86 2.32.98 2.48 1.7 2.6 4.1 3.64c.58.25 1.03.4 1.38.5.58.19 1.1.16 1.52.1.46-.07 1.42-.58 1.62-1.14s.2-1.04.14-1.14-.22-.16-.46-.28Z";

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

const SMALL_SCREEN = "(max-width: 639px)";
const isSmallScreen = () => window.matchMedia(SMALL_SCREEN).matches;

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
// A tracker that checks in without a GPS lock is connected: held where it was last fixed, never moving.
function withLiveState(
  v: TrackingVehicle,
  activeJobStatuses: string[],
  offlineAfterMinutes: number,
  now = Date.now(),
): TrackingVehicle {
  const fresh = (at?: string | null) => Boolean(at) && now - Date.parse(at!) <= offlineAfterMinutes * 60_000;
  const gpsFix = fresh(v.position?.fixedAt);
  const status: TrackingStatus = !gpsFix && !fresh(v.lastSeenAt)
    ? "offline"
    : v.job && activeJobStatuses.includes(v.job.status)
      ? "in_progress"
      : gpsFix && (v.position?.speedKph ?? 0) > 5 ? "active" : "idle";
  return status === v.status && gpsFix === v.gpsFix
    ? v
    : {
        ...v, status, gpsFix,
      };
}

const OFFLINE_SWEEP_MS = 30_000;

export default function LiveMap() {
  const queryClient = useQueryClient();
  // Owner-operators are individuals: no driver or job details on their vehicles.
  const individual = useIsOwnerOperatorAccount();
  const shownStatuses = (Object.keys(STATUS_META) as TrackingStatus[]).filter(key => !individual || key !== "in_progress");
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
  ] = useState(() => !isSmallScreen());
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
  const mapInstance = useRef<L.Map | null>(null);
  const [playbackChannel] = useState(createPlaybackChannel);

  const debouncedSetSearch = useMemo(
    () => debounce(
      (v: string) => setSearch(v.trim()),
      300,
    ),
    [],
  );
  // The panel resizes the map (sm and up), so Leaflet has to measure it again.
  const panelOpen = panel !== null;
  useEffect(
    () => {
      const id = setTimeout(
        () => mapInstance.current?.invalidateSize(),
        0,
      );
      return () => clearTimeout(id);
    },
    [panelOpen],
  );
  // Full-page map: Escape collapses it, like the Collapse map button (change log #13).
  const setFullscreen = useCallback(
    (next: boolean) => {
      setIsFullscreen(next);
      setTimeout(
        () => mapInstance.current?.invalidateSize(),
        250,
      );
    },
    [],
  );
  useEffect(
    () => {
      if (!isFullscreen)
        return;
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape")
          setFullscreen(false);
      };
      window.addEventListener(
        "keydown",
        onKey,
      );
      return () => window.removeEventListener(
        "keydown",
        onKey,
      );
    },
    [
      isFullscreen,
      setFullscreen,
    ],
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
  const zonesVisible = showGeofences;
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
        const markerAt = Date.parse(v.position?.fixedAt ?? "");
        const history = [...(trailsByVehicle.get(v.vehicleId) ?? [])]
          .filter(p => p.latitude != null && p.longitude != null)
          .filter(p => !(Date.parse(p.fix_time ?? p.observed_at ?? "") > markerAt))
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
  // The selected vehicle's newest zone crossing, so a vehicle that left a zone says so, not just one inside it.
  const zoneEventsQuery = useQuery({
    ...getAlertsQueryOptions({
      params: {
        vehicleId: selectedVehicle ?? "", limit: 50,
      },
    }),
    enabled: !!selectedVehicle,
    staleTime: 60_000,
  });
  const lastZoneEvent = useMemo(
    () => (zoneEventsQuery.data?.data ?? []).find(a => a.type === "geofence_entry" || a.type === "geofence_exit") ?? null,
    [zoneEventsQuery.data],
  );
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
          return withLiveState(
            {
              ...v, position,
            },
            s.activeJobStatuses,
            s.offlineAfterMinutes,
          );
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
            const aged = s.vehicles.map(v => withLiveState(
              v,
              s.activeJobStatuses,
              s.offlineAfterMinutes,
            ));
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
          return withLiveState(
            {
              ...v, job: event.job,
            },
            s.activeJobStatuses,
            s.offlineAfterMinutes,
          );
        }),
      }));
    },
  );

  // A tracker checking in without a GPS fix is still connected.
  useRealtimeEvent<TrackerHeartbeatEvent>(
    "device.heartbeat.received",
    (event) => {
      patchSnapshot(s => ({
        ...s,
        vehicles: s.vehicles.map(v => (v.vehicleId === event.vehicle_id
          ? withLiveState(
              {
                ...v, lastSeenAt: new Date().toISOString(),
              },
              s.activeJobStatuses,
              s.offlineAfterMinutes,
            )
          : v)),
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
      if (ZONE_ALERT_TYPES.has(alert.type)) {
        queryClient.invalidateQueries({ queryKey: FLEET_QUERY_KEY.geofencesRoot });
        queryClient.invalidateQueries({
          queryKey: [
            "fleet",
            "alerts",
          ],
        });
      }
    },
  );

  const selected = vehicles.find(v => v.vehicleId === selectedVehicle) ?? null;

  const togglePanel = (key: Exclude<PanelKey, null>) => setPanel(p => (p === key ? null : key));
  const openVehicle = (vehicleId: string) => {
    setSelectedVehicle(vehicleId);
    setHistoryFor(null);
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
          const text = individual
            ? `Follow ${vehicleLabel(v)} live: ${data.url}`
            : `Track ${data.jobReference ? `delivery ${data.jobReference}` : "your delivery"} live: ${data.url}`;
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
            description={individual ? "Add your vehicles to see them on the live map" : "Add vehicles to your fleet to see them on the live map"}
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
      key: "viewall",
      icon: LayoutGrid,
      label: "View all vehicles",
      onClick: () => setSelectedVehicle(null),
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
            // The open panel takes its 320px from the map rather than covering it (design: sm:left-[320px]).
            <div className="absolute inset-0 bg-background">
              <div className={`absolute inset-y-0 right-0 ${panel ? "left-0 sm:left-[320px]" : "left-0"}`}>
                <LiveTrackingMap
                  vehicles={vehicles}
                  geofences={geofences}
                  showGeofences={zonesVisible}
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
                  playbackChannel={playbackChannel}
                />
              </div>
            </div>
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
        <div className="absolute top-0 left-0 h-full w-[320px] max-w-[85%] z-[1000] bg-card/95 backdrop-blur-md border-r border-border shadow-xl flex flex-col animate-in slide-in-from-left duration-200">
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
              aria-label="Close map panel"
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
                individual={individual}
                channel={playbackChannel}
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
                    placeholder="Search by vehicle or registration number..."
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
                {!individual && (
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
                )}
                <div className="space-y-1.5">
                  {listedVehicles.map((vehicle) => {
                    const meta = STATUS_META[vehicle.status];
                    const isSelected = selectedVehicle === vehicle.vehicleId;
                    const detail = details.get(vehicle.vehicleId);
                    const state = detail?.state;
                    const today = detail?.today;
                    const power = vehiclePowerOf(detail);
                    const fuel = vehicle.fuelLevelPercent ?? vehicle.fuelLevel ?? state?.fuel_level;
                    const position = vehicle.position;
                    const name = vehicleName(vehicle);
                    const registration = vehicleLabel(vehicle);
                    const summary = pinSummary(
                      vehicle,
                      detail,
                    );

                    let body: ReactNode;
                    if (isSelected) {
                      const held = heldPosition(
                        vehicle,
                        detail,
                      );
                      const gpsFix = !position
                        ? "Unavailable"
                        : held === "parked"
                          ? `Parked · position from ${formatDateTime(position.fixedAt)}`
                          : held === "weak_gps"
                            ? `Weak GPS signal · last fix ${formatDateTime(position.fixedAt)}`
                            : `GPS fix${state?.satellites != null ? ` · ${state.satellites} satellites` : ""} · ${formatDateTime(position.fixedAt)}`;
                      const vehiclePower = power != null
                        ? `${power.toFixed(1)} V`
                        : state?.external_power == null
                          ? "Unavailable"
                          : state.external_power
                            ? "Connected"
                            : `Disconnected${state.external_power_at ? ` since ${formatDateTime(state.external_power_at)}` : ""}`;
                      const deviceName = detail?.device
                        ? `${[
                          detail.device.manufacturer,
                          detail.device.model,
                        ].filter(Boolean).join(" ")} · …${detail.device.imei.slice(-4)}`
                        : null;
                      const following = trackedVehicle === vehicle.vehicleId;
                      const sharing = sharingId === vehicle.vehicleId;
                      const actions: {
                        key: string; label: string; ariaLabel: string; icon: ReactNode; onClick: () => void; disabled?: boolean;
                      }[] = [
                        {
                          key: "replay",
                          label: "History",
                          ariaLabel: "View journey history",
                          icon: <History className="h-4 w-4" />,
                          onClick: () => {
                            setTrackedVehicle(null);
                            setHistoryFor(vehicle.vehicleId);
                          },
                        },
                        {
                          key: "track",
                          label: following ? "Stop" : "Track",
                          ariaLabel: following ? "Stop tracking" : "Track vehicle",
                          icon: <Crosshair className="h-4 w-4" />,
                          disabled: !position,
                          onClick: () => toggleFollow(vehicle),
                        },
                        {
                          key: "navigate",
                          label: "Google Maps",
                          ariaLabel: "Navigate to vehicle via Google Maps",
                          // The design's Google Maps logo image is missing from the design app (404), so a directions icon stands in.
                          icon: <Navigation className="h-4 w-4" />,
                          disabled: !position,
                          onClick: () => {
                            if (position) {
                              window.open(
                                `https://www.google.com/maps/dir/?api=1&destination=${position.lat},${position.lng}`,
                                "_blank",
                                "noopener,noreferrer",
                              );
                            }
                          },
                        },
                        {
                          key: "share",
                          label: "Share",
                          ariaLabel: "Share location via WhatsApp",
                          icon: sharing
                            ? <Loader2 className="h-4 w-4 animate-spin" />
                            : (
                                <svg
                                  viewBox="0 0 24 24"
                                  className="h-4 w-4 text-success"
                                  fill="currentColor"
                                  aria-hidden="true"
                                >
                                  <path d={WHATSAPP_PATH} />
                                </svg>
                              ),
                          disabled: sharing,
                          onClick: () => handleShare(vehicle),
                        },
                      ];
                      body = (
                        <>
                          <div
                            className="grid grid-cols-4 divide-x divide-border border-y border-border"
                            data-testid="expanded-tracking-metrics"
                          >
                            <PinMetric
                              label="Average speed"
                              icon={Gauge}
                              value={summary.averageSpeed}
                            />
                            <PinMetric
                              label="Ignition"
                              icon={KeyRound}
                              value={state?.engine_on == null ? "Unavailable" : state.engine_on ? "On" : "Off"}
                            />
                            <PinMetric
                              label="Signal"
                              icon={Signal}
                              value={summary.signal}
                            />
                            <PinMetric
                              label="Battery"
                              icon={Battery}
                              value={summary.battery}
                            />
                          </div>
                          <div className="space-y-2 border-b border-border px-3 pb-3">
                            <p className="text-muted-foreground">Location</p>
                            <PinRow
                              label="Location"
                              icon={MapPin}
                              value={summary.location}
                            />
                            <PinRow
                              label="GPS fix"
                              icon={Signal}
                              value={gpsFix}
                              className={held === "weak_gps" ? "text-warning" : undefined}
                            />
                            <PinRow
                              label="Vehicle power"
                              icon={KeyRound}
                              value={vehiclePower}
                              className={state?.external_power === false && power == null ? "text-destructive" : undefined}
                            />
                            {/* Kept from our live map, not in the design: the last zone crossing, an alarm and the fuel level. */}
                            {lastZoneEvent && lastZoneEvent.vehicleId === vehicle.vehicleId && (
                              <PinRow
                                label="Zone"
                                icon={MapPin}
                                value={`${lastZoneEvent.type === "geofence_exit" ? "Left" : "Entered"} ${zoneNameOf(lastZoneEvent.details) ?? "a zone"} · ${formatRelative(lastZoneEvent.details.at as string | undefined ?? lastZoneEvent.triggeredAt)}`}
                              />
                            )}
                            {state?.alarm && (
                              <PinRow
                                label="Alarm"
                                icon={AlertTriangle}
                                value={state.alarm}
                                className="text-destructive"
                              />
                            )}
                            {fuel != null && (
                              <PinRow
                                label="Fuel"
                                icon={Fuel}
                                value={`${Math.round(fuel)}%`}
                              />
                            )}
                          </div>
                          <div className="space-y-2 px-3">
                            <p className="text-muted-foreground">Today</p>
                            <div
                              className="grid grid-cols-4 gap-1"
                              data-testid="expanded-tracking-activity"
                            >
                              {[
                                [
                                  "Distance",
                                  summary.distance,
                                ],
                                [
                                  "Driving",
                                  today ? formatMinutes(today.drivingMinutes) : "Unavailable",
                                ],
                                [
                                  "Idling",
                                  today ? formatMinutes(today.idleMinutes) : "Unavailable",
                                ],
                                [
                                  "Trips",
                                  today ? `${today.trips}` : "Unavailable",
                                ],
                              ].map(([
                                label,
                                value,
                              ]) => (
                                <div
                                  key={label}
                                  className="min-w-0 rounded-xl bg-muted/40 px-1.5 py-2"
                                  aria-label={`${label}: ${value}`}
                                >
                                  <p
                                    className="font-semibold"
                                    title={value}
                                  >
                                    {shownValue(value)}
                                  </p>
                                  <p className="mt-1 text-[10px] text-muted-foreground">{label}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="border-t border-border px-3 pt-3">
                            <PinRow
                              label="Tracker"
                              icon={Cpu}
                              value={deviceName ?? "Device details unavailable"}
                            />
                          </div>
                          <div
                            className="grid grid-cols-4 divide-x divide-border border-t border-border"
                            data-testid="vehicle-actions"
                          >
                            {actions.map(({
                              key, label, ariaLabel, icon, onClick, disabled,
                            }) => (
                              <button
                                key={key}
                                type="button"
                                data-pin-action={key}
                                aria-label={ariaLabel}
                                disabled={disabled}
                                className="flex min-w-0 flex-col items-center justify-center gap-1 px-1 py-3 font-medium text-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-40"
                                onClick={onClick}
                              >
                                {icon}
                                <span>{label}</span>
                              </button>
                            ))}
                          </div>
                        </>
                      );
                    }
                    else {
                      body = (
                        <>
                          <PinSummaryLine summary={summary} />
                          <div>
                            <PinRow
                              label="Location"
                              icon={MapPin}
                              value={summary.location}
                            />
                          </div>
                        </>
                      );
                    }

                    return (
                      <div
                        key={vehicle.vehicleId}
                        data-vehicle-row={vehicle.vehicleId}
                        data-testid="vehicle-search-card"
                        aria-current={isSelected || undefined}
                        className={`rounded-2xl overflow-hidden cursor-pointer transition-all ${isSelected ? "bg-card border border-border shadow-sm" : "bg-muted/30 hover:bg-muted/50 border border-transparent p-2.5"}`}
                        onClick={isSelected ? undefined : () => openVehicle(vehicle.vehicleId)}
                      >
                        <button
                          type="button"
                          aria-label={`Select ${name} ${registration}`}
                          aria-expanded={isSelected}
                          className={`flex w-full items-start justify-between gap-2 text-left ${isSelected ? "px-3 pt-3" : ""}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isSelected)
                              setSelectedVehicle(null);
                            else
                              openVehicle(vehicle.vehicleId);
                          }}
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-sm block truncate">{name}</span>
                            <span className="text-[10px] text-muted-foreground block truncate">{registration}</span>
                          </div>
                          <Badge
                            variant="outline"
                            className={`shrink-0 text-[10px] ${meta.badge}`}
                          >
                            {meta.label}
                          </Badge>
                        </button>
                        <div className="mt-3">
                          <div
                            className="space-y-3 text-xs"
                            data-testid="vehicle-search-details"
                          >
                            {body}
                          </div>
                        </div>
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
          {isFullscreen && (
            <Button
              variant="secondary"
              size="sm"
              className="self-end rounded-full shadow-lg"
              onClick={() => setFullscreen(false)}
            >
              <Minimize2 className="mr-2 h-4 w-4" />
              Collapse map
            </Button>
          )}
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

          <div className="mt-1 flex flex-col gap-2 max-sm:hidden">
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
          "absolute top-14 left-3 right-3 z-[1000] grid items-center gap-2 rounded-2xl border border-border bg-card/95 backdrop-blur-md px-3 py-2 shadow-lg sm:top-4 sm:right-auto sm:-translate-x-1/2 sm:flex",
          individual ? "grid-cols-3" : "grid-cols-2",
          panel ? "max-sm:hidden sm:left-[calc(50%+160px)]" : "sm:left-1/2",
        )}
        >
          {shownStatuses.map(key => (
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
            {shownStatuses.map(key => (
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
            {zonesVisible && (
              <>
                <div className="h-px bg-border my-1.5" />
                {Object.entries(LEGEND_ZONE_LABELS).map(([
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
          onClick={() => setFullscreen(!isFullscreen)}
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
