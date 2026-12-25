import type { SystemInstallationJobDetail } from "@truckmoov/api/auth";
import type {
  LatLng, SitePin,
} from "@truckmoov/app-core/geo/sitePin";
import { useQuery } from "@tanstack/react-query";
import {
  CITIES_BY_STATE, NIGERIAN_STATES, useUpdateSystemInstallationOrder,
} from "@truckmoov/api/auth";
import { isInsideNigeria } from "@truckmoov/app-core/geo/nigeria";
import {
  findSiteStart, isSitePinConfirmed, sitePinKey,
} from "@truckmoov/app-core/geo/sitePin";
import {
  PinMap, SitePinField,
} from "@truckmoov/reusables/components/location/SitePinField";
import {
  Check, Lock, MapPin, Store, TriangleAlert,
} from "lucide-react";
import {
  useId, useState,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";
import { useDebouncedValue } from "@/features/communications/useDebouncedValue";
import { fromApiState } from "@/features/installers/installerOptions";
import { canChangeSite } from "@/features/installers/utils/platformInstallations";

const INSTALLER_NOTICE = "If an installer is assigned, they are told about the change.";

type SiteProps = {
  detail: SystemInstallationJobDetail; contactName: string;
};

/** Where the search puts an address; undefined while it looks, null when it finds nothing. */
function useSiteStart(query: {
  address: string; lga?: string; state: string;
}, enabled: boolean) {
  const {
    address, lga, state,
  } = query;
  const lookup = useQuery({
    queryKey: [
      "site-start",
      address,
      lga,
      state,
    ],
    queryFn: ({ signal }) => findSiteStart(
      {
        address, lga, state,
      },
      signal,
    ),
    enabled: enabled && Boolean(state),
    staleTime: Infinity,
    retry: false,
  });
  return enabled && state && lookup.isPending ? undefined : lookup.data ?? null;
}

function toPoint(position?: {
  latitude: number; longitude: number;
} | null) {
  return position ? {
    lat: position.latitude, lng: position.longitude,
  } : null;
}

/** The job's map pin, and the staff actions on it while work has not started. */
export function InstallationSite({
  detail, contactName,
}: SiteProps) {
  const [
    editing,
    setEditing,
  ] = useState<"pin" | "address" | null>(null);
  const {
    customer, atPickupStore,
  } = detail;
  const point = toPoint(customer.position);
  const editable = canChangeSite(detail.status);
  const actions = editable && (
    <div className="flex flex-wrap gap-2.5">
      <Button
        variant={point ? "outline" : "default"}
        onClick={() => setEditing("pin")}
      >
        <MapPin className="mr-2 h-4 w-4" />
        {point ? "Move the pin" : "Set the pin"}
      </Button>
      {/* The parts are what the form edits; a server that sends only the joined address can't take a change. */}
      {!atPickupStore && customer.addressLine !== undefined && (
        <Button
          variant="outline"
          onClick={() => setEditing("address")}
        >
          Change address
        </Button>
      )}
    </div>
  );

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">Site on the map</p>
      {point
        ? (
            <div className="space-y-3">
              <PinMap
                mode="still"
                point={point}
                label="Map of the site"
                className="h-[220px]"
              />
              {atPickupStore && (
                <p className="flex gap-2.5 text-sm text-muted-foreground">
                  <Store className="mt-0.5 h-4 w-4 shrink-0" />
                  {editable
                    ? "This job happens at the pickup store. Moving the pin changes this job only, not the store."
                    : "This job happens at the pickup store."}
                </p>
              )}
              {actions}
            </div>
          )
        : (
            <div className="space-y-3 rounded-xl border border-dashed p-4">
              <p className="flex items-center gap-2.5 text-sm font-semibold text-warning">
                <TriangleAlert className="h-4 w-4" />
                No map pin
              </p>
              <p className="text-sm text-muted-foreground">
                {atPickupStore
                  ? "This job happens at the pickup store, and the store has no map point yet."
                  : "The installer gets no route to the site, and arrival isn't recorded automatically."}
                {atPickupStore && editable && " Set the pin to show the installer where it is. This changes this job only."}
              </p>
              {actions}
            </div>
          )}
      {!editable && (
        <p className="flex gap-2.5 text-sm text-muted-foreground">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          The pin and address can't be changed once work has started, or after the job is completed or cancelled.
        </p>
      )}
      {editing === "pin" && (
        <SetPinDialog
          detail={detail}
          contactName={contactName}
          onClose={() => setEditing(null)}
        />
      )}
      {editing === "address" && (
        <ChangeAddressDialog
          detail={detail}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function SetPinDialog({
  detail, contactName, onClose,
}: SiteProps & { onClose: () => void }) {
  const { customer } = detail;
  const saved = toPoint(customer.position);
  const start = useSiteStart(
    {
      address: customer.addressLine ?? customer.address, lga: customer.lga ?? customer.city, state: customer.state ?? "",
    },
    !saved,
  );
  const [
    draft,
    setDraft,
  ] = useState<LatLng | null>(null);
  const update = useUpdateSystemInstallationOrder();
  const point = draft ?? saved ?? (start && !start.area ? start.point : null);
  const outside = point !== null && !isInsideNigeria(
    point.lat,
    point.lng,
  );
  const contact = [
    contactName,
    customer.phone,
  ].filter(Boolean).join(", ");

  return (
    <Dialog
      open
      onOpenChange={open => !open && !update.isPending && onClose()}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{saved ? "Move the map pin" : "Set the map pin"}</DialogTitle>
          <DialogDescription>{customer.address}</DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Drag the pin to the site gate, or select the spot on the map.
          {!saved && point && !draft && " It starts where the address search points."}
        </p>
        {!saved && start !== undefined && !point && (
          <p
            role="status"
            className="rounded-xl bg-warning/10 px-3.5 py-3 text-sm text-warning"
          >
            {`We couldn't find this address, so the map shows ${start?.area ?? "Nigeria"}. Zoom in and select the site gate.`}
          </p>
        )}
        {!saved && start === undefined
          ? (
              <div
                role="status"
                aria-label="Loading the map"
                className="h-[320px] animate-pulse rounded-xl bg-muted"
              />
            )
          : (
              <PinMap
                point={point}
                area={start?.point ?? null}
                label="Map of the site"
                className="h-[320px]"
                onChange={setDraft}
              />
            )}
        {outside && (
          <p
            role="alert"
            className="text-sm text-destructive"
          >
            This pin is outside Nigeria. Move it to the site in Nigeria.
          </p>
        )}
        {contact && (
          <p className="rounded-xl bg-muted px-3.5 py-3 text-sm text-muted-foreground">
            {"Not sure of the spot? Ask the site contact: "}
            <strong className="text-foreground">{contact}</strong>
          </p>
        )}
        <p className="text-xs text-muted-foreground">{INSTALLER_NOTICE}</p>
        {update.error && (
          <p
            role="alert"
            className="text-sm text-destructive"
          >
            {update.error.message}
          </p>
        )}
        <DialogFooter>
          <Button
            variant="outline"
            disabled={update.isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            loading={update.isPending}
            disabled={!point || outside || (Boolean(saved) && !draft)}
            onClick={() => point && update.mutate(
              {
                id: detail.id, data: {
                  latitude: point.lat, longitude: point.lng,
                },
              },
              {
                onSuccess: () => {
                  toast.success("Map pin saved");
                  onClose();
                },
              },
            )}
          >
            <Check className="mr-2 h-4 w-4" />
            Save pin
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ChangeAddressDialog({
  detail, onClose,
}: {
  detail: SystemInstallationJobDetail; onClose: () => void;
}) {
  const { customer } = detail;
  const saved = toPoint(customer.position);
  const id = useId();
  const before = {
    addressLine: customer.addressLine ?? "", lga: customer.lga ?? "", city: customer.city ?? "", state: customer.state ?? "",
  };
  const savedKey = sitePinKey(
    before.addressLine,
    before.state,
  );
  const [
    form,
    setForm,
  ] = useState(before);
  // The map follows the address once typing pauses.
  const searched = useDebouncedValue(
    form.addressLine,
    600,
  );
  const [
    pin,
    setPin,
  ] = useState<SitePin | null>(saved && {
    ...saved, key: savedKey,
  });
  const update = useUpdateSystemInstallationOrder();

  const searchedKey = sitePinKey(
    searched,
    form.state,
  );
  // Until the map catches up it still shows the old address's spot, which must not be confirmed.
  const typing = searchedKey !== sitePinKey(
    form.addressLine,
    form.state,
  );
  const atSavedPin = saved !== null && searchedKey === savedKey;
  const found = useSiteStart(
    {
      address: searched, lga: form.lga, state: form.state,
    },
    !atSavedPin && searched.trim().length >= 5,
  );
  const confirmed = pin && isSitePinConfirmed(
    pin,
    form.addressLine,
    form.state,
  ) ? pin : null;
  const address = form.addressLine.trim();
  const complete = address.length >= 5 && form.city.trim().length >= 2 && Boolean(form.state);
  const lgas = CITIES_BY_STATE[form.state] ?? [];
  const pinMoved = confirmed !== null && (confirmed.lat !== saved?.lat || confirmed.lng !== saved?.lng);
  const edited = pinMoved || Object.keys(before).some(name => form[name].trim() !== before[name]);
  const set = (values: Partial<typeof before>) => setForm(current => ({
    ...current, ...values,
  }));

  return (
    <Dialog
      open
      onOpenChange={open => !open && !update.isPending && onClose()}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Change the address</DialogTitle>
          <DialogDescription>{`${detail.jobNumber} · ${customer.customerName}`}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-address`}>Installation Address</Label>
          <Input
            id={`${id}-address`}
            maxLength={200}
            value={form.addressLine}
            onChange={event => set({ addressLine: event.target.value })}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-state`}>State</Label>
            <Select
              value={form.state}
              onValueChange={state => set({
                state, lga: "", city: "",
              })}
            >
              <SelectTrigger id={`${id}-state`}><SelectValue placeholder="Select state" /></SelectTrigger>
              <SelectContent className="max-h-72">
                {NIGERIAN_STATES.map(state => (
                  <SelectItem
                    key={state}
                    value={state}
                  >
                    {fromApiState(state)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-lga`}>LGA</Label>
            <Select
              value={form.lga}
              disabled={!form.state}
              onValueChange={lga => set({ lga })}
            >
              <SelectTrigger id={`${id}-lga`}><SelectValue placeholder="Select LGA" /></SelectTrigger>
              <SelectContent className="max-h-72">
                {lgas.map(lga => (
                  <SelectItem
                    key={lga}
                    value={lga}
                  >
                    {lga}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-city`}>City/Town</Label>
            <Input
              id={`${id}-city`}
              maxLength={80}
              value={form.city}
              onChange={event => set({ city: event.target.value })}
            />
          </div>
        </div>
        {address.length >= 5 && form.state && (
          <SitePinField
            key={typing ? "typing" : searchedKey}
            staff
            start={typing ? undefined : atSavedPin ? { point: saved } : found}
            address={address}
            confirmed={confirmed}
            changed={Boolean(pin) && !confirmed}
            onConfirm={point => setPin({
              ...point, key: sitePinKey(
                form.addressLine,
                form.state,
              ),
            })}
            onUnconfirm={() => setPin(null)}
          />
        )}
        <p className="text-xs text-muted-foreground">{INSTALLER_NOTICE}</p>
        {update.error && (
          <p
            role="alert"
            className="text-sm text-destructive"
          >
            {update.error.message}
          </p>
        )}
        <DialogFooter>
          <Button
            variant="outline"
            disabled={update.isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            loading={update.isPending}
            disabled={!confirmed || !complete || !edited}
            onClick={() => confirmed && update.mutate(
              {
                id: detail.id,
                data: {
                  addressLine: address,
                  lga: form.lga || undefined,
                  city: form.city.trim(),
                  state: form.state,
                  latitude: confirmed.lat,
                  longitude: confirmed.lng,
                },
              },
              {
                onSuccess: () => {
                  toast.success("Address and map pin saved");
                  onClose();
                },
              },
            )}
          >
            Save address and pin
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
