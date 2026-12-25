import type { InstallerJobDetail } from "@truckmoov/api/auth";
import type { LucideIcon } from "lucide-react";
import { useInstallerJobRoute } from "@truckmoov/api/auth";
import { decodePolyline } from "@truckmoov/app-core/geo/polyline";
import {
  formatHumanDuration, formatTime12InTimezone,
} from "@truckmoov/app-core/utils/time-utils";
import {
  ArrowUp, CornerUpLeft, CornerUpRight, MapPin, Merge, MoveUpLeft, MoveUpRight, Navigation, RotateCw, Undo2,
} from "lucide-react";
import {
  useMemo, useState,
} from "react";
import { Button } from "@/components/shadcn/button";
import { JobSiteMap } from "@/features/jobs/components/ui/JobSiteMap";
import { useStartOnArrival } from "@/features/jobs/hooks/useStartOnArrival";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";

const FIRST_TURNS = 6;

/** By the route engine's (Valhalla) maneuver number; anything else is straight on. */
const TURN_ICONS: Record<number, LucideIcon> = {
  4: MapPin,
  5: MapPin,
  6: MapPin,
  9: MoveUpRight,
  10: CornerUpRight,
  11: CornerUpRight,
  12: Undo2,
  13: Undo2,
  14: CornerUpLeft,
  15: CornerUpLeft,
  16: MoveUpLeft,
  18: MoveUpRight,
  19: MoveUpLeft,
  20: MoveUpRight,
  21: MoveUpLeft,
  23: MoveUpRight,
  24: MoveUpLeft,
  25: Merge,
  26: RotateCw,
  27: RotateCw,
  37: Merge,
  38: Merge,
};

const LOCATION_REFUSED = "Your browser isn't sharing your location, so the route is left out. Allow location for this site, then try again.";
const LOCATION_NOT_FOUND = "Your location could not be found, so the route is left out. Try again shortly.";
const NOT_ON_MAP = "This site has no position on the map yet, so there is no route to show. Use the address above.";
const NO_ROUTE = "No road route from where you are to this site was found. Use the address above.";
const UNAVAILABLE = "The route can't be shown right now. Try again shortly.";

function formatRoadDistance(meters: number) {
  // Rounded first, so 996 m reads "1 km" and never "1000 m".
  const rounded = Math.round(meters / 10) * 10;
  if (rounded < 1000)
    return `${rounded || Math.round(meters)} m`;
  return `${Number((meters / 1000).toFixed(meters < 10_000 ? 1 : 0))} km`;
}

function currentPosition() {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      resolve,
      reject,
      {
        enableHighAccuracy: true, timeout: 15_000,
      },
    );
  });
}

/**
 * The way to an accepted job, as a snapshot for planning. The browser is asked for a location only on
 * the button press, and it goes only into that request. Once the installer is on the way, the page
 * also notices the arrival and starts the fitting.
 */
export function GettingThereCard({
  job, zone, refreshing,
}: {
  job: InstallerJobDetail;
  zone: string;
  /** The job is being read again, so its status may be about to change. */
  refreshing: boolean;
}) {
  const {
    address, position,
  } = job.customer;
  const routeRequest = useInstallerJobRoute();
  const [
    locating,
    setLocating,
  ] = useState(false);
  const [
    locationProblem,
    setLocationProblem,
  ] = useState<string | null>(null);
  const [
    located,
    setLocated,
  ] = useState(false);
  const [
    allTurns,
    setAllTurns,
  ] = useState(false);

  const route = routeRequest.data?.data;
  const line = useMemo(
    () => route && decodePolyline(route.shape),
    [route],
  );

  const arrival = useStartOnArrival({
    job, line, located,
  });

  async function showRoute() {
    setLocationProblem(null);
    routeRequest.reset();
    setLocating(true);
    try {
      const { coords } = await currentPosition();
      setLocated(true);
      routeRequest.mutate({
        jobId: job.id,
        data: {
          latitude: coords.latitude, longitude: coords.longitude,
        },
      });
    }
    catch (error) {
      setLocationProblem((error as GeolocationPositionError).code === 1 ? LOCATION_REFUSED : LOCATION_NOT_FOUND);
    }
    finally {
      setLocating(false);
    }
  }

  const code = routeRequest.error?.code;
  const notOnMap = !position || code === "job_position_missing";
  const problem = notOnMap
    ? NOT_ON_MAP
    : locationProblem
      ?? (code === "no_route" ? NO_ROUTE : routeRequest.error && (routeRequest.error.statusCode === 429 ? routeRequest.error.message : UNAVAILABLE));

  let arrivalText: string | null = null;
  if (arrival.startedAt) {
    arrivalText = `You have arrived. Fitting started at ${formatTime12InTimezone(
      arrival.startedAt,
      zone,
    )}.`;
  }
  else if (arrival.error && !refreshing) {
    arrivalText = job.status === "in_progress"
      ? "You have arrived. The fitting has already started."
      : `You have arrived, but the fitting did not start. ${arrival.error.statusCode === 409 ? arrival.error.message : "Check your connection"}. Use Start Installation to try again.`;
  }
  else if (arrival.watching) {
    arrivalText = "When you arrive, the fitting starts by itself. This only works while this page is open and your screen is on; otherwise use Start Installation.";
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Getting There</CardTitle>
      </CardHeader>
      <CardContent className={position ? "grid gap-6 lg:grid-cols-[3fr_2fr]" : undefined}>
        {position && (
          <JobSiteMap
            site={position}
            line={line}
            className={route ? "h-72 sm:h-[420px]" : "h-64"}
          />
        )}
        <div className="min-w-0 space-y-4 text-sm">
          {route
            ? (
                <>
                  <div>
                    <p className="text-muted-foreground">
                      <span className="text-2xl font-bold text-foreground">
                        {formatHumanDuration(Math.max(
                          60,
                          route.durationSeconds,
                        ))}
                      </span>
                      {` ${formatRoadDistance(route.distanceKm * 1000)}`}
                    </p>
                    <p className="text-muted-foreground">From where you are now, without traffic</p>
                  </div>
                  <div>
                    <ol className="divide-y border-b">
                      {(allTurns ? route.turns : route.turns.slice(
                        0,
                        FIRST_TURNS,
                      )).map((turn, index) => {
                        const Icon = TURN_ICONS[turn.type] ?? ArrowUp;
                        return (
                          <li
                            // A route repeats the same turn, and the list never reorders.
                            // eslint-disable-next-line react/no-array-index-key
                            key={index}
                            className="flex items-center gap-3 py-3"
                          >
                            <Icon
                              className="h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1">
                              {turn.text.replace(
                                /\.$/,
                                "",
                              )}
                            </span>
                            {turn.distanceMeters > 0 && <span className="shrink-0 text-muted-foreground">{formatRoadDistance(turn.distanceMeters)}</span>}
                          </li>
                        );
                      })}
                    </ol>
                    {route.turns.length > FIRST_TURNS && (
                      <Button
                        variant="link"
                        className="mt-1 px-0"
                        aria-expanded={allTurns}
                        onClick={() => setAllTurns(!allTurns)}
                      >
                        {allTurns ? "Show fewer turns" : "Show all turns"}
                      </Button>
                    )}
                  </div>
                </>
              )
            : (
                <>
                  <div className="space-y-1">
                    <p className="text-base font-semibold">{address}</p>
                    {!problem && <p className="text-muted-foreground">See the way there from where you are. Your browser will ask to share your location. We never save it.</p>}
                    {problem && (
                      <p
                        role="status"
                        className="text-muted-foreground"
                      >
                        {problem}
                      </p>
                    )}
                  </div>
                  {!notOnMap && code !== "no_route" && (
                    <Button
                      className="gap-2"
                      loading={locating || routeRequest.isPending}
                      onClick={showRoute}
                    >
                      <Navigation className="h-4 w-4" />
                      {problem ? "Try again" : "Show the route"}
                    </Button>
                  )}
                </>
              )}
          <p
            role="status"
            className={arrival.startedAt || arrival.error ? "font-medium" : "text-muted-foreground"}
          >
            {arrivalText}
          </p>
          <p className="text-muted-foreground">To be guided while you drive, open this job in the FleetPro Installer app.</p>
        </div>
      </CardContent>
    </Card>
  );
}
