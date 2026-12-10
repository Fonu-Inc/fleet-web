import type { StockDevice } from "@/shared/utils/partnerDemoSeed";

/** When a device joined the stock. */
export const stockAddedAt = (d: StockDevice) => d.addedAt ?? d.updatedAt;

/** Only a unit sitting in stock can be marked faulty; a reserved one belongs to a customer's offer. */
export const canMarkFaulty = (d: StockDevice) => d.status === "In Stock";
