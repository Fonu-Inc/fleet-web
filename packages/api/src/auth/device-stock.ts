import { axiosInstance } from "../lib/axios-instance";
import { onboardingInstance } from "../lib/onboarding-instance";
import type { OnboardingOrder } from "./types";

export type StockModel = { id: string; manufacturer: string; model: string };
export type StockBuckets = { available: number; held: number; paid: number };
export type StockStatus = "Waiting for stock" | "Stock offered" | "Payment pending" | "Paid, assigning devices" | "Auto-assignment failed" | "Partially fulfilled" | "Fulfilled" | "Opted out";
export const STOCK_WAITLIST_STATUSES: StockStatus[] = [
  "Waiting for stock", "Stock offered", "Payment pending", "Paid, assigning devices", "Auto-assignment failed", "Partially fulfilled", "Fulfilled", "Opted out",
];
export type StockWaitlistRow = {
  id: string; reference: string; organisation: string; manufacturer: string; model: string;
  requested: number; offered: number; paid: number; assigned: number; ready: number; waiting: number;
  manualAssignmentRequired: boolean; joinedAt: string | null; emailStatus: "Pending" | "Queued" | "Sent" | "Failed" | null; optedOut: boolean; status: StockStatus;
  /** Admin waitlist only: partners with an approved model of this catalog entry. */
  partners?: { id: string; companyName: string }[];
  /** Admin waitlist only: whose units are held, paid or assigned to the request. */
  supplier?: { id: string; companyName: string } | null;
};
export type StockOffer = {
  id: string; quantity: number; state: "held" | "paid" | "cancelled"; initialCheckout: boolean;
  amountKobo: number | null; createdAt: string; paidAt: string | null;
  emailStatus?: StockWaitlistRow["emailStatus"]; emailError?: string | null;
};
export type StockWaitlistDetail = StockWaitlistRow & {
  offers: StockOffer[]; paidUnits: { id: string; imei: string; offerId: string }[];
};
export type ApplicationStockRow = StockWaitlistRow & { availableNow: number; offerUrl: string | null };

export type StockSelection = { requestId: string; modelId: string; quantity: number };
export type DeviceStockReview = {
  fingerprint: string;
  deviceCount?: number;
  lines: (Omit<StockModel,"id"> & {
    modelId: string; requestId: string; requested: number; originalNow: number; waiting: number;
    alternativeKind: "models" | "manufacturers" | null;
    options: { modelId: string; manufacturer: string; model: string; available: number }[];
    replacements: { modelId: string; manufacturer: string; model: string; quantity: number }[];
  })[];
};

export type OnboardingStockReview = DeviceStockReview & {
  order: OnboardingOrder;
  /** True when some picked devices are no longer free; payment is refused until that is resolved. */
  short?: boolean;
  /** Compatible in-stock models that cover the gap, ready to send back as selections. */
  proposal?: StockSelection[];
};

/** "held": in stock and assigned to the applicant until someone pays first. */
export type StockHoldStatus = "held" | "reduced" | "not_held";
export type OnboardingStockHold = {
  requestId: string; modelId: string; manufacturer: string; model: string; quantity: number;
  heldAt: string | null; available: number; status: StockHoldStatus;
};
export type UnpaidStockHold = {
  requestId: string; modelId: string; manufacturer: string; model: string; quantity: number; heldAt: string | null;
  available: number; applicationId: string; reference: string; organisation: string; stage: string;
};
export type StockShortfallStatus = "open" | "waitlist" | "refund_pending" | "refunded" | "resolved";
export type OnboardingStockShortfall = {
  paymentReference: string;
  open: boolean;
  shortfalls: {
    id: string; requestId: string; modelId: string; manufacturer: string; model: string;
    paid: number; allocated: number; short: number; status: StockShortfallStatus; refundKobo: number | null;
  }[];
  lines: DeviceStockReview["lines"];
  proposal: StockSelection[];
  refundKobo: number;
};

type Res<T> = { status: boolean; message: string; data: T };
const admin = "/auth/system/device-stock";
const publicStock = "/auth/device-stock";
const appStock = (id: string) => `/auth/onboarding/applications/${encodeURIComponent(id)}/device-stock`;
const encoded = encodeURIComponent;
const stockAuth = (token: string) => ({headers: {"X-Application-Token": token}});
const customerPath = (id: string) => `${publicStock}/offers/${encoded(id)}`;

export async function supportedStockModels() {
  return (await onboardingInstance.get<Res<StockModel[]>>(`${publicStock}/models`)).data.data;
}
export async function deviceStockSummary() {
  return (await axiosInstance.get<Res<{ totals: StockBuckets; models: (StockModel & StockBuckets)[] }>>(admin)).data.data;
}
export async function deviceInventoryModels() {
  return (await axiosInstance.get<Res<{ manufacturer: string; model: string; total: number; available: number }[]>>(`${admin}/models`)).data.data;
}
export async function getStockWaitlist() {
  return (await axiosInstance.get<Res<{ requests: StockWaitlistRow[]; counts: {
    customersWaiting: number; unitsStillNeeded: number; offersAwaitingPayment: number; paidReadyToAssign: number;
  } }>>(`${admin}/waitlist`)).data.data;
}
export async function stockWaitlistDetail(id: string) {
  return (await axiosInstance.get<Res<StockWaitlistDetail>>(`${admin}/waitlist/${encoded(id)}`)).data.data;
}
export async function resendStockEmail(id: string, emailId: string) {
  await axiosInstance.post(`${admin}/waitlist/${encoded(id)}/resend`, {emailId});
}
export async function getApplicationStock(id: string) {
  return (await onboardingInstance.get<Res<ApplicationStockRow[]>>(appStock(id))).data.data;
}
export async function reviewOnboardingStock(id: string, selections: StockSelection[]) {
  const result = (await onboardingInstance.post<Res<OnboardingStockReview | null>>(`${appStock(id)}/review`, { selections })).data.data;
  if (result === null) return null;
  const count = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
  if (!result || !/^[a-f0-9]{64}$/.test(result.fingerprint) || !count(result.order?.deviceCount)
    || !Number.isFinite(result.order.totalNgn) || !Array.isArray(result.lines) || !result.lines.length
    || !result.lines.every(line => count(line.requested) && count(line.originalNow) && count(line.waiting)
      && Array.isArray(line.options) && line.options.every(option => count(option.available))
      && Array.isArray(line.replacements) && line.replacements.every(item => count(item.quantity))
      && line.requested === line.originalNow + line.waiting + line.replacements.reduce((n, item) => n + item.quantity, 0))
    || result.order.deviceCount !== result.lines.reduce((n, line) => n + line.requested - line.waiting, 0)) {
    throw new Error("Inventory response could not be checked");
  }
  return result;
}
export async function getApplicationStockHolds(id: string) {
  return (await onboardingInstance.get<Res<OnboardingStockHold[]>>(`${appStock(id)}/holds`)).data.data;
}
export async function getApplicationStockShortfall(id: string) {
  return (await onboardingInstance.get<Res<OnboardingStockShortfall | null>>(`${appStock(id)}/shortfall`)).data.data;
}
export async function resolveApplicationStockShortfall(id: string, choice: { selections: StockSelection[]; remainder: "refund" | "waitlist" }) {
  return (await onboardingInstance.post<Res<OnboardingStockShortfall | null>>(`${appStock(id)}/shortfall/resolve`, choice)).data.data;
}
export async function getUnpaidStockHolds() {
  return (await axiosInstance.get<Res<UnpaidStockHold[]>>(`${admin}/holds`)).data.data;
}
export async function joinApplicationStock(id: string) {
  return (await onboardingInstance.post<Res<ApplicationStockRow[]>>(`${appStock(id)}/join`)).data.data;
}
export async function getCustomerStock(id: string, token: string) {
  return (await onboardingInstance.get<Res<StockWaitlistRow & { offers: StockOffer[] }>>(customerPath(id), stockAuth(token))).data.data;
}
export async function payStockOffer(id: string, token: string, offerId: string, amountKobo: number) {
  return (await onboardingInstance.post<Res<{authorizationUrl: string; autoPaid?: false} | {authorizationUrl: null; autoPaid: true}>>(`${customerPath(id)}/${encoded(offerId)}/checkout`,{amountKobo}, stockAuth(token))).data.data;
}
export async function verifyStockOffer(id: string, token: string) {
  return (await onboardingInstance.post<Res<Awaited<ReturnType<typeof getCustomerStock>>>>(`${customerPath(id)}/verify`,{}, stockAuth(token))).data.data;
}
export async function optOutStock(id: string, token: string) {
  return (await onboardingInstance.post<Res<Awaited<ReturnType<typeof getCustomerStock>>>>(`${customerPath(id)}/opt-out`,{}, stockAuth(token))).data.data;
}

export type StockInstallationSlot = "morning" | "afternoon";
export type StockInstallationBatch = {
  offerId: string; quantity: number; manufacturer: string; model: string; canBook: boolean;
  booking: { id: string; status: string; date: string; timeSlot: StockInstallationSlot } | null;
};
type StockInstallationOptions = {
  location: string | null; preferredDate: string | null; preferredVehicleId: string | null;
  batches: StockInstallationBatch[];
  vehicles: { id: string; registrationNumber: string; make: string; model: string }[];
};
const tenantRequest = (id: string) => `${publicStock}/requests/${encoded(id)}`;
export async function getTenantStockPaymentOffers(id: string) {
  return (await axiosInstance.get<Res<{ id: string; manufacturer: string; model: string; quantity: number; path: string }[]>>(`${tenantRequest(id)}/payment-offers`)).data.data;
}
export async function openTenantStockOffer(id: string, offerRequestId: string) {
  return (await axiosInstance.post<Res<{ token: string }>>(`${tenantRequest(id)}/payment-offers/${encoded(offerRequestId)}/open`)).data.data;
}
export async function getStockInstallations(id: string) {
  return (await axiosInstance.get<Res<StockInstallationOptions>>(`${tenantRequest(id)}/installations`)).data.data;
}
export async function getStockInstallationSlots(id: string, date: string, offerId?: string) {
  return (await axiosInstance.get<Res<StockInstallationSlot[]>>(`${tenantRequest(id)}/installation-slots`, {params: {date, ...(offerId ? {offerId} : {})}})).data.data;
}
export async function bookStockInstallation(id: string, data: {
  offerId: string; date: string; timeSlot: StockInstallationSlot; vehicleIds: string[]; contactName: string; contactPhone: string; contactEmail?: string; notes?: string;
}) {
  return (await axiosInstance.post<Res<{ id: string; status: string }>>(`${tenantRequest(id)}/installations`, data)).data.data;
}
