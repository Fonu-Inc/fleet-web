import type { ServerResponse } from '../lib/types'
import { axiosInstance } from '../lib/axios-instance'

import type {
  DeviceConnectivityResponse,
  DeviceFirmwareResponse,
  DeviceOverviewResponse,
  DeviceTelemetryQuery,
  DeviceTelemetryResponse,
  PublishTrackingAlertPayload,
  PublishTrackingAlertResponse,
  DailyDriving,
  TripStatsResponse,
  TripWindow,
  VehicleLocationHistoryQuery,
  VehicleLocationHistoryResponse,
  VehicleLocationsResponse,
  VehicleStateResponse,
  VehiclePlayback,
  VehiclePlaybackPage,
  VehicleTrace,
  VehicleTrips,
  VehicleTripsQuery,
  VehicleTraceQuery,
  VehicleTrailsQuery,
  VehicleTrailsResponse,
} from './types'

// ─── Device detail — queries ──────────────────────────────────────────────────

export async function getDeviceOverview({ deviceId }: { deviceId: string }) {
  const { data } = await axiosInstance.get<ServerResponse<DeviceOverviewResponse>>(`/tracking/devices/${deviceId}/overview`)
  return data.data
}

export async function getDeviceConnectivity({ deviceId }: { deviceId: string }) {
  const { data } = await axiosInstance.get<ServerResponse<DeviceConnectivityResponse>>(`/tracking/devices/${deviceId}/connectivity`)
  return data.data
}

export async function getDeviceTelemetry({ deviceId, limit, bucket }: DeviceTelemetryQuery) {
  const { data } = await axiosInstance.get<ServerResponse<DeviceTelemetryResponse>>(`/tracking/devices/${deviceId}/telemetry`, {
    params: { limit, bucket },
  })
  return data.data
}

export async function getDeviceFirmware({ deviceId }: { deviceId: string }) {
  const { data } = await axiosInstance.get<ServerResponse<DeviceFirmwareResponse>>(`/tracking/devices/${deviceId}/firmware`)
  return data.data
}

// ─── Vehicle locations — queries ──────────────────────────────────────────────

export async function getVehicleLocations() {
  const { data } = await axiosInstance.get<ServerResponse<VehicleLocationsResponse>>('/tracking/vehicles')
  return data.data
}

export async function getVehicleLocationHistory({ vehicleId, limit }: VehicleLocationHistoryQuery) {
  const { data } = await axiosInstance.get<ServerResponse<VehicleLocationHistoryResponse>>(
    `/tracking/vehicles/${vehicleId}/history`,
    { params: { limit } },
  )
  return data.data
}

export async function getVehicleTrails({ vehicleIds, since }: VehicleTrailsQuery) {
  const { data } = await axiosInstance.post<ServerResponse<VehicleTrailsResponse>>(
    '/tracking/vehicles/history/batch',
    { vehicle_ids: vehicleIds, since },
  )
  return data.data
}

/** Ids travel in the query string; 100 UUIDs keep it well under proxy URL limits. */
const IDS_PER_REQUEST = 100

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size))
  return out
}

export async function getVehicleState({ vehicleIds }: { vehicleIds: string[] }): Promise<VehicleStateResponse> {
  const parts = await Promise.all(chunks(vehicleIds, IDS_PER_REQUEST).map(async (ids) => {
    const { data } = await axiosInstance.get<ServerResponse<VehicleStateResponse>>('/tracking/vehicles/state', {
      params: { vehicle_ids: ids.join(',') },
    })
    return data.data.items
  }))
  return { items: parts.flat() }
}

/** `timeZone` is the IANA name the days are cut in. */
export async function getDailyDriving({ vehicleIds, days, timeZone }: { vehicleIds: string[], days: number, timeZone: string }) {
  const parts = await Promise.all(chunks(vehicleIds, IDS_PER_REQUEST).map(async (ids) => {
    const { data } = await axiosInstance.get<ServerResponse<DailyDriving[]>>('/tracking/insights/daily', {
      params: { vehicle_ids: ids.join(','), days, tz: timeZone },
    })
    return data.data
  }))
  return parts.flat()
}

export async function getVehicleTrace({ vehicleId, from, to }: VehicleTraceQuery) {
  const { data } = await axiosInstance.get<ServerResponse<VehicleTrace>>(`/tracking/vehicles/${vehicleId}/trace`, {
    params: { from, to },
  })
  return data.data
}

const PLAYBACK_MAX_PAGES = 50

export async function getVehiclePlayback({ vehicleId, from, to }: VehicleTraceQuery): Promise<VehiclePlayback> {
  const points: VehiclePlayback['points'] = []
  const events: VehiclePlayback['events'] = []
  let cursor: string | undefined
  for (let page = 0; page < PLAYBACK_MAX_PAGES; page++) {
    const { data } = await axiosInstance.get<ServerResponse<VehiclePlaybackPage>>(`/tracking/vehicles/${vehicleId}/playback`, {
      params: { from, to, cursor },
    })
    points.push(...data.data.points)
    if (data.data.events)
      events.push(...data.data.events)
    cursor = data.data.next_cursor
    if (!cursor)
      break
  }
  return { vehicle_id: vehicleId, from, to, points, events }
}

export async function getVehicleTrips({ vehicleIds, from, to }: VehicleTripsQuery) {
  const { data } = await axiosInstance.get<ServerResponse<VehicleTrips>>('/tracking/vehicles/trips', {
    params: { vehicle_ids: vehicleIds.join(','), from, to },
  })
  return data.data
}

export async function getTripStats({ trips }: { trips: TripWindow[] }) {
  const { data } = await axiosInstance.post<ServerResponse<TripStatsResponse>>('/tracking/trips/stats', { trips })
  return data.data
}

// ─── Alerts — mutations ───────────────────────────────────────────────────────

export async function publishTrackingAlert({ data: body }: PublishTrackingAlertPayload) {
  const { data } = await axiosInstance.post<ServerResponse<PublishTrackingAlertResponse>>('/tracking/alerts', body)
  return data.data
}
