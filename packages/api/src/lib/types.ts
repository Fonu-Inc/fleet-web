export type ServerResponse<T> = {
  status: boolean
  message: string
  data: T
}

export type ServerErrorResponse = {
  error: string
  message: string
  statusCode: number
  /** Every problem, e.g. each validation failure; `message` is the one to show. */
  errors?: string[]
  field?: string
  retryAfterSeconds?: number
  code?: string
  shortfallNgn?: number
  /** Onboarding 409s: which identity detail is already on another application. */
  claimTypes?: string[]
  /** Device order 409s: stock left, how many were asked for, the order or waiting entry already open, the new price. */
  available?: number
  requested?: number
  orderId?: string
  deviceId?: string
  deviceIds?: string[]
  id?: string
  amountKobo?: number
  lines?: { modelId: string; available: number; requested: number }[]
}
