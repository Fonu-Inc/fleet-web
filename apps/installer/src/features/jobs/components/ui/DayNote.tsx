import type { InstallerJobListItem } from "@truckmoov/api/auth";
import {
  CalendarClock, Check,
} from "lucide-react";
import { dayNote } from "@/features/jobs/utils/dayBookings";
import { cn } from "@/lib/utils";

/** Whether the installer is free on an offer's day. Shows nothing until `booked` is known. */
export function DayNote({
  booked, scheduledAt, zone, short, className,
}: {
  booked: InstallerJobListItem[] | undefined;
  scheduledAt: string;
  zone: string;
  short?: boolean;
  className?: string;
}) {
  if (!booked)
    return null;
  const text = dayNote(
    booked,
    scheduledAt,
    zone,
    short,
  );
  const free = text === "You are free that day";
  const Icon = free ? Check : CalendarClock;
  return (
    <p
      className={cn(
        "flex items-start gap-2 text-sm",
        free && "text-success",
        className,
      )}
    >
      <Icon
        className={cn(
          "mt-0.5 h-4 w-4 shrink-0",
          !free && "text-warning",
        )}
      />
      {text}
    </p>
  );
}
