import { useMutation, useQuery } from '@tanstack/react-query'

import { axiosInstance } from '../lib/axios-instance'
import { queryClient } from '../lib/query-client'
import type { ServerResponse } from '../lib/types'

/** The tenant's fuel-drop alert rule (Settings → Fleet). */
export type FuelMonitoringSettings = {
  fuelAnomalyAlertsEnabled: boolean
  /** Percentage points lost within 30 minutes that raise a fuel_drop alert, 1 to 100. */
  fuelDropThresholdPercent: number
}

const FUEL_MONITORING_KEY = ['fleet', 'settings', 'fuel-monitoring'] as const

export async function getFuelMonitoringSettings() {
  const { data } = await axiosInstance.get<ServerResponse<FuelMonitoringSettings>>('/fleet/settings/fuel-monitoring')
  return data
}

export async function updateFuelMonitoringSettings(settings: FuelMonitoringSettings) {
  const { data } = await axiosInstance.put<ServerResponse<FuelMonitoringSettings>>('/fleet/settings/fuel-monitoring', settings)
  return data
}

export function useFuelMonitoringSettings() {
  return useQuery({ queryKey: FUEL_MONITORING_KEY, queryFn: getFuelMonitoringSettings })
}

export function useUpdateFuelMonitoringSettings() {
  return useMutation({
    mutationFn: updateFuelMonitoringSettings,
    onSuccess: (res) => {
      queryClient.setQueryData(FUEL_MONITORING_KEY, res)
    },
  })
}
