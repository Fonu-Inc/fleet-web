import type { MapLocation } from "@/components/maps/MapLocationInput";
import type { AddressVerification } from "@/features/apply/utils/addressVerification";

import {
  useId,
  useState,
} from "react";
import {
  useFormContext,
  useWatch,
} from "react-hook-form";

import { MapLocationInput } from "@/components/maps/MapLocationInput";
import { Checkbox } from "@/components/shadcn/checkbox";
import { FormField } from "@/components/shadcn/form";
import { Label } from "@/components/shadcn/label";
import {
  isAddressVerified,
  mapPlaceToRegion,
  MAX_ADDRESS_LENGTH,
  regionMismatch,
  regionToPrefill,
} from "@/features/apply/utils/addressVerification";

/** What the address field reads and writes on the surrounding form. */
type AddressFormValues = {
  streetAddress: string;
  addressVerification?: AddressVerification | null;
  state: string;
  /** The LGA the picked address lies in; the geocoder's region maps to an LGA, never a town. */
  lga: string;
};

type AddressFieldProps = {
  label: string;
  placeholder: string;
  className?: string;
  /** Keep an address the lookup doesn't know as it was typed; for forms with a map pin. */
  keepUnknown?: boolean;
  /** Called with the state / city that a pick filled in. */
  onRegionPrefilled?: (region: {
    state?: string;
    city?: string;
  }) => void;
};

/**
 * An address that must be picked from the Nigerian lookup (the Create Job location input),
 * or, while the lookup is down, confirmed by hand. Must sit inside a `<Form>` that has
 * `streetAddress`, `addressVerification`, `state` and `city`.
 */
export function AddressField({
  label,
  placeholder,
  className,
  keepUnknown,
  onRegionPrefilled,
}: AddressFieldProps) {
  const form = useFormContext<AddressFormValues>();
  const confirmId = useId();
  const [
    lookupFailed,
    setLookupFailed,
  ] = useState(false);
  const [
    verification,
    state,
    lga,
  ] = useWatch({
    control: form.control,
    name: [
      "addressVerification",
      "state",
      "lga",
    ],
  });

  function commit(address: string, next: AddressVerification | null) {
    // The verification goes first so the validation of the text sees it.
    form.setValue(
      "addressVerification",
      next,
      { shouldDirty: true },
    );
    form.setValue(
      "streetAddress",
      address,
      {
        shouldDirty: true,
        shouldValidate: true,
      },
    );
  }

  function clearPickedRegion(next: string) {
    // State and City came from the pick and go with it, each only if still the picked value.
    if (verification?.status !== "selected" || isAddressVerified(
      next,
      verification,
    )) {
      return;
    }
    if (verification.state && state === verification.state) {
      form.setValue(
        "state",
        "",
        { shouldDirty: true },
      );
    }
    if (verification.city && lga === verification.city) {
      form.setValue(
        "lga",
        "",
        { shouldDirty: true },
      );
    }
  }

  function handleSelect(location: MapLocation) {
    const address = location.address.slice(
      0,
      MAX_ADDRESS_LENGTH,
    );
    const next: AddressVerification = {
      status: "selected",
      address,
      lat: location.lat,
      lng: location.lng,
      ...mapPlaceToRegion(location.place),
    };
    commit(
      address,
      next,
    );
    const prefill = regionToPrefill(
      next,
      {
        state: form.getValues("state"),
        city: form.getValues("lga") ?? "",
      },
    );
    if (prefill.state) {
      form.setValue(
        "state",
        prefill.state,
        {
          shouldDirty: true,
          shouldValidate: true,
        },
      );
    }
    if (prefill.city) {
      form.setValue(
        "lga",
        prefill.city,
        {
          shouldDirty: true,
          shouldValidate: true,
        },
      );
    }
    if (prefill.state || prefill.city)
      onRegionPrefilled?.(prefill);
  }

  /** The pin on the map says where the site is, so an address the lookup doesn't know is kept as typed. */
  function acceptAsTyped(query: string) {
    if (query.length < 5)
      return;
    form.setValue(
      "addressVerification",
      {
        status: "confirmed",
        address: query.slice(
          0,
          MAX_ADDRESS_LENGTH,
        ),
      },
      { shouldDirty: true },
    );
    form.clearErrors("streetAddress");
  }

  return (
    <FormField
      control={form.control}
      name="streetAddress"
      render={({
        field, fieldState,
      }) => {
        const text = field.value ?? "";
        const verified = isAddressVerified(
          text,
          verification,
        );
        const confirmed = verified && verification?.status === "confirmed";
        const mismatch = verified
          ? regionMismatch(
              verification,
              {
                state,
                city: lga ?? "",
              },
            )
          : null;

        return (
          <div className={className}>
            <MapLocationInput
              embedded
              nigeriaOnly
              label={label}
              required
              placeholder={placeholder}
              text={text}
              value={verification?.status === "selected"
                ? {
                    address: verification.address,
                    lat: verification.lat ?? 0,
                    lng: verification.lng ?? 0,
                  }
                : null}
              error={fieldState.error?.message}
              lookupErrorMessage="Couldn't look up addresses right now"
              onLookupFailedChange={setLookupFailed}
              onNotFound={keepUnknown ? acceptAsTyped : undefined}
              onTextChange={(next) => {
                clearPickedRegion(next);
                field.onChange(next);
              }}
              inputRef={field.ref}
              onBlur={field.onBlur}
              onLocationSelect={handleSelect}
              inputClassName="h-10"
              pinColor="hsl(var(--muted-foreground))"
            />

            {text.trim() && !verified && !fieldState.isDirty && !fieldState.error && !lookupFailed && (
              <p className="mt-1.5 text-sm text-warning">
                This address needs to be verified. Search for it and select it from the suggestions.
              </p>
            )}

            {mismatch && <p className="mt-1.5 text-sm text-warning">{mismatch}</p>}

            {keepUnknown && confirmed && (
              <p className="mt-1.5 text-sm text-muted-foreground">
                {lookupFailed ? "We'll use this address as you typed it." : "Not found in the search. We'll use it as you typed it."}
              </p>
            )}

            {!keepUnknown && (lookupFailed || confirmed) && (
              <div className="mt-2 flex items-start gap-2">
                <Checkbox
                  id={confirmId}
                  checked={confirmed}
                  disabled={text.trim().length < 5}
                  onCheckedChange={(checked) => {
                    const address = text.trim().slice(
                      0,
                      MAX_ADDRESS_LENGTH,
                    );
                    commit(
                      checked === true ? address : text,
                      checked === true
                        ? {
                            status: "confirmed",
                            address,
                          }
                        : null,
                    );
                  }}
                />
                <Label
                  htmlFor={confirmId}
                  className="cursor-pointer text-sm leading-5 text-foreground"
                >
                  I confirm this address is correct
                </Label>
              </div>
            )}
          </div>
        );
      }}
    />
  );
}
