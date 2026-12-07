import type { ReportPeriod } from "@truckmoov/app-core/utils/time-utils";
import { REPORT_PERIOD_OPTIONS } from "@truckmoov/app-core/utils/time-utils";
import { CalendarRange } from "lucide-react";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";

/** The design app's "Report period" select (Overall, Today, This Week…). */
export function ReportPeriodSelect({
  value, onChange,
}: {
  value: ReportPeriod;
  onChange: (value: ReportPeriod) => void;
}) {
  return (
    <div className="flex">
      <Select
        value={value}
        onValueChange={v => onChange(v as ReportPeriod)}
      >
        <SelectTrigger
          className="h-9 w-[160px] rounded-xl"
          aria-label="Report period"
        >
          <CalendarRange className="h-4 w-4 mr-2 text-muted-foreground" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {REPORT_PERIOD_OPTIONS.map(o => (
            <SelectItem
              key={o.value}
              value={o.value}
            >
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
