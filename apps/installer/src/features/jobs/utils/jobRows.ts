import type {
  InstallerJobDetail, InstallerJobListItem,
} from "@truckmoov/api/auth";
import type { FilterValues } from "@/components/shadcn/table-toolbar";
import { formatAddress } from "@truckmoov/app-core/address/formatAddress";
import { inDateFilter } from "@/shared/utils/filters";

/** The text a job list search matches against. */
function searchText(job: InstallerJobListItem) {
  return [
    job.companyName,
    job.jobNumber,
    job.siteContactName,
    job.siteContactPhone,
    job.address,
    job.city,
    job.state,
    job.firstVehicle?.registrationNumber,
  ].filter(Boolean).join(" ").toLowerCase();
}

/** The offers table's client filter: search, status and the scheduled-date range. */
export function filterJobs(jobs: InstallerJobListItem[], {
  search, status, filters,
}: {
  search: string;
  status?: string;
  filters: FilterValues;
}) {
  const q = search.trim().toLowerCase();
  return jobs.filter(j => (!q || searchText(j).includes(q))
    && (!status || status === "all" || j.status === status)
    && inDateFilter(
      filters.dateRange,
      j.scheduledDate,
    ));
}

/** Shown on an offer: the server holds the site contact's phone and email back until the job is accepted. */
export const CONTACT_HIDDEN = "Shown after you accept";

/** "City, State", or the fallback when the job has neither. */
export function jobPlace(job: InstallerJobListItem) {
  return [
    job.city,
    job.state,
  ].filter(Boolean).join(", ") || "-";
}

/** "Address, City", as in the offers table. */
export function jobAddress(job: InstallerJobListItem) {
  return formatAddress(
    job.address,
    job.city,
  ) || "-";
}

/** The device a job unit fits: its name, else "Manufacturer Model", else "-". */
export function unitDeviceLabel(unit: InstallerJobDetail["units"][number]) {
  if (!unit.device)
    return "-";
  return unit.device.name ?? (`${unit.device.manufacturer} ${unit.device.model}`.trim() || "-");
}
