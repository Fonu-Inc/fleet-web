// These are the `data` payloads; every tracking route wraps them in ServerResponse
// (requests.ts returns `data.data`).

export type DeviceHealth = 'online' | 'degraded' | 'offline' | 'unknown'

// ─── Device overview ──────────────────────────────────────────────────────────

export type DeviceSim = {
  device_id?: string
  iccid?: string
  msisdn?: string
  carrier?: string
  plan?: string
  status?: string
  data_limit_mb?: number
  data_usage_mb?: number
  expiry_date?: string
}

export type DeviceOverview = {
  device_id?: string
  imei?: string
  vehicle_id?: string
  health?: DeviceHealth
  last_seen?: string
  firmware_version?: string
  battery_level?: number | null
  signal_strength?: number | null
  latitude?: number | null
  longitude?: number | null
  sim?: DeviceSim | null
}

export type DeviceOverviewResponse = DeviceOverview

// ─── Device connectivity ──────────────────────────────────────────────────────

export type DeviceConnectivity = {
  device_id?: string
  health?: DeviceHealth
  last_contact?: string
  last_telemetry?: string
  seconds_since_contact?: number | null
  sample_count_24h?: number
  status_timeout_seconds?: number
  reporting_interval_seconds?: number | null
  heartbeat?: {
    online_threshold_seconds?: number
    offline_threshold_seconds?: number
    expected_interval_seconds?: number | null
  }
  /** When the device entered its current health, from telemetry gaps. */
  last_health_check?: {
    at?: string
    result?: DeviceHealth
    /** The device has been in this state at least since `at`; no earlier gap was found in the lookback. */
    at_least?: boolean
  }
}

export type DeviceConnectivityResponse = DeviceConnectivity

// ─── Device telemetry ─────────────────────────────────────────────────────────

export type TelemetryPoint = {
  event_id?: string
  device_id?: string
  imei?: string
  vehicle_id?: string
  tenant_id?: string
  observed_at?: string
  fix_time?: string | null
  protocol?: string
  firmware_version?: string
  signal_strength?: number | null
  battery_level?: number | null
  fuel_level?: number | null
  latitude?: number
  longitude?: number
  speed_kph?: number | null
  heading?: number | null
  accuracy_m?: number | null
  engine_on?: boolean | null
}

export type TelemetryAggregates24h = {
  sample_count?: number
  data_quality_pct?: number | null
  avg_interval_seconds?: number | null
  window_start?: string
  window_end?: string
}

export type DeviceTelemetry = {
  device_id?: string
  aggregates_24h?: TelemetryAggregates24h
  latest?: TelemetryPoint | null
  history?: TelemetryPoint[]
}

export type DeviceTelemetryResponse = DeviceTelemetry

// ─── Device firmware ──────────────────────────────────────────────────────────

export type FirmwareHistoryEntry = {
  version?: string
  first_seen?: string
  last_seen?: string
}

export type DeviceFirmware = {
  device_id?: string
  current_version?: string
  protocol?: string
  reporting_interval_seconds?: number | null
  history?: FirmwareHistoryEntry[]
}

export type DeviceFirmwareResponse = DeviceFirmware

// ─── Vehicle locations ────────────────────────────────────────────────────────

export type VehicleLocation = {
  event_id?: string
  vehicle_id?: string
  device_id?: string
  tenant_id?: string
  observed_at?: string
  fix_time?: string
  latitude?: number
  longitude?: number
  speed_kph?: number | null
  heading?: number | null
  accuracy_m?: number | null
}

export type VehicleLocationsResponse = {
  vehicles?: VehicleLocation[]
}

export type VehicleLocationHistoryResponse = {
  vehicle_id?: string
  history?: VehicleLocation[]
}

/** POST /tracking/vehicles/history/batch: at most 500 vehicles; tracking keeps the latest 200 points per vehicle. */
export type VehicleTrailsQuery = { vehicleIds: string[], since: string }

export type VehicleTrailsResponse = { items: Array<{ vehicle_id: string, history: VehicleLocation[] }> }

// ─── Alerts ───────────────────────────────────────────────────────────────────

export type PublishTrackingAlertPayload = {
  data: {
    alert_type: string
    severity: string
    tenant_id?: string
    vehicle_id?: string
    job_id?: string
    details?: unknown | null
  }
}

export type PublishTrackingAlertResponse = {
  alert_id?: string
  event_id?: string
  subject?: string
  published?: boolean
}

// ─── Query payloads ───────────────────────────────────────────────────────────

export type DeviceTelemetryQuery = {
  deviceId: string
  limit?: number
  /** Seconds per history bucket (60 to 3600): history then averages each bucket over the whole 24h. */
  bucket?: number
}

export type VehicleLocationHistoryQuery = {
  vehicleId: string
  limit?: number
}

// POST /tracking/trips/stats — figures from a vehicle's recorded positions.
export type TripWindow = {
  /** Caller's key, e.g. the job id. */
  id: string
  vehicle_id: string
  from: string
  /** Defaults to now. */
  to?: string
}

export type TripStats = {
  id: string
  vehicle_id: string
  point_count: number
  started_at?: string
  ended_at?: string
  distance_km?: number
  duration_minutes?: number
  avg_speed_kph?: number
}

export type TripStatsResponse = { trips: TripStats[] }

// ─── Live map: vehicle state, daily driving and trace ─────────────────────────

/** GET /tracking/vehicles/state: each vehicle's newest report in the last 30 days, fix or not. */
export type VehicleState = {
  vehicle_id: string
  observed_at: string
  fix_time?: string
  gps_valid: boolean
  /** Readings only some packet types carry come back as the last known value in the past 24 hours, with its time. */
  satellites?: number
  satellites_at?: string
  engine_on?: boolean
  engine_on_at?: string
  /** GSM signal, 0–100, normalised from the device's own scale (GT06: 0–4 bars). */
  signal_strength?: number
  signal_at?: string
  /** The tracker's own backup battery, 0–100 (GT06 reports a 0–6 level). */
  battery_level?: number
  battery_at?: string
  /** The tracker's backup battery in volts. */
  battery_voltage?: number
  battery_voltage_at?: string
  /** The vehicle's supply voltage. */
  power_voltage?: number
  power_voltage_at?: string
  /** Whether the vehicle's supply feeds the tracker, from devices that report it without a voltage. */
  external_power?: boolean
  external_power_at?: string
  fuel_level?: number
  /** A vehicle odometer the device itself reports; most trackers send none. */
  odometer_km?: number
  /** Distance the tracker has measured since it was installed. */
  distance_tracked_km?: number
  alarm?: string
  protocol?: string
}

export type VehicleStateResponse = { items: VehicleState[] }

/** GET /tracking/insights/daily: one row per vehicle per calendar day in the requested time zone (default UTC). */
export type DailyDriving = {
  vehicle_id: string
  date: string
  distance_km: number
  driving_minutes: number
  idle_minutes: number
  trips: number
  night_trips: number
}

export type VehicleTraceQuery = { vehicleId: string, from: string, to: string }

export type VehicleTracePoint = { lat: number, lng: number, at: string, speed_kph?: number }

export type VehicleTraceStop = {
  lat: number
  lng: number
  from: string
  to: string
  minutes: number
  /** True when the engine ran the whole stop (idling), false when it was off, absent when unknown. */
  engine_on?: boolean
}

/** GET /tracking/vehicles/:id/trace: the simplified path, stops of 5 minutes or more, and totals. */
export type VehicleTrace = {
  vehicle_id: string
  from: string
  to: string
  path: VehicleTracePoint[]
  stops: VehicleTraceStop[]
  summary: {
    distance_km: number
    max_speed_kph?: number
    avg_speed_kph?: number
    moving_minutes: number
    idle_minutes: number
    stopped_minutes: number
    stops: number
    fixes: number
    first_fix_at?: string
    last_fix_at?: string
  }
  /** The range held more fixes than are read at once; the trace covers the earliest ones. */
  truncated: boolean
}

export type PlaybackPoint = {
  at: string
  lat: number
  lng: number
  speed_kph?: number
  heading?: number
  engine_on?: boolean
  ext_power_v?: number
  external_power?: boolean
  battery_pct?: number
  gps_valid?: boolean
}

export type PlaybackEventType = 'ignition_on' | 'ignition_off' | 'power_cut' | 'power_restored' | 'alarm' | 'signal_lost' | 'signal_restored'

export type PlaybackEvent = { at: string, type: PlaybackEventType, lat?: number, lng?: number, detail?: string }

/** GET /tracking/vehicles/:id/playback: every stored fix in the range, paged by cursor; events come on the first page. */
export type VehiclePlaybackPage = {
  vehicle_id: string
  from: string
  to: string
  points: PlaybackPoint[]
  events?: PlaybackEvent[]
  next_cursor?: string
}

export type VehiclePlayback = { vehicle_id: string, from: string, to: string, points: PlaybackPoint[], events: PlaybackEvent[] }

export type VehicleTripsQuery = { vehicleIds: string[], from: string, to: string }

/** place is the nearest named street and state, absent until it has been looked up. */
export type TripPlace = { lat: number, lng: number, place?: string | null }

export type VehicleTrip = {
  vehicle_id: string
  status: 'active' | 'completed'
  started_at: string
  ended_at: string
  start: TripPlace
  end: TripPlace
  distance_km: number
  duration_minutes: number
  max_speed_kph?: number
  avg_speed_kph?: number
}

/** GET /tracking/vehicles/trips: journeys found in each vehicle's recorded fixes, newest first. */
export type VehicleTrips = { from: string, to: string, trips: VehicleTrip[], truncated: string[] }
