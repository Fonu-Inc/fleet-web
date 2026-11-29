import type {
  StockInstallationBatch, StockInstallationSlot,
} from "@truckmoov/api/auth/device-stock";
import {
  useMutation, useQuery, useQueryClient,
} from "@tanstack/react-query";
import {
  bookStockInstallation, getStockInstallations, getStockInstallationSlots, getTenantStockPaymentOffers,
} from "@truckmoov/api/auth/device-stock";
import { formatWithPattern } from "@truckmoov/app-core/utils/time-utils";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";

const slotLabels: Record<StockInstallationSlot, string> = {
  morning: "Morning (8 am to noon)",
  afternoon: "Afternoon (noon to 5 pm)",
};

function BookBatch({
  requestId, batch, vehicles, preferredVehicleId, preferredDate,
}: {
  requestId: string;
  batch: StockInstallationBatch;
  vehicles: Awaited<ReturnType<typeof getStockInstallations>>["vehicles"];
  preferredVehicleId: string | null;
  preferredDate: string | null;
}) {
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
  const slots = useQuery({
    queryKey: [
      "stock-installation-slots",
      requestId,
      date,
    ],
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
    queryFn: () => getStockInstallationSlots(
      requestId,
      date,
    ),
    retry: false,
  });
  const booking = useMutation({
    mutationFn: () => bookStockInstallation(
      requestId,
      {
        offerId: batch.offerId, date, timeSlot: slot!, vehicleIds, contactName, contactPhone,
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

  if (vehicles.length < batch.quantity) {
    return (
      <p className="text-sm text-muted-foreground">
        Add one eligible fleet vehicle per paid device before booking. Available vehicles:
        {vehicles.length}
        {" "}
        of
        {batch.quantity}
        {" "}
        needed.
      </p>
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (slot && slots.data?.includes(slot) && vehicleIds.length === batch.quantity)
          booking.mutate();
      }}
    >
      <label className="block space-y-1 text-sm">
        <span>Installation date (Lagos time)</span>
        <Input
          type="date"
          value={date}
          required
          onChange={(event) => {
            setDate(event.target.value);
            setSlot(undefined);
          }}
        />
      </label>
      {preferredDate && (
        <p className="text-sm text-muted-foreground">
          Originally requested:
          {formatWithPattern(
            preferredDate,
            "MMM d, yyyy",
          )}
        </p>
      )}
      {date && slots.isFetching && (
        <p
          role="status"
          className="text-sm"
        >
          Checking available times…
        </p>
      )}
      {slots.isError && (
        <p
          role="alert"
          className="text-sm text-destructive"
        >
          {slots.error.message}
        </p>
      )}
      {slots.data?.length === 0 && (
        <p
          role="status"
          className="text-sm"
        >
          No installer is available that day. Try another date.
        </p>
      )}
      {!!slots.data?.length && (
        <fieldset className="space-y-1 text-sm">
          <legend>Available times</legend>
          {slots.data.map(time => (
            <label
              key={time}
              className="flex items-center gap-2"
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
      )}
      <fieldset className="space-y-1 text-sm">
        <legend>
          Vehicles (
          {vehicleIds.length}
          /
          {batch.quantity}
          )
        </legend>
        <div className="max-h-32 space-y-1 overflow-y-auto">
          {vehicles.map(vehicle => (
            <label
              key={vehicle.id}
              className="flex items-center gap-2"
            >
              <input
                type="checkbox"
                checked={vehicleIds.includes(vehicle.id)}
                disabled={!vehicleIds.includes(vehicle.id) && vehicleIds.length >= batch.quantity}
                onChange={event => setVehicleIds(ids => event.target.checked ? [
                  ...ids,
                  vehicle.id,
                ] : ids.filter(id => id !== vehicle.id))}
              />
              {vehicle.registrationNumber}
              {" "}
              ·
              {vehicle.make}
              {" "}
              {vehicle.model}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block space-y-1 text-sm">
        <span>Site contact name</span>
        <Input
          value={contactName}
          onChange={event => setContactName(event.target.value)}
          maxLength={80}
          required
        />
      </label>
      <label className="block space-y-1 text-sm">
        <span>Site contact phone</span>
        <Input
          type="tel"
          value={contactPhone}
          onChange={event => setContactPhone(event.target.value)}
          pattern="[+]?[0-9]{7,18}"
          required
        />
      </label>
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
        disabled={booking.isPending || !slot || !slots.data?.includes(slot) || vehicleIds.length !== batch.quantity}
      >
        {booking.isPending ? "Booking…" : "Confirm installation slot"}
      </Button>
    </form>
  );
}

export function StockInstallationBooking({ requestId }: { requestId: string }) {
  const [
    selected,
    setSelected,
  ] = useState<string>();
  const offers = useQuery({
    queryKey: [
      "tenant-stock-payment-offers",
      requestId,
    ],
    queryFn: () => getTenantStockPaymentOffers(requestId),
    refetchInterval: 15_000,
  });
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
      {offers.data?.map(offer => (
        <Button
          key={offer.id}
          asChild
          variant="outline"
        >
          <Link to={offer.path}>
            Review and pay:
            {offer.quantity}
            {" "}
            ×
            {offer.manufacturer}
            {" "}
            {offer.model}
          </Link>
        </Button>
      ))}
      {(offers.isError || installations.isError) && (
        <p
          role="alert"
          className="text-sm text-destructive"
        >
          Could not load payment or installation details. Reopen the request to try again.
        </p>
      )}
      {data?.batches.map(batch => (
        <section
          key={batch.offerId}
          className="space-y-2 rounded-xl border border-border/60 p-4"
        >
          <h3 className="text-sm font-semibold">
            Installation:
            {batch.quantity}
            {" "}
            ×
            {batch.manufacturer}
            {" "}
            {batch.model}
          </h3>
          {data.location && <p className="text-sm text-muted-foreground">{data.location}</p>}
          {batch.booking ? (
            <>
              <p className="text-sm">
                {formatWithPattern(
                  batch.booking.date,
                  "MMM d, yyyy",
                )}
                {" "}
                ·
                {batch.booking.timeSlot && slotLabels[batch.booking.timeSlot]}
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
          ) : batch.canBook ? (
            selected === batch.offerId ? (
              <BookBatch
                key={batch.offerId}
                requestId={requestId}
                batch={batch}
                vehicles={data.vehicles}
                preferredVehicleId={data.preferredVehicleId}
                preferredDate={data.preferredDate}
              />
            )
              : (
                  <Button
                    variant="outline"
                    onClick={() => setSelected(batch.offerId)}
                  >
                    Schedule installation
                  </Button>
                )
          ) : (
            <p className="text-sm text-muted-foreground">
              {data.location
                ? "Payment confirmed. Your devices are being prepared for booking."
                : "This request has no active pickup point. Contact support to update it."}
            </p>
          )}
        </section>
      ))}
    </>
  );
}
