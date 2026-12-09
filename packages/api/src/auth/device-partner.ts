import { keepPreviousData, queryOptions, useMutation } from "@tanstack/react-query";
import { axiosInstance } from "../lib/axios-instance";
import { queryClient } from "../lib/query-client";
import type { ServerResponse } from "../lib/types";
import type { StockWaitlistRow } from "./device-stock";
import type { SystemInstallationJob, SystemInstallationJobDetail, SystemInstaller, SystemInstallerKycStatus, SystemInstallerStatus } from "./types";

/*
 * Device partners (services-ts e394cb24). A partner signs in through the installer portal
 * (`useInstallerLogin`) with role DEVICE_PARTNER. Until its KYC is verified only get-started,
 * profile and KYC answer; every other partner route answers 404 on purpose.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export type DevicePartnerStatus = "invited" | "active" | "suspended";
export type KycStatus = SystemInstallerKycStatus;
export type PartnerModelStatus = "waiting" | "approved" | "rejected";
export type PartnerUnitState = "pending" | "available" | "held" | "deployed" | "unavailable" | "rejected";
export type RestockStatus = "pending" | "approved" | "rejected";
export const PARTNER_MODEL_FEATURES = ["obd", "fuel_monitoring", "sos", "immobiliser", "can_bus", "temperature_sensor", "bluetooth"] as const;
export type PartnerModelFeature = (typeof PARTNER_MODEL_FEATURES)[number];
export const PARTNER_KYC_DOCUMENTS = ["certificate_of_incorporation", "proof_of_address", "contact_id", "tin_certificate"] as const;
export type PartnerKycDocumentType = (typeof PARTNER_KYC_DOCUMENTS)[number];

export type DevicePartner = {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phoneNumber: string;
  status: DevicePartnerStatus;
  kycStatus: KycStatus;
  createdAt: string;
};

export type KycDocumentInfo = { fileName: string; mimeType: string; size: number; uploadedAt: string };

export type KycView = {
  status: KycStatus;
  requiredItems: number;
  completedItems: number;
  /** Required field names and document types still empty. */
  missing: string[];
  fields: Record<string, unknown>;
  documents: Record<string, KycDocumentInfo | null>;
  submittedAt: string | null;
  verifiedAt: string | null;
  decisionReason: string | null;
};

export type KycCheck = { check: string; label: string; verdict: string };
export type KycDecidedBy = { kind: "system" } | { kind: "admin"; id: string; email: string } | null;

/** The admin's KYC view (partner detail, installer KYC, both decision answers). */
export type AdminKycView = KycView & {
  /** Rejected by the automated registry checks. */
  failed: boolean;
  checks: KycCheck[];
  decidedBy: KycDecidedBy;
  decidedAt: string | null;
};

export type KycSubjectType = "partner" | "installer";

/** One row of GET /auth/system/device-partners/kyc: submitted KYC only. */
export type AdminKycSubmission = {
  subjectType: KycSubjectType;
  subjectId: string;
  /** The company for a partner, the full name for an installer. */
  name: string;
  email: string | null;
  phone: string | null;
  /** The partner itself, or the installer's partner. */
  partner: { id: string; companyName: string } | null;
  status: KycStatus;
  failed: boolean;
  submittedAt: string | null;
  decidedAt: string | null;
  decidedBy: KycDecidedBy;
  decisionReason: string | null;
  checks: KycCheck[];
};

export type AdminKycQuery = {
  subjectType?: KycSubjectType;
  /** Any of these; none means every submitted KYC. */
  statuses?: (KycStatus | "failed")[];
  /** ISO, on the submission time. */
  dateFrom?: string;
  dateTo?: string;
  /** Name, company or email. */
  search?: string;
  page?: number;
  /** Up to 100. */
  limit?: number;
};

export type PartnerProfile = DevicePartner & {
  supportEmail: string | null;
  supportPhone: string | null;
  address: string | null;
  logoUrl: string | null;
  branding: { primaryColor?: string; secondaryColor?: string; accentColor?: string } | null;
};

export type PartnerGetStarted = {
  partner: DevicePartner;
  kyc: KycView;
  steps: { kyc: boolean; models: boolean; installers: boolean };
  ready: boolean;
};

export type PartnerModelCommand = { name: string; command: string; description?: string };

export type PartnerModel = {
  id: string;
  brand: string;
  manufacturer: string;
  model: string;
  deviceType: string;
  features: PartnerModelFeature[];
  /** Number of photos; `photoUrls` on the detail route. */
  photos: number;
  wiringNotes: string | null;
  commands: PartnerModelCommand[];
  setupSequence: string[];
  status: PartnerModelStatus;
  rejectionReason: string | null;
  version: number;
  /** The password itself never leaves the server. */
  smsPasswordSet: boolean;
  /** Changes to an approved model, waiting for admin approval as the next version. */
  pendingRevision: {
    version: number; wiringNotes: string | null; commands: PartnerModelCommand[]; setupSequence: string[];
    smsPasswordSet: boolean; submittedAt: string;
  } | null;
  revisionRejectionReason: string | null;
  /** Units available now; null on create/update answers. */
  available: number | null;
  sampleImei: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

export type PartnerModelDetail = PartnerModel & { photoUrls: string[] };

export type PartnerModelInput = Partial<Pick<PartnerModel, "brand" | "manufacturer" | "model" | "deviceType" | "features" | "wiringNotes" | "commands" | "setupSequence">> & {
  /** Leave out to keep the current one; "" removes it. */
  smsPassword?: string;
};

export type PartnerStockCounts = { pending: number; available: number; held: number; deployed: number };

export type PartnerStock = {
  items: (PartnerStockCounts & { model: { id: string; manufacturer: string; model: string; status: PartnerModelStatus } })[];
  totals: PartnerStockCounts;
};

export type PartnerUnit = {
  id: string;
  imei: string;
  state: PartnerUnitState;
  model: { id: string; manufacturer: string; model: string };
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

export type Paged<T> = { items: T[]; total: number; page: number; limit: number };

export type PartnerWaitlist = {
  requests: StockWaitlistRow[];
  counts: { customersWaiting: number; unitsStillNeeded: number; offersAwaitingPayment: number; paidReadyToAssign: number };
};

export type PartnerDashboard = {
  installers: { total: number; active: number; invited: number; suspended: number };
  models: { approved: number; waiting: number; rejected: number };
  stock: PartnerStockCounts;
  activeJobs: number;
  waitlist: PartnerWaitlist["counts"];
  alerts: { type: "model_rejected" | "out_of_stock" | "waitlist"; modelId: string | null; message: string }[];
};

export type PartnerInstaller = SystemInstaller;

export type PartnerInstallersPage = Paged<PartnerInstaller> & {
  summary: { total: number; active: number; invited: number; suspended: number };
};

export type PartnerUnitsQuery = { state?: PartnerUnitState; modelId?: string; search?: string; page?: number; limit?: number };
export type PartnerInstallersQuery = { search?: string; status?: SystemInstallerStatus; page?: number; limit?: number };
export type PartnerInstallationsQuery = { status?: string; search?: string; page?: number; limit?: number };

export type AdminDevicePartnersPage = Paged<DevicePartner> & {
  summary: { total: number; active: number; invited: number; suspended: number };
};
export type AdminKycPage = Paged<AdminKycSubmission> & {
  summary: { total: number; verifying: number; manual_review: number; verified: number; rejected: number; failed: number };
};
export type AdminPartnerModel = PartnerModel & { partner: { id: string; companyName: string } };
export type AdminRestock = {
  id: string;
  partner: { id: string; companyName: string };
  partnerModelId: string;
  manufacturer: string;
  model: string;
  modelStatus: PartnerModelStatus;
  imei: string;
  status: RestockStatus;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

// ── Requests ─────────────────────────────────────────────────────────────────

const P = "/auth/installer/partner";
const A = "/auth/system/device-partners";
const id = encodeURIComponent;

async function get<T>(url: string, params?: object) {
  return (await axiosInstance.get<ServerResponse<T>>(url, { params })).data.data;
}
async function post<T>(url: string, body?: unknown) {
  return (await axiosInstance.post<ServerResponse<T>>(url, body)).data.data;
}
async function patch<T>(url: string, body: unknown) {
  return (await axiosInstance.patch<ServerResponse<T>>(url, body)).data.data;
}
async function upload<T>(url: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return (await axiosInstance.post<ServerResponse<T>>(url, form, { headers: { "Content-Type": "multipart/form-data" } })).data.data;
}

export const partnerRequests = {
  getStarted: () => get<PartnerGetStarted>(`${P}/get-started`),
  profile: () => get<PartnerProfile>(`${P}/profile`),
  updateProfile: (body: Partial<Pick<PartnerProfile, "supportEmail" | "supportPhone" | "address" | "branding">>) => patch<PartnerProfile>(`${P}/profile`, body),
  uploadLogo: (file: File) => upload<PartnerProfile>(`${P}/profile/logo`, file),
  kyc: () => get<KycView>(`${P}/kyc`),
  saveKyc: (fields: Record<string, unknown>) => patch<KycView>(`${P}/kyc`, fields),
  uploadKycDocument: ({ type, file }: { type: PartnerKycDocumentType; file: File }) => upload<KycView>(`${P}/kyc/documents/${id(type)}`, file),
  kycDocumentLink: (type: PartnerKycDocumentType) => get<{ url: string }>(`${P}/kyc/documents/${id(type)}`),
  submitKyc: () => post<KycView>(`${P}/kyc/submit`),
  dashboard: () => get<PartnerDashboard>(`${P}/dashboard`),
  installers: (q?: PartnerInstallersQuery) => get<PartnerInstallersPage>(`${P}/installers`, q),
  installer: (installerId: string) => get<SystemInstaller & { kyc: KycView }>(`${P}/installers/${id(installerId)}`),
  inviteInstaller: (body: { firstName: string; lastName: string; email: string; phoneNumber: string }) => post<SystemInstaller>(`${P}/installers`, body),
  suspendInstaller: (installerId: string) => post<SystemInstaller>(`${P}/installers/${id(installerId)}/suspend`),
  reactivateInstaller: (installerId: string) => post<SystemInstaller>(`${P}/installers/${id(installerId)}/reactivate`),
  resendInstallerInvite: (installerId: string) => post<SystemInstaller>(`${P}/installers/${id(installerId)}/resend-invite`),
  models: (status?: PartnerModelStatus) => get<{ items: PartnerModel[] }>(`${P}/models`, { status }),
  model: (modelId: string) => get<PartnerModelDetail>(`${P}/models/${id(modelId)}`),
  createModel: (body: PartnerModelInput) => post<PartnerModel>(`${P}/models`, body),
  updateModel: ({ id: modelId, data }: { id: string; data: PartnerModelInput }) => patch<PartnerModel>(`${P}/models/${id(modelId)}`, data),
  addModelPhoto: ({ id: modelId, file }: { id: string; file: File }) => upload<PartnerModel>(`${P}/models/${id(modelId)}/photos`, file),
  removeModelPhoto: ({ id: modelId, index }: { id: string; index: number }) =>
    axiosInstance.delete<ServerResponse<PartnerModel>>(`${P}/models/${id(modelId)}/photos/${index}`).then(r => r.data.data),
  stock: () => get<PartnerStock>(`${P}/stock`),
  units: (q?: PartnerUnitsQuery) => get<Paged<PartnerUnit>>(`${P}/stock/units`, q),
  addStock: (rows: { modelId: string; imei: string }[]) => post<{ added: number }>(`${P}/stock`, { rows }),
  addStockCsv: (file: File) => upload<{ added: number }>(`${P}/stock/csv`, file),
  waitlist: () => get<PartnerWaitlist>(`${P}/waitlist`),
  devices: (q?: Omit<PartnerUnitsQuery, "state">) => get<Paged<PartnerUnit>>(`${P}/devices`, q),
  installations: (q?: PartnerInstallationsQuery) => get<Paged<SystemInstallationJob>>(`${P}/installations`, q),
  installation: (orderId: string) => get<SystemInstallationJobDetail>(`${P}/installations/${id(orderId)}`),
};

export const adminPartnerRequests = {
  list: (q?: { search?: string; status?: DevicePartnerStatus; page?: number; limit?: number }) => get<AdminDevicePartnersPage>(A, q),
  get: (partnerId: string) => get<DevicePartner & { kyc: AdminKycView; logoUrl: string | null }>(`${A}/${id(partnerId)}`),
  kyc: ({ statuses, ...q }: AdminKycQuery = {}) => get<AdminKycPage>(`${A}/kyc`, { ...q, status: statuses?.join(",") || undefined }),
  invite: (body: { fullName: string; companyName: string; email: string; phoneNumber: string }) => post<DevicePartner>(A, body),
  suspend: (partnerId: string) => post<DevicePartner>(`${A}/${id(partnerId)}/suspend`),
  reactivate: (partnerId: string) => post<DevicePartner>(`${A}/${id(partnerId)}/reactivate`),
  resendInvite: (partnerId: string) => post<DevicePartner>(`${A}/${id(partnerId)}/resend-invite`),
  kycDocumentLink: ({ partnerId, type }: { partnerId: string; type: string }) => get<{ url: string }>(`${A}/${id(partnerId)}/kyc/documents/${id(type)}`),
  decideKyc: ({ partnerId, approve, reason }: { partnerId: string; approve: boolean; reason?: string }) =>
    post<AdminKycView>(`${A}/${id(partnerId)}/kyc/decision`, { approve, reason }),
  models: (status?: PartnerModelStatus) => get<{ items: AdminPartnerModel[] }>(`${A}/models`, { status }),
  model: (modelId: string) => get<AdminPartnerModel & { photoUrls: string[] }>(`${A}/models/${id(modelId)}`),
  approveModel: (modelId: string) => post<PartnerModel>(`${A}/models/${id(modelId)}/approve`),
  rejectModel: ({ id: modelId, reason }: { id: string; reason: string }) => post<PartnerModel>(`${A}/models/${id(modelId)}/reject`, { reason }),
  restocks: (status?: RestockStatus) => get<{ items: AdminRestock[] }>(`${A}/restocks`, { status }),
  approveRestocks: (ids: string[]) => post<{ approved: number; rejected: number }>(`${A}/restocks/approve`, { ids }),
  rejectRestocks: ({ ids, reason }: { ids: string[]; reason: string }) => post<{ rejected: number }>(`${A}/restocks/reject`, { ids, reason }),
  installerKyc: (installerId: string) => get<AdminKycView>(`${A}/installers/${id(installerId)}/kyc`),
  installerKycDocumentLink: ({ installerId, type }: { installerId: string; type: string }) =>
    get<{ url: string }>(`${A}/installers/${id(installerId)}/kyc/documents/${id(type)}`),
  decideInstallerKyc: ({ installerId, approve, reason }: { installerId: string; approve: boolean; reason?: string }) =>
    post<AdminKycView>(`${A}/installers/${id(installerId)}/kyc/decision`, { approve, reason }),
};

// ── Query keys and options ───────────────────────────────────────────────────

export const DEVICE_PARTNER_QUERY_KEY = {
  partner: ["devicePartner"],
  getStarted: ["devicePartner", "getStarted"],
  profile: ["devicePartner", "profile"],
  kyc: ["devicePartner", "kyc"],
  dashboard: ["devicePartner", "dashboard"],
  installers: (q?: PartnerInstallersQuery) => ["devicePartner", "installers", q],
  installer: (installerId: string) => ["devicePartner", "installer", installerId],
  models: (status?: PartnerModelStatus) => ["devicePartner", "models", status],
  model: (modelId: string) => ["devicePartner", "model", modelId],
  stock: ["devicePartner", "stock"],
  units: (q?: PartnerUnitsQuery) => ["devicePartner", "units", q],
  devices: (q?: Omit<PartnerUnitsQuery, "state">) => ["devicePartner", "devices", q],
  waitlist: ["devicePartner", "waitlist"],
  installations: (q?: PartnerInstallationsQuery) => ["devicePartner", "installations", q],
  installation: (orderId: string) => ["devicePartner", "installation", orderId],
  admin: ["systemDevicePartners"],
  adminList: (q?: object) => ["systemDevicePartners", "list", q],
  adminPartner: (partnerId: string) => ["systemDevicePartners", "partner", partnerId],
  adminKyc: (q?: AdminKycQuery) => ["systemDevicePartners", "kyc", q],
  adminModels: (status?: PartnerModelStatus) => ["systemDevicePartners", "models", status],
  adminModel: (modelId: string) => ["systemDevicePartners", "model", modelId],
  adminRestocks: (status?: RestockStatus) => ["systemDevicePartners", "restocks", status],
  adminInstallerKyc: (installerId: string) => ["systemDevicePartners", "installerKyc", installerId],
} as const;

const K = DEVICE_PARTNER_QUERY_KEY;

export const partnerGetStartedQueryOptions = () => queryOptions({ queryKey: K.getStarted, queryFn: partnerRequests.getStarted });
export const partnerProfileQueryOptions = () => queryOptions({ queryKey: K.profile, queryFn: partnerRequests.profile });
export const partnerKycQueryOptions = () => queryOptions({ queryKey: K.kyc, queryFn: partnerRequests.kyc });
export const partnerDashboardQueryOptions = () => queryOptions({ queryKey: K.dashboard, queryFn: partnerRequests.dashboard });
export const partnerInstallersQueryOptions = (q?: PartnerInstallersQuery) =>
  queryOptions({ queryKey: K.installers(q), queryFn: () => partnerRequests.installers(q) });
export const partnerInstallerQueryOptions = (installerId: string) =>
  queryOptions({ queryKey: K.installer(installerId), queryFn: () => partnerRequests.installer(installerId), enabled: !!installerId });
export const partnerModelsQueryOptions = (status?: PartnerModelStatus) =>
  queryOptions({ queryKey: K.models(status), queryFn: () => partnerRequests.models(status) });
export const partnerModelQueryOptions = (modelId: string) =>
  queryOptions({ queryKey: K.model(modelId), queryFn: () => partnerRequests.model(modelId), enabled: !!modelId });
export const partnerStockQueryOptions = () => queryOptions({ queryKey: K.stock, queryFn: partnerRequests.stock });
export const partnerUnitsQueryOptions = (q?: PartnerUnitsQuery) => queryOptions({ queryKey: K.units(q), queryFn: () => partnerRequests.units(q) });
export const partnerDevicesQueryOptions = (q?: Omit<PartnerUnitsQuery, "state">) =>
  queryOptions({ queryKey: K.devices(q), queryFn: () => partnerRequests.devices(q) });
export const partnerWaitlistQueryOptions = () => queryOptions({ queryKey: K.waitlist, queryFn: partnerRequests.waitlist });
export const partnerInstallationsQueryOptions = (q?: PartnerInstallationsQuery) =>
  queryOptions({ queryKey: K.installations(q), queryFn: () => partnerRequests.installations(q) });
export const partnerInstallationQueryOptions = (orderId: string) =>
  queryOptions({ queryKey: K.installation(orderId), queryFn: () => partnerRequests.installation(orderId), enabled: !!orderId });

export const adminDevicePartnersQueryOptions = (q?: Parameters<typeof adminPartnerRequests.list>[0]) =>
  queryOptions({ queryKey: K.adminList(q), queryFn: () => adminPartnerRequests.list(q) });
export const adminDevicePartnerQueryOptions = (partnerId: string) =>
  queryOptions({ queryKey: K.adminPartner(partnerId), queryFn: () => adminPartnerRequests.get(partnerId), enabled: !!partnerId });
export const adminKycQueryOptions = (q?: AdminKycQuery) =>
  queryOptions({ queryKey: K.adminKyc(q), queryFn: () => adminPartnerRequests.kyc(q), placeholderData: keepPreviousData });
export const adminPartnerModelsQueryOptions = (status?: PartnerModelStatus) =>
  queryOptions({ queryKey: K.adminModels(status), queryFn: () => adminPartnerRequests.models(status) });
export const adminPartnerModelQueryOptions = (modelId: string) =>
  queryOptions({ queryKey: K.adminModel(modelId), queryFn: () => adminPartnerRequests.model(modelId), enabled: !!modelId });
export const adminPartnerRestocksQueryOptions = (status?: RestockStatus) =>
  queryOptions({ queryKey: K.adminRestocks(status), queryFn: () => adminPartnerRequests.restocks(status) });
export const adminInstallerKycQueryOptions = (installerId: string) =>
  queryOptions({ queryKey: K.adminInstallerKyc(installerId), queryFn: () => adminPartnerRequests.installerKyc(installerId), enabled: !!installerId });

// ── Mutations ────────────────────────────────────────────────────────────────

/** Every partner write can move counters on several screens, so it refreshes the partner's whole cache. */
const refreshPartner = () => queryClient.invalidateQueries({ queryKey: K.partner });
const refreshAdmin = () => queryClient.invalidateQueries({ queryKey: K.admin });
const partnerMutation = <A, R>(fn: (a: A) => Promise<R>) => () => useMutation({ mutationFn: fn, onSuccess: refreshPartner });
const adminMutation = <A, R>(fn: (a: A) => Promise<R>) => () => useMutation({ mutationFn: fn, onSuccess: refreshAdmin });

export const useUpdatePartnerProfile = partnerMutation(partnerRequests.updateProfile);
export const useUploadPartnerLogo = partnerMutation(partnerRequests.uploadLogo);
export const useSavePartnerKyc = partnerMutation(partnerRequests.saveKyc);
export const useUploadPartnerKycDocument = partnerMutation(partnerRequests.uploadKycDocument);
export const useSubmitPartnerKyc = partnerMutation(partnerRequests.submitKyc);
export const useInvitePartnerInstaller = partnerMutation(partnerRequests.inviteInstaller);
export const useSuspendPartnerInstaller = partnerMutation(partnerRequests.suspendInstaller);
export const useReactivatePartnerInstaller = partnerMutation(partnerRequests.reactivateInstaller);
export const useResendPartnerInstallerInvite = partnerMutation(partnerRequests.resendInstallerInvite);
export const useCreatePartnerModel = partnerMutation(partnerRequests.createModel);
export const useUpdatePartnerModel = partnerMutation(partnerRequests.updateModel);
export const useAddPartnerModelPhoto = partnerMutation(partnerRequests.addModelPhoto);
export const useRemovePartnerModelPhoto = partnerMutation(partnerRequests.removeModelPhoto);
export const useAddPartnerStock = partnerMutation(partnerRequests.addStock);
export const useAddPartnerStockCsv = partnerMutation(partnerRequests.addStockCsv);

export const useInviteDevicePartner = adminMutation(adminPartnerRequests.invite);
export const useSuspendDevicePartner = adminMutation(adminPartnerRequests.suspend);
export const useReactivateDevicePartner = adminMutation(adminPartnerRequests.reactivate);
export const useResendDevicePartnerInvite = adminMutation(adminPartnerRequests.resendInvite);
export const useDecideDevicePartnerKyc = adminMutation(adminPartnerRequests.decideKyc);
export const useApprovePartnerModel = adminMutation(adminPartnerRequests.approveModel);
export const useRejectPartnerModel = adminMutation(adminPartnerRequests.rejectModel);
export const useApprovePartnerRestocks = adminMutation(adminPartnerRequests.approveRestocks);
export const useRejectPartnerRestocks = adminMutation(adminPartnerRequests.rejectRestocks);
export const useDecideInstallerKyc = adminMutation(adminPartnerRequests.decideInstallerKyc);
