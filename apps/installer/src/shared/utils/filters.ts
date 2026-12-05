import type { FilterValues } from "@/components/shadcn/table-toolbar";

type FilterField = FilterValues[string] | undefined;

/** True when a select filter is off, or includes `value`. */
export function matchesFilter(field: FilterField, value: string) {
  const v = field?.enabled ? field.value : undefined;
  if (!v || (Array.isArray(v) && !v.length))
    return true;
  return Array.isArray(v) ? v.includes(value) : v === value;
}

/** True when a date-range filter is off, or `iso`'s day falls inside it. */
export function inDateFilter(field: FilterField, iso?: string) {
  if (!field?.enabled || (!field.dateFrom && !field.dateTo))
    return true;
  if (!iso)
    return false;
  const day = iso.slice(
    0,
    10,
  );
  return (!field.dateFrom || day >= field.dateFrom) && (!field.dateTo || day <= field.dateTo);
}
