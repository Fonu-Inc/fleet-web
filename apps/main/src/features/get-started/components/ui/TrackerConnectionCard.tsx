import type { InstallationStatus } from "@truckmoov/api/auth";
import { formatRelative } from "@truckmoov/app-core/utils/time-utils";
import { Radio } from "lucide-react";
import { Link } from "react-router";
import {
  Card, CardContent,
} from "@/components/shadcn/card";
import { cn } from "@/lib/utils";

type Unit = InstallationStatus["assignments"][number];

function statusLine(unit: Unit): string {
  if (!unit.connection)
    return "Waiting for the tracker to connect";
  const last = unit.connection.lastSignalAt ? ` — last signal ${formatRelative(unit.connection.lastSignalAt)}` : "";
  return `${unit.connection.connected ? "Connected" : "Offline"}${last}`;
}

/** Each fitted unit's tracker: whether it is reporting, and when it last did. */
export function TrackerConnectionCard({ units }: { units: Unit[] }) {
  if (units.length === 0)
    return null;
  return (
    <Card className="rounded-2xl border-border/60 shadow-sm">
      <CardContent className="space-y-3 p-5">
        <p className="text-sm font-semibold">Tracker connection</p>
        <ul className="space-y-2">
          {units.map(unit => (
            <li
              key={unit.deviceIndex}
              className="flex items-start gap-3"
            >
              <Radio
                className={cn(
                  "mt-0.5 h-4 w-4 shrink-0",
                  unit.connection?.connected ? "text-success" : "text-muted-foreground",
                )}
              />
              <div className="min-w-0">
                <p className="text-sm font-medium">{unit.vehicleName ?? `Device ${unit.deviceIndex}`}</p>
                <p className="text-xs text-muted-foreground">{statusLine(unit)}</p>
              </div>
            </li>
          ))}
        </ul>
        {units.some(unit => unit.connection?.connected) && (
          <Link
            to="/map"
            className="text-sm font-medium text-primary hover:underline"
          >
            View on map
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
