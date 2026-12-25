"use client";

import type { PickedLocation } from "./AddressLookupInput";
import type { AddressVerification } from "@/features/get-started/utils/addressVerification";
import {
  useId,
  useState,
} from "react";
import {
  useFormContext,
  useWatch,
} from "react-hook-form";
import { AddressLookupInput } from "@/features/get-started/components/AddressLookupInput";
import {
  isAddressVerified,
  mapPlaceToRegion,
  MAX_ADDRESS_LENGTH,
  regionMismatch,
  regionToPrefill,
} from "@/features/get-started/utils/addressVerification";
import { LABEL_CLASS } from "@/features/get-started/utils/getStartedContent";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/shadcn/form";
import { cn } from "@/shared/utils";

/** What the address field reads and writes on the surrounding form. */
type AddressFormValues = {
  streetAddress: string;
  addressVerification?: AddressVerification | null;
  state: string;
  /** The LGA the picked address lies in; the geocoder's region maps to an LGA, never a town. */
  lga: string;
};

/**
 * An address that must be picked from the Nigerian lookup, or, while the lookup is down,
 * confirmed by hand (main app: AddressField). Must sit inside a `<Form>` that has
 * `streetAddress`, `addressVerification`, `state` and `city`.
 */
export function AddressField({
  label,
  placeholder,
  className,
  keepUnknown,
  onRegionPrefilled,
}: {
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
}) {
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

  function handleSelect(location: PickedLocation) {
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
        state: state ?? "",
        city: lga ?? "",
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
                state: state ?? "",
                city: lga ?? "",
              },
            )
          : null;

        return (
          <FormItem className={cn(
            "gap-1.5",
            className,
          )}
          >
            <FormLabel
              className={LABEL_CLASS}
              required
            >
              {label}
            </FormLabel>
            <FormControl>
              <AddressLookupInput
                text={text}
                selectedAddress={verification?.status === "selected" ? verification.address : null}
                placeholder={placeholder}
                onTextChange={(next) => {
                  clearPickedRegion(next);
                  field.onChange(next);
                }}
                onBlur={field.onBlur}
                inputRef={field.ref}
                onSelect={handleSelect}
                onLookupFailedChange={setLookupFailed}
                onNotFound={keepUnknown ? acceptAsTyped : undefined}
              />
            </FormControl>
            <FormMessage className="text-xs" />

            {text.trim() && !verified && !fieldState.isDirty && !fieldState.error && !lookupFailed && (
              <p className="text-xs text-warning">
                This address needs to be verified. Search for it and select it from the suggestions.
              </p>
            )}

            {mismatch && <p className="text-xs text-warning">{mismatch}</p>}

            {keepUnknown && confirmed && (
              <p className="text-xs text-muted-foreground">
                {lookupFailed ? "We'll use this address as you typed it." : "Not found in the search. We'll use it as you typed it."}
              </p>
            )}

            {!keepUnknown && (lookupFailed || confirmed) && (
              <label
                htmlFor={confirmId}
                className="flex cursor-pointer items-start gap-2 text-sm leading-5 text-heading"
              >
                <input
                  id={confirmId}
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-brand-deep"
                  checked={confirmed}
                  disabled={text.trim().length < 5}
                  onChange={(event) => {
                    const address = text.trim().slice(
                      0,
                      MAX_ADDRESS_LENGTH,
                    );
                    commit(
                      event.target.checked ? address : text,
                      event.target.checked
                        ? {
                            status: "confirmed",
                            address,
                          }
                        : null,
                    );
                  }}
                />
                I confirm this address is correct
              </label>
            )}
          </FormItem>
        );
      }}
    />
  );
}
