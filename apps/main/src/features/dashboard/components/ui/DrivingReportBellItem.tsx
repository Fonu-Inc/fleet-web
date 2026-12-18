import {
  useDrivingReportNotifications, useMarkDrivingReportRead,
} from "@truckmoov/api/fleet/driving-report";
import { formatRelative } from "@truckmoov/app-core/utils/time-utils";
import { Lightbulb } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

const RECENT_MS = 8 * 24 * 60 * 60 * 1000;

/** The latest driving insights report in the bell: shown while unread or under eight days old. */
export function DrivingReportBellItem({ onNavigate }: { onNavigate?: () => void }) {
  const inbox = useDrivingReportNotifications(1);
  const markRead = useMarkDrivingReportRead();
  const [openedAt] = useState(() => Date.now());
  const latest = inbox.data?.data?.items[0];
  if (!latest || (latest.readAt && openedAt - Date.parse(latest.createdAt) > RECENT_MS))
    return null;
  const unread = !latest.readAt;
  return (
    <Link
      to={latest.link}
      onClick={() => {
        if (unread)
          markRead.mutate(latest.id);
        onNavigate?.();
      }}
      className="block border-b border-border px-4 py-3 hover:bg-muted/50"
      data-testid="driving-report-bell-item"
    >
      <div className="flex items-center gap-2">
        <Lightbulb className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium text-foreground">{latest.title}</span>
        {unread && (
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-primary"
            aria-label="Unread"
          />
        )}
        <span className="ml-auto shrink-0 text-xs text-muted-foreground">{formatRelative(latest.createdAt)}</span>
      </div>
      <p className="mt-1 text-sm text-foreground">{latest.body}</p>
      <span className="mt-2 inline-block text-xs font-medium text-primary">View your insights</span>
    </Link>
  );
}
