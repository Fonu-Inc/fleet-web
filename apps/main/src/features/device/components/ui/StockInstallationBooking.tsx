import type {
  StockInstallationBatch, StockInstallationSlot,
} from "@truckmoov/api/auth/device-stock";
import {
  useMutation, useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  bookStockInstallation, getStockInstallations, getStockInstallationSlots,
} from "@truckmoov/api/auth/device-stock";
import { formatWithPattern } from "@truckmoov/app-core/utils/time-utils";
import { CalendarCheck } from "lucide-react";
import {
  useId, useState,
} from "react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Progress } from "@/components/shadcn/progress";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Textarea } from "@/components/shadcn/textarea";
import { useIsOwnerOperatorAccount } from "@/features/auth/hooks/useOrganizationType";
import { useAuthStore } from "@/features/auth/stores/authStore";

const slotLabels: Record<StockInstallationSlot, string> = {
  morning: "Morning (8 am to noon)",
  afternoon: "Afternoon (noon to 5 pm)",
};

function scrollIntoViewOnce(node: HTMLElement | null) {
  if (node && !node.dataset.scrolled) {
    node.dataset.scrolled = "1";
    requestAnimationFrame(() => node.scrollIntoView({
      block: "start", behavior: "smooth",
    }));
  }
}

type InstallationVehicles = Awaited<ReturnType<typeof getStockInstallations>>["vehicles"];

/** The design app's "Schedule Your Installation" form for one batch of devices. */
function BookBatch({
  requestId, batch, vehicles, location, preferredVehicleId, preferredDate,
}: {
  requestId: string;
  batch: StockInstallationBatch;
  vehicles: InstallationVehicles;
  location: string | null;
  preferredVehicleId: string | null;
  preferredDate: string | null;
}) {
  const individual = useIsOwnerOperatorAccount();
  const id = useId();
  const queryClient = useQueryClient();
  const [
    date,
    setDate,
  ] = useState("");
  const [
    slot,
    setSlot,
  ] = useState<StockInstallationSlot>();
  const [
    vehicleIds,
    setVehicleIds,
  ] = useState(() => preferredVehicleId && vehicles.some(v => v.id === preferredVehicleId) ? [preferredVehicleId] : []);
  const [
    contactName,
    setContactName,
  ] = useState("");
  const [
    contactPhone,
    setContactPhone,
  ] = useState("");
  const accountEmail = useAuthStore(s => s.user?.email) ?? "";
  const [
    contactEmail,
    setContactEmail,
  ] = useState(accountEmail);
  const [
    notes,
    setNotes,
  ] = useState("");
  const slots = useQuery({
    queryKey: [
      "stock-installation-slots",
      requestId,
      batch.offerId,
      date,
    ],
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
    queryFn: () => getStockInstallationSlots(
      requestId,
      date,
      batch.offerId,
    ),
    retry: false,
  });
  const booking = useMutation({
    mutationFn: () => bookStockInstallation(
      requestId,
      {
        offerId: batch.offerId, date, timeSlot: slot!, vehicleIds, contactName, contactPhone, contactEmail: contactEmail.trim() || undefined, notes: notes.trim() || undefined,
      },
    ),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({
        queryKey: [
          "stock-installation",
          requestId,
        ],
      }),
      queryClient.invalidateQueries({
        queryKey: [
          "fleet",
          "deviceSetupRequests",
        ],
      }),
      queryClient.invalidateQueries({
        queryKey: [
          "stock-installation-slots",
          requestId,
        ],
      }),
    ]),
    onError: () => slots.refetch(),
  });
  const assigned = vehicleIds.length;

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (slot && slots.data?.includes(slot) && vehicleIds.length === batch.quantity)
          booking.mutate();
      }}
    >
      <div className="space-y-3 rounded-xl border border-border/60 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-base font-semibold">Devices you requested</p>
            <p className="text-sm text-muted-foreground">Each device goes on its own vehicle, a vehicle can only be picked once.</p>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">
              {assigned}
              {" of "}
              {batch.quantity}
              {" devices assigned"}
            </span>
            <Badge
              variant="secondary"
              className="rounded-full"
            >
              {Math.max(
                0,
                vehicles.length - assigned,
              )}
              {" vehicles left"}
            </Badge>
          </div>
          <Progress
            value={batch.quantity ? assigned / batch.quantity * 100 : 0}
            className="h-2"
          />
        </div>
        {batch.quantity > vehicles.length && (
          <p className="rounded-xl border border-border/60 bg-muted/30 p-3 text-xs text-muted-foreground">
            {`You requested ${batch.quantity} devices but only ${vehicles.length} vehicles are ${individual ? "on your account" : "in your fleet"}. Add more vehicles to fit every device.`}
          </p>
        )}
        {/* ponytail: the design assigns a vehicle per device (with its IMEI and SIM carrier) and offers
            Auto-assign, Clear all, search and "Unassigned only". The installations API returns only the
            batch quantity, no per-device IMEIs, so the tenant ticks one vehicle per device instead. */}
        <fieldset className="max-h-[360px] space-y-2 overflow-y-auto pr-1 text-sm">
          <legend className="sr-only">Vehicles</legend>
          {vehicles.map(vehicle => (
            <label
              key={vehicle.id}
              className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/20 p-3"
            >
              <input
                type="checkbox"
                checked={vehicleIds.includes(vehicle.id)}
                disabled={!vehicleIds.includes(vehicle.id) && vehicleIds.length >= batch.quantity}
                onChange={event => setVehicleIds(ids => event.target.checked ? [
                  ...ids,
                  vehicle.id,
                ] : ids.filter(v => v !== vehicle.id))}
              />
              {`${vehicle.registrationNumber}, ${vehicle.make} ${vehicle.model}`}
            </label>
          ))}
        </fieldset>
      </div>
      <div className="space-y-1.5">
        <Label>Installation Address</Label>
        {/* ponytail: the booking API takes no installation address (street, area, state, city); the
            installation happens at the request's pickup point, shown here. */}
        <p className="text-sm text-muted-foreground">{location ?? "-"}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-date`}>Preferred Date</Label>
          <Input
            id={`${id}-date`}
            type="date"
            value={date}
            required
            onChange={(event) => {
              setDate(event.target.value);
              setSlot(undefined);
            }}
          />
          {preferredDate && (
            <p className="text-xs text-muted-foreground">
              {`Originally requested: ${formatWithPattern(
                preferredDate,
                "MMM d, yyyy",
              )}`}
            </p>
          )}
        </div>
        {/* The design takes a free time; the API books one of the installers' open slots for the day. */}
        <fieldset className="space-y-1.5 text-sm">
          <legend className="text-sm font-medium leading-none">Preferred Time</legend>
          {!date && <p className="pt-2 text-muted-foreground">Pick a date to see the available times.</p>}
          {date && slots.isFetching && (
            <div
              role="status"
              aria-label="Loading available times"
              className="space-y-2 pt-2"
            >
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-5 w-52" />
            </div>
          )}
          {slots.isError && (
            <p
              role="alert"
              className="pt-2 text-destructive"
            >
              {slots.error.message}
            </p>
          )}
          {!slots.isFetching && slots.data?.length === 0 && (
            <p
              role="status"
              className="pt-2"
            >
              No installer is available that day. Try another date.
            </p>
          )}
          {!slots.isFetching && slots.data?.map(time => (
            <label
              key={time}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="radio"
                name={`slot-${batch.offerId}`}
                checked={slot === time}
                onChange={() => setSlot(time)}
                required
              />
              {slotLabels[time]}
            </label>
          ))}
        </fieldset>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-name`}>Site Contact Name</Label>
          <Input
            id={`${id}-name`}
            value={contactName}
            onChange={event => setContactName(event.target.value)}
            maxLength={80}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-phone`}>Phone Number</Label>
          <Input
            id={`${id}-phone`}
            type="tel"
            value={contactPhone}
            onChange={event => setContactPhone(event.target.value)}
            placeholder="+234 ..."
            pattern="[+]?[0-9]{7,18}"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-email`}>Email Address (optional)</Label>
          <Input
            id={`${id}-email`}
            type="email"
            value={contactEmail}
            onChange={event => setContactEmail(event.target.value)}
            maxLength={254}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-notes`}>Installation Notes (Optional)</Label>
        <Textarea
          id={`${id}-notes`}
          rows={3}
          placeholder="Add any important information the installer should know."
          value={notes}
          onChange={event => setNotes(event.target.value)}
          maxLength={1000}
        />
      </div>
      {booking.isError && (
        <p
          role="alert"
          className="text-sm text-destructive"
        >
          {booking.error.message}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        disabled={booking.isPending || !slot || !slots.data?.includes(slot) || vehicleIds.length !== batch.quantity}
      >
        <CalendarCheck className="mr-2 h-4 w-4" />
        {booking.isPending ? "Booking…" : "Confirm Installation Appointment"}
      </Button>
    </form>
  );
}

/**
 * The installation step of a device request. Devices are covered by the subscription
 * (design app, 10 Dec 2026), so there is no payment step here: the tenant books each
 * ready batch, then follows the booking.
 */
export function StockInstallationBooking({
  requestId, focus, ready,
}: {
  requestId: string; focus?: boolean; ready?: boolean;
}) {
  const installations = useQuery({
    queryKey: [
      "stock-installation",
      requestId,
    ],
    queryFn: () => getStockInstallations(requestId),
    refetchInterval: 15_000,
  });
  const data = installations.data;

  return (
    <>
      {installations.isError && (
        <p
          role="alert"
          className="text-sm text-destructive"
        >
          Could not load the installation details. Reopen the request to try again.
        </p>
      )}
      {ready && data && !data.batches.length && (
        <p className="rounded-xl border border-border/60 p-4 text-sm text-muted-foreground">
          No devices have been set aside for this request yet, so there is no installation to book. Contact support if this request should be ready.
        </p>
      )}
      {data?.batches.map(batch => !batch.booking && batch.canBook
        ? (
            <section
              key={batch.offerId}
              ref={focus ? scrollIntoViewOnce : undefined}
              className="space-y-5 rounded-xl border border-border/60 p-4"
            >
              <div>
                <p className="text-base font-semibold">Schedule Your Installation</p>
                <p className="mt-1 text-sm text-muted-foreground">Assign each device you requested to a vehicle, then choose a convenient location, date and time.</p>
              </div>
              <BookBatch
                requestId={requestId}
                batch={batch}
                vehicles={data.vehicles}
                location={data.location}
                preferredVehicleId={data.preferredVehicleId}
                preferredDate={data.preferredDate}
              />
            </section>
          )
        : (
            <section
              key={batch.offerId}
              className="space-y-2 rounded-xl border border-border/60 p-4"
            >
              <h3 className="text-sm font-semibold">
                {`Installation: ${batch.quantity} × ${batch.manufacturer} ${batch.model}`}
              </h3>
              {data.location && <p className="text-sm text-muted-foreground">{data.location}</p>}
              {batch.booking
                ? (
                    <>
                      <p className="text-sm">
                        {formatWithPattern(
                          batch.booking.date,
                          "MMM d, yyyy",
                        )}
                        {batch.booking.timeSlot && ` · ${slotLabels[batch.booking.timeSlot]}`}
                      </p>
                      <p
                        role="status"
                        className="text-sm"
                      >
                        {batch.booking.status === "unassigned" ? "Slot requested. Waiting for an installer."
                          : batch.booking.status === "assigned" ? "Installer assigned. Awaiting their acceptance."
                            : batch.booking.status.replace(
                                /_/g,
                                " ",
                              )}
                      </p>
                    </>
                  )
                : (
                    <p className="text-sm text-muted-foreground">
                      {data.location
                        ? "Your devices are being prepared. You can schedule the installation once they are ready."
                        : "This request has no active pickup point. Contact support to update it."}
                    </p>
                  )}
            </section>
          ))}
    </>
  );
}
