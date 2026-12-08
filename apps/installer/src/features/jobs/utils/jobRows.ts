import type {
  InstallerJobDetail, InstallerJobListItem,
} from "@truckmoov/api/auth";
import type { FilterValues } from "@/components/shadcn/table-toolbar";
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

/**
 * The design's job list filter: search, the "All Status" select and the scheduled-date range.
 *
 * ponytail: runs on the loaded rows (up to 100 per list) because a view spans several API
 * statuses and the API takes one. Move to the server once `GET /auth/installer/jobs` takes a
 * status list and a scheduled-date range.
 */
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

/** "City, State", or the fallback when the job has neither. */
export function jobPlace(job: InstallerJobListItem) {
  return [
    job.city,
    job.state,
  ].filter(Boolean).join(", ") || "-";
}

/** "Address, City", as in the offers table. */
export function jobAddress(job: InstallerJobListItem) {
  return [
    job.address,
    job.city,
  ].filter(Boolean).join(", ") || "-";
}

/** The device a job unit fits: its name, else "Manufacturer Model", else "-". */
export function unitDeviceLabel(unit: InstallerJobDetail["units"][number]) {
  if (!unit.device)
    return "-";
  return unit.device.name ?? (`${unit.device.manufacturer} ${unit.device.model}`.trim() || "-");
}
