import type { DeviceOrderState } from "@truckmoov/api/auth/device-orders";

/** Every order state in plain words. A late payment reads as paid until it is allocated, or until the customer has to choose again. */
export const ORDER_STATE_LABEL: Record<DeviceOrderState, string> = {
  reserved: "Waiting for payment",
  paying: "Payment in progress",
  paid: "Paid",
  paid_late: "Paid",
  allocated: "Trackers allocated",
  failed: "Payment failed",
  expired: "Order expired",
  choosing: "Paid · choose your trackers",
  refunding: "Being refunded",
  refunded: "Refunded",
};

/** Failed and expired orders are over for the customer: they start a new one. */
export const RESTART_STATES: DeviceOrderState[] = [
  "failed",
  "expired",
];
export const PAYABLE_STATES: DeviceOrderState[] = [
  "reserved",
  "paying",
];

export function naira(kobo: number) {
  return `₦${(kobo / 100).toLocaleString(
    "en-NG",
    { maximumFractionDigits: 2 },
  )}`;
}
export const units = (n: number) => `${n} unit${n === 1 ? "" : "s"}`;

/** The order whose payment page the customer left for, checked again when they come back. */
export const PAYING_ORDER_KEY = "fleetpro_device_order_paying";
