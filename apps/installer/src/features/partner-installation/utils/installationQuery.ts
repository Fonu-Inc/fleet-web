import type { SystemInstallationJob } from "@truckmoov/api/auth";
import type { PartnerInstallationsQuery } from "@truckmoov/api/auth/device-partner";
import type { FilterValue } from "@/components/shadcn/table-toolbar";
import type { DeviceModel } from "@/shared/utils/partnerDemoSeed";
import { partnerRequests } from "@truckmoov/api/auth/device-partner";
import { modelKey } from "@/shared/stores/partnerStore";

const PAGE_LIMIT = 100;

/** Model ids by "manufacturer|model", for mapping a job's first device to a model. */
export function modelIdsOf(models: DeviceModel[]) {
  return new Map(models.map(m => [
    modelKey(
      m.manufacturer,
      m.model,
    ),
    m.id,
  ]));
}

/** A date-range filter as inclusive `from`/`to` days, or nothing while it is off. */
export function rangeOf(field: FilterValue | undefined) {
  if (!field?.enabled)
    return {};
  return {
    from: field.dateFrom || undefined, to: field.dateTo || undefined,
  };
}

/** A select filter's chosen value, or nothing while it is off. */
export const selectOf = (field: FilterValue | undefined) => (field?.enabled && field.value ? field.value : undefined);

/** Every installation matching the query, page by page. */
export async function allInstallations(query: PartnerInstallationsQuery): Promise<SystemInstallationJob[]> {
  const rows: SystemInstallationJob[] = [];
  for (let page = 1; ; page++) {
    const found = await partnerRequests.installations({
      ...query, page, limit: PAGE_LIMIT,
    });
    rows.push(...found.items);
    if (rows.length >= found.total || !found.items.length)
      return rows;
  }
}
