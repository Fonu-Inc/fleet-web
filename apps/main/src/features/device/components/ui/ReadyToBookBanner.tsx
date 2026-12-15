import { useQuery } from "@tanstack/react-query";
import { getDeviceSetupRequestsQueryOptions } from "@truckmoov/api/fleet";
import { CalendarClock } from "lucide-react";
import { useNavigate } from "react-router";
import { Button } from "@/components/shadcn/button";

/** Approved device requests waiting for the customer to choose an installation date. */
export function ReadyToBookBanner() {
  const navigate = useNavigate();
  const ready = (useQuery(getDeviceSetupRequestsQueryOptions()).data?.data ?? [])
    .filter(request => request.status === "ready_for_installation");
  if (!ready.length)
    return null;

  const [first] = ready;
  const title = ready.length === 1
    ? `${first.referenceNumber} is approved. Choose your installation date.`
    : `${ready.length} device requests are approved. Choose installation dates.`;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">
            Your devices are reserved. Pick a date and time slot and we will send an installer.
          </p>
        </div>
      </div>
      <Button
        size="sm"
        onClick={() => navigate(`/devices/requests?request=${encodeURIComponent(first.id)}`)}
      >
        Choose date
      </Button>
    </div>
  );
}
