import { useMutation, useQuery } from '@tanstack/react-query'

import { axiosInstance } from '../lib/axios-instance'
import { queryClient } from '../lib/query-client'
import type { ServerResponse } from '../lib/types'

export type DrivingReportPeriod = 'day' | 'week' | 'month'

/** One driving insights report sent to the signed-in user, as it shows in the bell. */
export type DrivingReportNotification = {
  id: string
  period: DrivingReportPeriod
  /** First and last local day covered, YYYY-MM-DD. */
  from: string
  to: string
  title: string
  body: string
  /** In-app path to the insights page for that period. */
  link: string
  createdAt: string
  readAt: string | null
}

export type DrivingReportInbox = { unread: number, items: DrivingReportNotification[] }

export const DRIVING_REPORT_QUERY_KEY = {
  notifications: (limit: number) => ['fleet', 'driving-report', 'notifications', limit] as const,
}

export async function getDrivingReportNotifications(limit = 10) {
  const { data } = await axiosInstance.get<ServerResponse<DrivingReportInbox>>('/fleet/driving-report/notifications', { params: { limit } })
  return data
}

export async function markDrivingReportRead(id: string) {
  const { data } = await axiosInstance.post<ServerResponse<{ id: string }>>(`/fleet/driving-report/notifications/${encodeURIComponent(id)}/read`)
  return data
}

export function useDrivingReportNotifications(limit = 10, enabled = true) {
  return useQuery({
    queryKey: DRIVING_REPORT_QUERY_KEY.notifications(limit),
    queryFn: () => getDrivingReportNotifications(limit),
    staleTime: 15 * 60 * 1000,
    refetchInterval: 30 * 60 * 1000,
    retry: false,
    enabled,
  })
}

export function useMarkDrivingReportRead() {
  return useMutation({
    mutationFn: markDrivingReportRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['fleet', 'driving-report', 'notifications'] }),
  })
}
