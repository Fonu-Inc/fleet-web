import { queryOptions, useMutation, useQuery } from '@tanstack/react-query'

import {
  getDeviceConnectivity,
  getDeviceFirmware,
  getDeviceOverview,
  getDeviceTelemetry,
  getDailyDriving,
  getTripStats,
  getVehicleLocationHistory,
  getVehicleLocations,
  getVehiclePlayback,
  getVehicleState,
  getVehicleTrace,
  getVehicleTrips,
  getVehicleTrails,
  publishTrackingAlert,
} from './requests'
import type { TripWindow, VehicleTraceQuery, VehicleTrailsQuery, VehicleTripsQuery } from './types'

export type * from './types'

// ─── Query keys ───────────────────────────────────────────────────────────────

export const TRACKING_QUERY_KEY = {
  deviceOverview: (deviceId: string) => ['tracking', 'device', deviceId, 'overview'],
  deviceConnectivity: (deviceId: string) => ['tracking', 'device', deviceId, 'connectivity'],
  deviceTelemetry: (deviceId: string, limit?: number, bucket?: number) => ['tracking', 'device', deviceId, 'telemetry', limit, bucket],
  deviceFirmware: (deviceId: string) => ['tracking', 'device', deviceId, 'firmware'],
  vehicleLocations: ['tracking', 'vehicles'],
  vehicleLocationHistory: (vehicleId: string, limit?: number) => ['tracking', 'vehicle', vehicleId, 'history', limit],
  tripStats: (trips: TripWindow[]) => ['tracking', 'trips', 'stats', trips],
  vehicleTrails: (query: VehicleTrailsQuery) => ['tracking', 'vehicles', 'trails', query],
  vehicleState: (vehicleIds: string[]) => ['tracking', 'vehicles', 'state', vehicleIds],
  dailyDriving: (vehicleIds: string[], days: number, timeZone: string) => ['tracking', 'insights', 'daily', vehicleIds, days, timeZone],
  vehicleTrips: (query: VehicleTripsQuery) => ['tracking', 'vehicles', 'trips', query.vehicleIds, query.from, query.to],
  vehicleTrace: (query: VehicleTraceQuery) => ['tracking', 'vehicle', query.vehicleId, 'trace', query.from, query.to],
  vehiclePlayback: (query: VehicleTraceQuery) => ['tracking', 'vehicle', query.vehicleId, 'playback', query.from, query.to],
} as const

// ─── queryOptions factories ───────────────────────────────────────────────────

export function getDeviceOverviewQueryOptions(deviceId: string) {
  return queryOptions({
    queryKey: TRACKING_QUERY_KEY.deviceOverview(deviceId),
    queryFn: () => getDeviceOverview({ deviceId }),
    enabled: Boolean(deviceId),
  })
}

export function getDeviceConnectivityQueryOptions(deviceId: string) {
  return queryOptions({
    queryKey: TRACKING_QUERY_KEY.deviceConnectivity(deviceId),
    queryFn: () => getDeviceConnectivity({ deviceId }),
    enabled: Boolean(deviceId),
  })
}

export function getDeviceTelemetryQueryOptions(deviceId: string, limit?: number, bucket?: number) {
  return queryOptions({
    queryKey: TRACKING_QUERY_KEY.deviceTelemetry(deviceId, limit, bucket),
    queryFn: () => getDeviceTelemetry({ deviceId, limit, bucket }),
    enabled: Boolean(deviceId),
  })
}

export function getDeviceFirmwareQueryOptions(deviceId: string) {
  return queryOptions({
    queryKey: TRACKING_QUERY_KEY.deviceFirmware(deviceId),
    queryFn: () => getDeviceFirmware({ deviceId }),
    enabled: Boolean(deviceId),
  })
}

export function getVehicleLocationsQueryOptions() {
  return queryOptions({
    queryKey: TRACKING_QUERY_KEY.vehicleLocations,
    queryFn: getVehicleLocations,
  })
}

export function getVehicleLocationHistoryQueryOptions(vehicleId: string, limit?: number) {
  return queryOptions({
    queryKey: TRACKING_QUERY_KEY.vehicleLocationHistory(vehicleId, limit),
    queryFn: () => getVehicleLocationHistory({ vehicleId, limit }),
    enabled: Boolean(vehicleId),
  })
}

export function getVehicleTrailsQueryOptions(query: VehicleTrailsQuery) {
  return queryOptions({
    queryKey: TRACKING_QUERY_KEY.vehicleTrails(query),
    queryFn: () => getVehicleTrails(query),
    enabled: query.vehicleIds.length > 0,
  })
}

// ─── useQuery hooks ────────────────────────────────────────────────────────────

export function useDeviceOverview(deviceId: string) {
  return useQuery(getDeviceOverviewQueryOptions(deviceId))
}

export function useDeviceConnectivity(deviceId: string) {
  return useQuery(getDeviceConnectivityQueryOptions(deviceId))
}

export function useDeviceTelemetry(deviceId: string, limit?: number, bucket?: number) {
  return useQuery(getDeviceTelemetryQueryOptions(deviceId, limit, bucket))
}

export function useDeviceFirmware(deviceId: string) {
  return useQuery(getDeviceFirmwareQueryOptions(deviceId))
}

export function useVehicleLocations() {
  return useQuery(getVehicleLocationsQueryOptions())
}

export function useVehicleLocationHistory(vehicleId: string, limit?: number) {
  return useQuery(getVehicleLocationHistoryQueryOptions(vehicleId, limit))
}

// ─── useMutation hooks ────────────────────────────────────────────────────────

export function usePublishTrackingAlert() {
  return useMutation({ mutationFn: publishTrackingAlert })
}

export function getTripStatsQueryOptions(trips: TripWindow[]) {
  return queryOptions({
    queryKey: TRACKING_QUERY_KEY.tripStats(trips),
    queryFn: () => getTripStats({ trips }),
    enabled: trips.length > 0,
    staleTime: 60_000,
  })
}

export function useTripStats(trips: TripWindow[]) {
  return useQuery(getTripStatsQueryOptions(trips))
}

export function getVehicleStateQueryOptions(vehicleIds: string[]) {
  return queryOptions({
    queryKey: TRACKING_QUERY_KEY.vehicleState(vehicleIds),
    queryFn: () => getVehicleState({ vehicleIds }),
    enabled: vehicleIds.length > 0,
  })
}

export function getDailyDrivingQueryOptions(vehicleIds: string[], days: number, timeZone: string) {
  return queryOptions({
    queryKey: TRACKING_QUERY_KEY.dailyDriving(vehicleIds, days, timeZone),
    queryFn: () => getDailyDriving({ vehicleIds, days, timeZone }),
    enabled: vehicleIds.length > 0,
  })
}

export function getVehicleTripsQueryOptions(query: VehicleTripsQuery) {
  return queryOptions({
    queryKey: TRACKING_QUERY_KEY.vehicleTrips(query),
    queryFn: () => getVehicleTrips(query),
    enabled: query.vehicleIds.length > 0,
    staleTime: 60_000,
  })
}

export function getVehicleTraceQueryOptions(query: VehicleTraceQuery) {
  return queryOptions({
    queryKey: TRACKING_QUERY_KEY.vehicleTrace(query),
    queryFn: () => getVehicleTrace(query),
  })
}

export function getVehiclePlaybackQueryOptions(query: VehicleTraceQuery) {
  return queryOptions({
    queryKey: TRACKING_QUERY_KEY.vehiclePlayback(query),
    queryFn: () => getVehiclePlayback(query),
  })
}
