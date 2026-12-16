/** The two zone types offered, as in the reference: keep vehicles inside a zone, or keep them out of one. */
export const zoneTypeColors: Record<string, string> = {
  custom: "#8b5cf6",
  restricted: "#ef4444",
};

export const zoneTypeLabels: Record<string, string> = {
  custom: "Custom Zone",
  restricted: "Restricted Area",
};

/** Zones saved under older categories (general, depot, delivery, customer) read as custom. */
export function zoneCategoryKey(category: string | null | undefined): string {
  return (category ?? "").toLowerCase().includes("restricted") ? "restricted" : "custom";
}
