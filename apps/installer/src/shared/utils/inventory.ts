import type {
  DeviceModel, Installation, StockDevice, StockStatus, WaitlistEntry,
} from "@/shared/utils/partnerDemoSeed";

/**
 * Statuses listed under Stock List (the devices the partner still holds). Uploaded units wait for
 * Platform Admin approval before they count as stock, so they are listed as Pending Approval until then.
 */
export const STOCK_LIST_STATUSES: StockStatus[] = [
  "Pending Approval",
  "In Stock",
  "Reserved",
  "Faulty",
];

export const isListedStock = (d: StockDevice) => STOCK_LIST_STATUSES.includes(d.status);

/** When a device joined the stock. */
export const stockAddedAt = (d: StockDevice) => d.addedAt ?? d.updatedAt;

/** A device can still be marked faulty while it is held or reserved. */
export function canMarkFaulty(d: StockDevice) {
  return [
    "In Stock",
    "Reserved",
    "Pending Approval",
  ].includes(d.status);
}

/** New stock is usable at once for an approved model, otherwise it waits for approval. */
export const newStockStatus = (model?: DeviceModel): StockStatus => (model?.status === "Approved" ? "In Stock" : "Pending Approval");

/** The Available Stock KPI figures. */
export function stockSummary(devices: StockDevice[], models: DeviceModel[]) {
  const count = (status: StockStatus) => devices.filter(d => d.status === status).length;
  const inStock = count("In Stock");
  const reserved = count("Reserved");
  const faulty = count("Faulty");
  return {
    total: inStock + reserved + faulty,
    inStock,
    reserved,
    faulty,
    models: models.length,
  };
}

/** Why a model cannot be deleted, or null when it can. */
export function modelDeleteBlocker(
  modelId: string,
  stock: StockDevice[],
  waitlist: WaitlistEntry[],
  installations: Installation[],
): string | null {
  const devices = stock.filter(d => d.modelId === modelId && d.status !== "Retired");
  const reserved = devices.filter(d => d.status === "Reserved").length;
  if (reserved)
    return `${reserved} device${reserved === 1 ? " of this model is" : "s of this model are"} reserved for customer orders.`;
  if (devices.length)
    return `${devices.length} device${devices.length === 1 ? "" : "s"} of this model ${devices.length === 1 ? "is" : "are"} still recorded in your inventory.`;
  if (waitlist.some(w => w.modelId === modelId && w.quantity > w.allocated))
    return "Customers are waiting for this model on the stock waitlist.";
  if (installations.some(j => j.modelId === modelId))
    return "Installation jobs are recorded against this model.";
  return null;
}

/** Offer `units` new devices of a model to the waitlist, oldest request first. */
export function allocateWaitlist(entries: WaitlistEntry[], modelId: string, units: number): WaitlistEntry[] {
  let left = units;
  return [...entries]
    .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
    .map((entry) => {
      if (entry.modelId !== modelId || left <= 0)
        return entry;
      const take = Math.min(
        left,
        entry.quantity - entry.allocated,
      );
      left -= take;
      return {
        ...entry,
        allocated: entry.allocated + take,
      };
    });
}
