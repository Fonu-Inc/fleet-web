"use client";

import type { InstallationValues } from "@/features/get-started/schemas/applySchemas";
import { useQuery } from "@tanstack/react-query";
import { isInsideNigeria } from "@truckmoov/app-core/geo/nigeria";
import {
  findSiteStart, isSitePinConfirmed, sitePinKey,
} from "@truckmoov/app-core/geo/sitePin";
import dynamic from "next/dynamic";
import {
  useController, useFormContext, useWatch,
} from "react-hook-form";
import { normalizeState } from "@/features/get-started/schemas/applySchemas";
import { isAddressVerified } from "@/features/get-started/utils/addressVerification";

// Leaflet needs the browser, and only this step needs Leaflet.
const SitePinField = dynamic(
  () => import("@/features/get-started/components/SitePinField").then(module => module.SitePinField),
  { ssr: false },
);

/** The booking's map pin, shown once the address and state are known. Must sit inside the installation `<Form>`. */
export function InstallationPin() {
  const form = useFormContext<InstallationValues>();
  const [
    address,
    verification,
    rawState,
    lga,
  ] = useWatch({
    control: form.control,
    name: [
      "streetAddress",
      "addressVerification",
      "state",
      "lga",
    ],
  });
  const {
    field, fieldState,
  } = useController({
    control: form.control, name: "sitePin",
  });
  const state = normalizeState(rawState ?? "") ?? "";
  const verified = isAddressVerified(
    address ?? "",
    verification,
  );
  const picked = verified && verification?.status === "selected"
    && verification.lat !== undefined && verification.lng !== undefined
    && isInsideNigeria(
      verification.lat,
      verification.lng,
    )
    ? {
        point: {
          lat: verification.lat, lng: verification.lng,
        },
      }
    : null;
  // An address kept as typed was already searched for; one saved earlier has no point yet.
  const search = verification?.status === "confirmed" ? undefined : address;
  const ready = verified && Boolean(state) && (Boolean(picked) || Boolean(lga));
  const lookup = useQuery({
    queryKey: [
      "site-start",
      search,
      lga,
      state,
    ],
    queryFn: ({ signal }) => findSiteStart(
      {
        address: search, lga, state,
      },
      signal,
    ),
    enabled: ready && !picked,
    staleTime: Infinity,
    retry: false,
  });
  if (!ready)
    return null;

  const key = sitePinKey(
    address,
    state,
  );
  const pin = field.value;
  const confirmed = pin && isSitePinConfirmed(
    pin,
    address,
    state,
  ) ? pin : null;
  return (
    <SitePinField
      key={key}
      ref={field.ref}
      start={picked ?? (lookup.isPending ? undefined : lookup.data ?? null)}
      address={address}
      confirmed={confirmed}
      changed={Boolean(pin) && !confirmed}
      error={fieldState.error?.message}
      onConfirm={({
        lat, lng,
      }) => form.setValue(
        "sitePin",
        {
          lat, lng, key,
        },
        {
          shouldDirty: true, shouldValidate: true,
        },
      )}
      onUnconfirm={() => form.setValue(
        "sitePin",
        null,
        { shouldDirty: true },
      )}
    />
  );
}
