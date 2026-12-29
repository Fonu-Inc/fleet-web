import { queryOptions, useMutation } from "@tanstack/react-query";
import { axiosInstance } from "../lib/axios-instance";
import { onboardingInstance } from "../lib/onboarding-instance";
import { queryClient } from "../lib/query-client";

/** Pay-first device orders: the customer pays, then the platform allocates trackers. Nothing is held before payment. */
export type DeviceOrderState = "reserved" | "paying" | "paid" | "allocated" | "failed" | "expired" | "paid_late" | "credited";

export type DeviceOrder = {
  id: string;
  state: DeviceOrderState;
  modelId: string;
  manufacturer: string;
  model: string;
  quantity: number;
  pickup: { id: string; name: string; state: string };
  amountKobo: number;
  /** While reserved or paying; after it the order expires. */
  reservedUntil: string | null;
  paymentReference: string | null;
  authorizationUrl: string | null;
  /** Empty until allocated. */
  units: { deviceId: string; imei: string; installationStarted: boolean }[];
  /** Wallet money this order used, and what the card pays. */
  creditAppliedKobo?: number;
  amountDueKobo?: number;
  /** A payment that arrived after the trackers were gone goes to the wallet. */
  creditKobo?: number | null;
  creditedAt?: string | null;
  createdAt: string;
  paidAt: string | null;
  allocatedAt: string | null;
};

/** `available` already leaves out units other orders are paying for. */
export type DeviceOrderStockModel = { modelId: string; manufacturer: string; model: string; available: number; unitPriceKobo: number };
export type DeviceOrderStock = { models: DeviceOrderStockModel[]; creditKobo?: number };

export type DeviceOrderWaitingEntry = {
  id: string;
  modelId: string;
  manufacturer: string;
  model: string;
  quantity: number;
  pickup: { id: string; name: string; state: string } | null;
  joinedAt: string;
  notifiedAt: string | null;
};

export type DeviceOrderStockAvailable = { waitlist_id: string; model_id: string; manufacturer: string; model: string; quantity: number };

export type CreateDeviceOrder = { modelId: string; quantity: number; pickupLocationId: string; expectedAmountKobo: number; redirectUrl: string };
export type JoinDeviceOrderWaitlist = { modelId: string; quantity: number; pickupLocationId: string };

/** The order is still moving: keep asking until it settles. */
export const DEVICE_ORDER_PENDING_STATES: DeviceOrderState[] = ["reserved", "paying", "paid", "paid_late"];

type Res<T> = { status: boolean; message: string; data: T };
const base = "/auth/device-orders";
const id = encodeURIComponent;

export const deviceOrderRequests = {
  stock: async (pickupLocationId: string) =>
    (await axiosInstance.get<Res<DeviceOrderStock>>(`${base}/stock`, { params: { pickupLocationId } })).data.data,
  create: async (body: CreateDeviceOrder) =>
    (await axiosInstance.post<Res<{ order: DeviceOrder; authorizationUrl: string | null }>>(base, body)).data.data,
  verify: async (orderId: string) => (await axiosInstance.post<Res<DeviceOrder>>(`${base}/${id(orderId)}/verify`)).data.data,
  list: async () => (await axiosInstance.get<Res<{ orders: DeviceOrder[] }>>(base)).data.data,
  get: async (orderId: string) => (await axiosInstance.get<Res<DeviceOrder>>(`${base}/${id(orderId)}`)).data.data,
  waitlist: async () => (await axiosInstance.get<Res<{ entries: DeviceOrderWaitingEntry[] }>>(`${base}/waitlist`)).data.data.entries,
  joinWaitlist: async (body: JoinDeviceOrderWaitlist) =>
    (await axiosInstance.post<Res<DeviceOrderWaitingEntry>>(`${base}/waitlist`, body)).data.data,
  leaveWaitlist: async (entryId: string) => {
    await axiosInstance.delete(`${base}/waitlist/${id(entryId)}`);
  },
};

/** The same orders for an applicant during sign-up, under the application token. The plan is never charged here. */
export const applicationDeviceOrderRequests = (applicationId: string) => {
  const app = `/auth/onboarding/applications/${id(applicationId)}/device-orders`;
  return {
    stock: async (pickupLocationId: string) =>
      (await onboardingInstance.get<Res<DeviceOrderStock>>(`${app}/stock`, { params: { pickupLocationId } })).data.data,
    create: async (body: CreateDeviceOrder) =>
      (await onboardingInstance.post<Res<{ order: DeviceOrder; authorizationUrl: string | null }>>(app, body)).data.data,
    list: async () => (await onboardingInstance.get<Res<{ orders: DeviceOrder[] }>>(app)).data.data,
    joinWaitlist: async (body: JoinDeviceOrderWaitlist) =>
      (await onboardingInstance.post<Res<DeviceOrderWaitingEntry>>(`${app}/waitlist`, body)).data.data,
  };
};

export const DEVICE_ORDER_QUERY_KEY = {
  all: ["deviceOrders"],
  stock: (pickupLocationId: string) => ["deviceOrders", "stock", pickupLocationId] as const,
  list: ["deviceOrders", "list"],
  waitlist: ["deviceOrders", "waitlist"],
  application: (applicationId: string) => ["deviceOrders", "application", applicationId] as const,
};
const K = DEVICE_ORDER_QUERY_KEY;

export const deviceOrderStockQueryOptions = (pickupLocationId: string) =>
  queryOptions({ queryKey: K.stock(pickupLocationId), queryFn: () => deviceOrderRequests.stock(pickupLocationId), enabled: !!pickupLocationId });
export const deviceOrdersQueryOptions = () =>
  queryOptions({
    queryKey: K.list,
    queryFn: deviceOrderRequests.list,
    refetchInterval: query => (query.state.data?.orders.some(o => DEVICE_ORDER_PENDING_STATES.includes(o.state)) ? 5_000 : false),
  });
export const applicationDeviceOrdersQueryOptions = (applicationId: string) =>
  queryOptions({
    queryKey: [...K.application(applicationId), "list"],
    queryFn: () => applicationDeviceOrderRequests(applicationId).list(),
    refetchInterval: query => (query.state.data?.orders.some(o => DEVICE_ORDER_PENDING_STATES.includes(o.state)) ? 5_000 : false),
  });
export const deviceOrderWaitlistQueryOptions = () => queryOptions({ queryKey: K.waitlist, queryFn: deviceOrderRequests.waitlist });

const refresh = () => queryClient.invalidateQueries({ queryKey: K.all });
export const useCreateDeviceOrder = () => useMutation({ mutationFn: deviceOrderRequests.create, onSuccess: refresh });
export const useVerifyDeviceOrder = () => useMutation({ mutationFn: deviceOrderRequests.verify, onSuccess: refresh });
export const useJoinDeviceOrderWaitlist = () => useMutation({ mutationFn: deviceOrderRequests.joinWaitlist, onSuccess: refresh });
export const useLeaveDeviceOrderWaitlist = () => useMutation({ mutationFn: deviceOrderRequests.leaveWaitlist, onSuccess: refresh });
