import type { ViolationsPeriod } from "@/features/fleet/components/ui/violations/violationsUi";
import { CalendarRange } from "lucide-react";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { VIOLATIONS_PERIOD_OPTIONS } from "@/features/fleet/components/ui/violations/violationsUi";

/** The period every count, row and event on a violations page is counted over. */
export function ViolationsPeriodSelect({
  value,
  onChange,
}: {
  value: ViolationsPeriod;
  onChange: (v: ViolationsPeriod) => void;
}) {
  return (
    <Select
      value={value}
      onValueChange={v => onChange(v as ViolationsPeriod)}
    >
      <SelectTrigger
        className="h-9 w-[180px] rounded-xl"
        aria-label="Violations period"
      >
        <CalendarRange className="h-4 w-4 mr-2 text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {VIOLATIONS_PERIOD_OPTIONS.map(p => (
          <SelectItem
            key={p.value}
            value={p.value}
          >
            {p.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
