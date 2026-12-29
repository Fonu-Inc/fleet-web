import type { AxiosError } from 'axios'

import type { ServerErrorResponse } from './types'

export function isServerErrorResponse(value: unknown): value is ServerErrorResponse {
  if (!value || typeof value !== 'object') return false

  const response = value as Partial<ServerErrorResponse>

  return (
    typeof response.error === 'string' &&
    typeof response.message === 'string' &&
    typeof response.statusCode === 'number'
  )
}

export function normalizeError(error: AxiosError<unknown>): ServerErrorResponse {
  if (isServerErrorResponse(error.response?.data)) {
    return error.response.data
  }

  // Some bodies drop `error`/`statusCode`: `{ message, field }`, `{ message, claimTypes }`, or a
  // ValidationPipe `message: string[]`. Keep what they say instead of a generic failure.
  const body = error.response?.data as {
    message?: unknown
    error?: unknown
    field?: unknown
    retryAfterSeconds?: unknown
    code?: unknown
    shortfallNgn?: unknown
    claimTypes?: unknown
    available?: unknown
    requested?: unknown
    orderId?: unknown
    deviceId?: unknown
    deviceIds?: unknown
    id?: unknown
    amountKobo?: unknown
    lines?: unknown
  } | undefined
  if (body && (typeof body.message === 'string' || Array.isArray(body.message))) {
    return {
      error: typeof body.error === 'string' ? body.error : 'REQUEST_ERROR',
      message: Array.isArray(body.message) ? body.message.join('. ') : body.message,
      statusCode: error.response?.status ?? 0,
      ...(typeof body.field === 'string' ? { field: body.field } : {}),
      ...(typeof body.retryAfterSeconds === 'number' ? { retryAfterSeconds: body.retryAfterSeconds } : {}),
      ...(typeof body.code === 'string' ? { code: body.code } : {}),
      ...(typeof body.shortfallNgn === 'number' ? { shortfallNgn: body.shortfallNgn } : {}),
      ...(Array.isArray(body.claimTypes) ? { claimTypes: body.claimTypes as string[] } : {}),
      ...(typeof body.available === 'number' ? { available: body.available } : {}),
      ...(typeof body.requested === 'number' ? { requested: body.requested } : {}),
      ...(typeof body.orderId === 'string' ? { orderId: body.orderId } : {}),
      ...(typeof body.deviceId === 'string' ? { deviceId: body.deviceId } : {}),
      ...(Array.isArray(body.deviceIds) ? { deviceIds: body.deviceIds as string[] } : {}),
      ...(typeof body.id === 'string' ? { id: body.id } : {}),
      ...(typeof body.amountKobo === 'number' ? { amountKobo: body.amountKobo } : {}),
      ...(Array.isArray(body.lines) ? { lines: body.lines as ServerErrorResponse['lines'] } : {}),
    }
  }

  return {
    error: error.code ?? 'REQUEST_ERROR',
    message: error.message || 'Request failed.',
    statusCode: error.response?.status ?? 0,
  }
}

export const ACCOUNT_TYPE_DISABLED = 'account_type_disabled'
export const ACCOUNT_TYPE_DISABLED_MESSAGE = 'This account type is not available right now.'
const SIGN_OUT_REASON_KEY = 'truckmoov_sign_out_reason'

export function isAccountTypeDisabled(error: unknown): boolean {
  return !!error && typeof error === 'object' && (error as { code?: unknown }).code === ACCOUNT_TYPE_DISABLED
}

/** Why the last session ended, read once by the sign-in page. */
export function setSignOutReason(reason: string) {
  if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SIGN_OUT_REASON_KEY, reason)
}

export function takeSignOutReason(): string | null {
  if (typeof sessionStorage === 'undefined') return null
  const reason = sessionStorage.getItem(SIGN_OUT_REASON_KEY)
  sessionStorage.removeItem(SIGN_OUT_REASON_KEY)
  return reason
}
