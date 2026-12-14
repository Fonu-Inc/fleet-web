import type { DriverTripStop } from "@truckmoov/api/dispatch";
import {
  useMutation, useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  advanceDriverTrip, getDriverTrip,
} from "@truckmoov/api/dispatch";
import {
  CheckCircle2, Loader2, MapPin, Navigation, Package, Phone,
} from "lucide-react";
import { useParams } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";

const STEP_LABEL: Record<string, string> = {
  "en-route": "Start trip",
  "arrived": "I've arrived",
  "loaded": "Loaded",
  "delivered": "Delivered",
};

const STATUS_LABEL: Record<string, string> = {
  "assigned": "Assigned to you",
  "en-route": "On the way",
  "arrived": "Arrived",
  "loaded": "Loaded",
  "delivered": "Delivered",
  "cancelled": "Cancelled",
};

function Stop({
  label, stop,
}: {
  label: string; stop: DriverTripStop;
}) {
  return (
    <div className="flex gap-3 rounded-xl border border-border/60 p-3">
      <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="font-medium break-words">{stop.address}</p>
        {stop.notes && <p className="mt-1 text-sm text-muted-foreground">{stop.notes}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <a
            className="inline-flex items-center gap-1 text-sm text-primary"
            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(stop.address)}`}
            target="_blank"
            rel="noreferrer"
          >
            <Navigation className="h-4 w-4" />
            Directions
          </a>
          {stop.contact_phone && (
            <a
              className="inline-flex items-center gap-1 text-sm text-primary"
              href={`tel:${stop.contact_phone}`}
            >
              <Phone className="h-4 w-4" />
              {stop.contact_name || stop.contact_phone}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

/** `/trip/:token` — the assigned driver moves the trip forward from their phone, no account needed. */
export default function DriverTripPage() {
  const { token = "" } = useParams();
  const client = useQueryClient();
  const trip = useQuery({
    queryKey: [
      "driverTrip",
      token,
    ],
    queryFn: () => getDriverTrip(token),
    retry: false,
  });
  const advance = useMutation({
    mutationFn: (status: string) => advanceDriverTrip({
      token, status,
    }),
    onSuccess: (data) => {
      client.setQueryData(
        [
          "driverTrip",
          token,
        ],
        data,
      );
      toast.success(STATUS_LABEL[data.status] ?? "Updated");
    },
    onError: () => toast.error("Could not update the trip. Pull to refresh and try again."),
  });

  if (trip.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!trip.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 p-6 text-center">
        <Package className="h-10 w-10 text-muted-foreground" />
        <p className="font-semibold">This trip link no longer works</p>
        <p className="text-sm text-muted-foreground">The job may have been reassigned or finished. Ask your dispatcher for a new link.</p>
      </div>
    );
  }

  const t = trip.data;
  return (
    <div className="mx-auto min-h-screen max-w-md space-y-4 p-4 pb-28">
      <div>
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Trip</p>
        <h1 className="font-mono text-xl font-semibold">{t.reference}</h1>
        <p className="mt-1 inline-flex rounded-full border px-2.5 py-0.5 text-sm">{STATUS_LABEL[t.status] ?? t.status}</p>
        {t.cargo && <p className="mt-2 text-sm text-muted-foreground">{t.cargo}</p>}
      </div>
      <Stop
        label="Pickup"
        stop={t.pickup}
      />
      {(t.stops ?? []).map((stop, index) => (
        <Stop
          key={`${stop.address}-${index}`}
          label={`Stop ${index + 1}`}
          stop={stop}
        />
      ))}
      <Stop
        label="Delivery"
        stop={t.dropoff}
      />
      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-background p-4">
        <div className="mx-auto max-w-md">
          {t.next
            ? (
                <Button
                  className="h-12 w-full text-base"
                  disabled={advance.isPending}
                  onClick={() => advance.mutate(t.next!)}
                >
                  {advance.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {STEP_LABEL[t.next] ?? t.next}
                </Button>
              )
            : (
                <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4" />
                  Nothing left to do on this trip.
                </p>
              )}
        </div>
      </div>
    </div>
  );
}
