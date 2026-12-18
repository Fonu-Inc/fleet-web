import type { ViolationType } from "@truckmoov/api/fleet";
import { ListFilter } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import {
  FILTER_BUTTON_CLASS, VIOLATION_TYPES, violationTypeLabel,
} from "@/features/fleet/components/ui/violations/violationsUi";

export type TypeFilter = ViolationType | "all";

export function ViolationsTypeFilter({
  value,
  onChange,
}: {
  value: TypeFilter;
  onChange: (v: TypeFilter) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={FILTER_BUTTON_CLASS}
        >
          <ListFilter className="h-4 w-4" />
          {value === "all" ? "All types" : violationTypeLabel(value)}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Violation type</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={v => onChange(v as TypeFilter)}
        >
          <DropdownMenuRadioItem value="all">All types</DropdownMenuRadioItem>
          {VIOLATION_TYPES.map(t => (
            <DropdownMenuRadioItem
              key={t}
              value={t}
            >
              {violationTypeLabel(t)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
