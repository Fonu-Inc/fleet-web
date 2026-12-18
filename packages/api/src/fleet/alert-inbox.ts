import { useMutation, useQuery } from '@tanstack/react-query'

import { axiosInstance } from '../lib/axios-instance'
import { queryClient } from '../lib/query-client'
import type { ServerResponse } from '../lib/types'
import type { TrackingAlert } from './types'

/** An alert in the notification bell; read is the caller's own, not the team's. */
export type InboxAlert = TrackingAlert & { status: string, read: boolean }

/** total and unread count every alert in the bell, not just this page. */
export type AlertInbox = { total: number, unread: number, items: InboxAlert[] }

export type AlertDetail = {
  id: string
  type: string
  severity: string
  /** open, acknowledged, resolved or escalated. */
  status: string
  vehicleId: string | null
  driverId: string | null
  jobId: string | null
  details: Record<string, unknown>
  triggeredAt: string
  /** When it happened on the vehicle; triggeredAt is when it was recorded. */
  occurredAt: string
  acknowledgedAt: string | null
  resolvedAt: string | null
  escalatedAt?: string | null
  read: boolean
  latitude: number | null
  longitude: number | null
  /** Nearest city hub to the position; absent on older backends. */
  placeName?: string | null
  /** Minutes an open alert waits before it escalates. */
  escalateAfterMinutes?: number
  /** Why it fired, from the rule or zone settings. Null when nothing explains it. */
  reason: string | null
  vehicle: { id: string, label: string, plateNumber: string, make: string | null, model: string | null } | null
  driver: { id: string, name: string } | null
  zone: {
    id: string
    name: string
    category: string
    entryAlerts: boolean
    exitAlerts: boolean
    dwellMinutes: number | null
    speedLimitKph: number | null
  } | null
  violation: {
    id: string
    ruleId: string
    ruleName: string
    ruleType: string
    ruleTypeLabel: string
    ruleDescription: string | null
    threshold: string
    recordedValue: string
    occurredAt: string
    status: string
  } | null
}

/** Leave alertIds out to act on every alert in the caller's bell. */
export type AlertInboxAction = { alertIds?: string[] }

export const ALERT_INBOX_KEY = {
  root: ['fleet', 'alert-inbox'] as const,
  list: (limit: number) => ['fleet', 'alert-inbox', 'list', limit] as const,
  detail: (id: string) => ['fleet', 'alert-inbox', 'detail', id] as const,
}

export async function getAlertInbox(limit: number) {
  const { data } = await axiosInstance.get<ServerResponse<AlertInbox>>('/fleet/alerts/inbox', { params: { limit } })
  return data
}

export async function getAlertDetail(id: string) {
  const { data } = await axiosInstance.get<ServerResponse<AlertDetail>>(`/fleet/alerts/${encodeURIComponent(id)}`)
  return data
}

export async function markAlertsRead(body: AlertInboxAction) {
  const { data } = await axiosInstance.post<ServerResponse<{ marked: number }>>('/fleet/alerts/inbox/read', body)
  return data
}

export async function clearAlerts(body: AlertInboxAction) {
  const { data } = await axiosInstance.post<ServerResponse<{ cleared: number }>>('/fleet/alerts/inbox/clear', body)
  return data
}

export function useAlertInbox(limit = 20, enabled = true) {
  return useQuery({ queryKey: ALERT_INBOX_KEY.list(limit), queryFn: () => getAlertInbox(limit), enabled })
}

export function useAlertDetail(id: string | null) {
  return useQuery({ queryKey: ALERT_INBOX_KEY.detail(id ?? ''), queryFn: () => getAlertDetail(id!), enabled: !!id })
}

const refreshInbox = () => queryClient.invalidateQueries({ queryKey: ALERT_INBOX_KEY.root })

export function useMarkAlertsRead() {
  return useMutation({ mutationFn: markAlertsRead, onSuccess: refreshInbox })
}

export function useClearAlerts() {
  return useMutation({ mutationFn: clearAlerts, onSuccess: refreshInbox })
}
