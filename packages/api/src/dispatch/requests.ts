import { axiosInstance } from '../lib/axios-instance'

import type {
  AcknowledgeJobPayload,
  AddJobAttachmentPayload,
  AddJobNotePayload,
  AddPodAttachmentPayload,
  AssignJobPayload,
  CancelJobPayload,
  ConfirmDriverStatusRequestPayload,
  CreateDriverStatusRequestPayload,
  CreateJobPayload,
  DispatchJobAttachmentResponse,
  DispatchJobListResponse,
  DispatchJobResponse,
  DispatchJobSummaryResponse,
  DispatchJobTimelineResponse,
  DriverStatusRequestActionResponse,
  EventPublishedResponse,
  GetJobAttachmentPayload,
  JobsQuery,
  DeleteJobPayload,
  LegacyStatusPayload,
  OptimizeRoutePayload,
  RouteMatrixPayload,
  RouteMatrixResponse,
  RoutePlan,
  RoutePreviewPayload,
  RoutePreviewResponse,
  SendWhatsappInstructionPayload,
  UpdateJobDetailsPayload,
  UpdateJobSchedulingPayload,
  UpdateJobStatusPayload,
} from './types'

// ─── Jobs — queries ───────────────────────────────────────────────────────────

export async function getJobs(payload?: JobsQuery) {
  const { data } = await axiosInstance.get<DispatchJobListResponse>('/dispatch/jobs', { params: payload?.params })
  return data
}

/** Every job matching the filters, for exports: walks GET /dispatch/jobs at the server's max page size. */
export async function getAllJobs(payload?: JobsQuery) {
  const jobs: DispatchJobListResponse['data'] = []
  for (let page = 1, totalPages = 1; page <= totalPages; page++) {
    const { data } = await axiosInstance.get<DispatchJobListResponse>(
      '/dispatch/jobs',
      { params: { ...payload?.params, page, limit: 100 } },
    )
    jobs.push(...data.data)
    totalPages = data.meta?.totalPages ?? 1
  }
  return jobs
}

export async function getJobsSummary() {
  const { data } = await axiosInstance.get<DispatchJobSummaryResponse>('/dispatch/jobs/summary')
  return data
}

export async function getJob({ jobId }: { jobId: string }) {
  const { data } = await axiosInstance.get<DispatchJobResponse>(`/dispatch/jobs/${jobId}`)
  return data
}

export async function getJobTimeline({ jobId }: { jobId: string }) {
  const { data } = await axiosInstance.get<DispatchJobTimelineResponse>(`/dispatch/jobs/${jobId}/timeline`)
  return data
}

// ─── Jobs — mutations ─────────────────────────────────────────────────────────

export async function createJob({ data }: CreateJobPayload) {
  const { data: res } = await axiosInstance.post<DispatchJobResponse>('/dispatch/jobs', data)
  return res
}

export async function updateJobDetails({ jobId, data }: UpdateJobDetailsPayload) {
  const { data: res } = await axiosInstance.patch<DispatchJobResponse>(`/dispatch/jobs/${jobId}`, data)
  return res
}

export async function deleteJob({ jobId }: DeleteJobPayload) {
  await axiosInstance.delete(`/dispatch/jobs/${jobId}`)
}

export async function acknowledgeJob({ jobId, data }: AcknowledgeJobPayload) {
  const { data: res } = await axiosInstance.post<DispatchJobResponse>(`/dispatch/jobs/${jobId}/acknowledge`, data)
  return res
}

export async function assignJob({ jobId, data }: AssignJobPayload) {
  const { data: res } = await axiosInstance.post<DispatchJobResponse>(`/dispatch/jobs/${jobId}/assign`, data)
  return res
}

export async function cancelJob({ jobId, data }: CancelJobPayload) {
  const { data: res } = await axiosInstance.post<DispatchJobResponse>(`/dispatch/jobs/${jobId}/cancel`, data)
  return res
}

export async function updateJobStatus({ jobId, data }: UpdateJobStatusPayload) {
  const { data: res } = await axiosInstance.post<DispatchJobResponse>(`/dispatch/jobs/${jobId}/status`, data)
  return res
}

export async function updateJobScheduling({ jobId, data }: UpdateJobSchedulingPayload) {
  const { data: res } = await axiosInstance.patch<DispatchJobResponse>(`/dispatch/jobs/${jobId}/scheduling`, data)
  return res
}

export async function sendWhatsappInstruction({ jobId, data }: SendWhatsappInstructionPayload) {
  const { data: res } = await axiosInstance.post<DispatchJobResponse>(
    `/dispatch/jobs/${jobId}/send-whatsapp-instruction`,
    data,
  )
  return res
}

export async function resendDriverInstruction({ jobId }: { jobId: string }) {
  const { data: res } = await axiosInstance.post<DispatchJobResponse>(`/dispatch/jobs/${jobId}/resend-instruction`)
  return res
}

export type DriverTripStop = { address: string, contact_name?: string, contact_phone?: string, notes?: string }
export type DriverTrip = {
  reference: string
  status: string
  next?: string
  pickup: DriverTripStop
  stops?: DriverTripStop[]
  dropoff: DriverTripStop
  cargo?: string
}

/** A signed link the assigned driver opens to move the trip forward without an account. */
export async function getDriverTripLink({ jobId }: { jobId: string }) {
  const { data: res } = await axiosInstance.get<{ status: boolean, data: { token: string } }>(`/dispatch/jobs/${jobId}/driver-link`)
  return res.data.token
}

export async function getDriverTrip(token: string) {
  const { data: res } = await axiosInstance.get<{ status: boolean, data: DriverTrip }>(`/dispatch/driver-trips/${encodeURIComponent(token)}`)
  return res.data
}

export async function advanceDriverTrip({ token, status }: { token: string, status: string }) {
  const { data: res } = await axiosInstance.post<{ status: boolean, data: DriverTrip }>(`/dispatch/driver-trips/${encodeURIComponent(token)}/status`, { status })
  return res.data
}

export async function addJobNote({ jobId, data }: AddJobNotePayload) {
  const { data: res } = await axiosInstance.post<DispatchJobResponse>(`/dispatch/jobs/${jobId}/notes`, data)
  return res
}

export async function addJobAttachment({ jobId, data }: AddJobAttachmentPayload) {
  const { data: res } = await axiosInstance.post<DispatchJobResponse>(`/dispatch/jobs/${jobId}/attachments`, data)
  return res
}

export async function getJobAttachment({ jobId, attachmentId }: GetJobAttachmentPayload) {
  const { data } = await axiosInstance.get<DispatchJobAttachmentResponse>(
    `/dispatch/jobs/${jobId}/attachments/${attachmentId}`,
  )
  return data
}

export async function addPodAttachment({ jobId, data }: AddPodAttachmentPayload) {
  const { data: res } = await axiosInstance.post<DispatchJobResponse>(`/dispatch/jobs/${jobId}/pod-attachments`, data)
  return res
}

// ─── Driver status requests ───────────────────────────────────────────────────

export async function createDriverStatusRequest({
  jobId,
  data,
}: CreateDriverStatusRequestPayload) {
  const { data: res } = await axiosInstance.post<DriverStatusRequestActionResponse>(
    `/dispatch/jobs/${jobId}/driver-status-requests`,
    data,
  )
  return res
}

export async function confirmDriverStatusRequest({
  jobId,
  requestId,
}: ConfirmDriverStatusRequestPayload) {
  const { data } = await axiosInstance.post<DriverStatusRequestActionResponse>(
    `/dispatch/jobs/${jobId}/driver-status-requests/${requestId}/confirm`,
  )
  return data
}

// ─── Legacy & routes ──────────────────────────────────────────────────────────

export async function legacyUpdateJobStatus({ data }: LegacyStatusPayload) {
  const { data: res } = await axiosInstance.post<EventPublishedResponse>('/dispatch/jobs/status', data)
  return res
}

/** Truck route through the points in the order given, with optional alternatives. */
export async function previewRoute({ data }: RoutePreviewPayload) {
  const { data: res } = await axiosInstance.post<RoutePreviewResponse>('/dispatch/routes/preview', data)
  return res
}

/** Truck distance and time between every pair of points (at most 12). */
export async function getRouteMatrix({ data }: RouteMatrixPayload) {
  const { data: res } = await axiosInstance.post<RouteMatrixResponse>('/dispatch/routes/matrix', data)
  return res
}

export async function optimizeRoute({ data }: OptimizeRoutePayload) {
  const { data: res } = await axiosInstance.post<RoutePlan>('/dispatch/routes/optimize', data)
  return res
}
