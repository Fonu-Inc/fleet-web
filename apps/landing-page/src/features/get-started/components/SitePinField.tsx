"use client";

import type { PinMapMode } from "@truckmoov/app-core/geo/pinMap";
import type {
  LatLng, SiteStart,
} from "@truckmoov/app-core/geo/sitePin";
import type { Ref } from "react";
import { isInsideNigeria } from "@truckmoov/app-core/geo/nigeria";
import {
  createPinMap, pinSvg, smallScreen,
} from "@truckmoov/app-core/geo/pinMap";
import { PIN_OUTSIDE_NIGERIA } from "@truckmoov/app-core/geo/sitePin";
import {
  Check, MapPin, TriangleAlert,
} from "lucide-react";
import {
  useEffect, useRef, useState, useSyncExternalStore,
} from "react";
import {
  PRIMARY_BUTTON_CLASS, SECONDARY_BUTTON_CLASS,
} from "@/features/get-started/utils/getStartedContent";
import {
  Dialog, DialogContent, DialogTitle,
} from "@/shared/components/shadcn/dialog";
import { env } from "@/shared/env/env";
import { cn } from "@/shared/utils";

const MAP_TILES_LIGHT = `${env.NEXT_PUBLIC_BACKEND_URL.replace(
  /\/+$/,
  "",
)}/maps/styles/light/{z}/{x}/{y}{r}.png`;
const MAP_ATTRIBUTION = "© <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>";

/** The map with one pin on it. See `createPinMap` for the modes. */
export function PinMap({
  mode = "drag", point, area = null, done = false, onChange, label, className,
}: {
  mode?: PinMapMode;
  point: LatLng | null;
  /** Shown while there is no pin. */
  area?: LatLng | null;
  done?: boolean;
  onChange?: (point: LatLng, close: boolean) => void;
  label: string;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<ReturnType<typeof createPinMap> | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(
    () => {
      if (!containerRef.current)
        return;
      const created = createPinMap(
        containerRef.current,
        {
          tiles: MAP_TILES_LIGHT,
          attribution: MAP_ATTRIBUTION,
          mode,
          onChange: (next, close) => onChangeRef.current?.(
            next,
            close,
          ),
        },
      );
      mapRef.current = created;
      return () => {
        created.destroy();
        mapRef.current = null;
      };
    },
    [mode],
  );
  useEffect(
    () => {
      mapRef.current?.show(
        point,
        area,
        done,
      );
    },
    [
      mode,
      point,
      area,
      done,
    ],
  );

  return (
    <div
      role="region"
      aria-label={label}
      // Leaflet's layers use z-indexes up to 1000; isolate keeps them under the header and dialogs.
      className={cn(
        "relative isolate w-full overflow-hidden rounded-xl border bg-muted",
        className,
      )}
    >
      <div
        ref={containerRef}
        className="absolute inset-0"
      />
      {mode === "center" && (
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 z-[1000] -ml-5 -mt-[49px]"
          // eslint-disable-next-line react/dom-no-dangerously-set-innerhtml -- our own static SVG
          dangerouslySetInnerHTML={{ __html: pinSvg() }}
        />
      )}
    </div>
  );
}

/** Phones: the map moves under a fixed pin, on the whole screen. */
function FullScreenPin({
  from, area, address, gate, onUse, onClose,
}: {
  from: LatLng | null;
  area: LatLng | null;
  address: string;
  gate: string;
  onUse: (point: LatLng) => void;
  onClose: () => void;
}) {
  const [
    at,
    setAt,
  ] = useState<{
    point: LatLng; close: boolean;
  } | null>(null);
  const outside = at !== null && !isInsideNigeria(
    at.point.lat,
    at.point.lng,
  );
  return (
    <Dialog
      open
      onOpenChange={open => !open && onClose()}
    >
      <DialogContent className="flex h-dvh max-h-none w-full max-w-none flex-col gap-0 rounded-none border-0 p-0 sm:max-w-none sm:rounded-none">
        <DialogTitle className="px-5 py-4 text-left text-lg">Move the pin</DialogTitle>
        <div className="relative min-h-0 flex-1">
          <PinMap
            mode="center"
            point={from}
            area={area}
            label="Full screen map"
            className="h-full rounded-none border-0"
            onChange={(point, close) => setAt({
              point, close,
            })}
          />
          <p className="absolute left-3 right-[72px] top-3 rounded-xl bg-white px-3.5 py-3 text-sm text-neutral-900 shadow-md">
            {at && !at.close ? `Zoom in, then move the map until the pin is on ${gate}.` : `Move the map until the pin is on ${gate}.`}
          </p>
        </div>
        <div className="space-y-2.5 px-5 py-4">
          <p className="text-sm text-muted-foreground">{address}</p>
          {outside && <Message tone="error">{PIN_OUTSIDE_NIGERIA}</Message>}
          <button
            type="button"
            className={PRIMARY_BUTTON_CLASS}
            disabled={!at?.close || outside}
            onClick={() => at && onUse(at.point)}
          >
            <Check className="size-4" />
            Use this spot
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Message({
  tone, children,
}: {
  tone: "error" | "warning"; children: string;
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm",
        tone === "error" ? "bg-destructive/10 text-destructive" : "bg-warning-soft text-warning",
      )}
    >
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/**
 * The site's pin, which a person must confirm: address search can be streets away from the
 * gate, so its result is only where the pin starts. Give it a `key` of the address, so a new
 * address starts again from its own point.
 *
 * Copy of packages/reusables/src/components/location/SitePinField.tsx; keep the two in step.
 */
export function SitePinField({
  ref, start, address, confirmed, changed, staff, error, onConfirm, onUnconfirm,
}: {
  ref?: Ref<HTMLDivElement>;
  /** undefined while it is being looked up, null when nothing was found. */
  start: SiteStart | null | undefined;
  address: string;
  confirmed: LatLng | null;
  /** The address changed after a pin was confirmed. */
  changed?: boolean;
  /** Worded for our staff, who set another person's pin. */
  staff?: boolean;
  error?: string;
  onConfirm: (point: LatLng) => void;
  onUnconfirm: () => void;
}) {
  const small = useSyncExternalStore(
    smallScreen.subscribe,
    smallScreen.matches,
    () => false,
  );
  const [
    draft,
    setDraft,
  ] = useState<LatLng | null>(null);
  const [
    fullScreen,
    setFullScreen,
  ] = useState(false);
  const found = start && !start.area ? start.point : null;
  const point = confirmed ?? draft ?? found;
  const outside = point !== null && !isInsideNigeria(
    point.lat,
    point.lng,
  );
  const missing = start !== undefined && !found;
  const gate = staff ? "the site gate" : "your gate";

  function move(next: LatLng) {
    setDraft(next);
    if (confirmed)
      onUnconfirm();
  }

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="space-y-3 outline-none"
    >
      <div className="space-y-1">
        <h4 className="text-base leading-5 font-semibold text-heading">
          {confirmed ? "Site on the map" : changed ? "Check the pin again" : missing ? "Place the pin" : "Check the pin"}
        </h4>
        {!confirmed && !changed && (
          <p className="text-sm text-muted-foreground">
            {small
              ? `The installer is guided to this pin.${missing ? "" : " Address search can be a few streets off."}`
              : missing
                ? `Select ${gate} on the map. The installer is guided to this pin.`
                : `Drag the pin to ${gate}, or select the spot on the map. The installer is guided to this pin. Address search can be a few streets off, so please check it.`}
          </p>
        )}
      </div>
      {!confirmed && changed && (
        <Message tone="warning">
          {missing ? "You changed the address. Place the pin and confirm again." : "You changed the address, so the pin has moved. Check it and confirm again."}
        </Message>
      )}
      {!confirmed && missing && !draft && (
        <Message tone="warning">
          {`We couldn't find this address, so the map shows ${start?.area ?? "Nigeria"}. Zoom in and select ${gate}.`}
        </Message>
      )}
      {start === undefined && !point
        ? (
            <div
              role="status"
              aria-label="Loading the map"
              className={cn(
                "animate-pulse rounded-xl bg-muted",
                small ? "h-[170px]" : "h-[300px]",
              )}
            />
          )
        : (
            <PinMap
              key={small ? "still" : "drag"}
              mode={small ? "still" : "drag"}
              point={point}
              area={start?.point ?? null}
              done={Boolean(confirmed)}
              label={point ? "Map of the site" : "Map with no pin yet"}
              className={small ? "h-[170px]" : "h-[300px]"}
              onChange={move}
            />
          )}
      {outside && <Message tone="error">{staff ? "This pin is outside Nigeria. Move it to the site in Nigeria." : PIN_OUTSIDE_NIGERIA}</Message>}
      {error && !confirmed && !outside && <Message tone="error">{error}</Message>}
      {confirmed && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p
            role="status"
            className="flex items-center gap-2 text-sm font-semibold text-success-deep"
          >
            <Check className="h-4 w-4" />
            Pin confirmed
          </p>
          <button
            type="button"
            className={cn(
              SECONDARY_BUTTON_CLASS,
              "h-[45px] text-sm",
            )}
            onClick={() => small ? setFullScreen(true) : move(confirmed)}
          >
            <MapPin className="size-4" />
            Move the pin
          </button>
        </div>
      )}
      {!confirmed && (
        <div className={cn(
          "flex gap-2.5",
          small ? "flex-col" : "flex-wrap",
        )}
        >
          {small && (
            <button
              type="button"
              className={cn(
                SECONDARY_BUTTON_CLASS,
                "h-[45px] text-sm",
              )}
              onClick={() => setFullScreen(true)}
            >
              <MapPin className="size-4" />
              {point ? "Move the pin" : "Place the pin"}
            </button>
          )}
          {(!small || point) && (
            <button
              type="button"
              className={PRIMARY_BUTTON_CLASS}
              disabled={!point || outside}
              onClick={() => point && onConfirm(point)}
            >
              <Check className="size-4" />
              {!small ? "Confirm this spot" : staff ? "The pin is on the gate" : "The pin is on my gate"}
            </button>
          )}
          {outside && draft && (
            <button
              type="button"
              className={cn(
                SECONDARY_BUTTON_CLASS,
                "h-[45px] text-sm",
              )}
              onClick={() => setDraft(null)}
            >
              Put the pin back
            </button>
          )}
        </div>
      )}
      {fullScreen && (
        <FullScreenPin
          from={point}
          area={start?.point ?? null}
          address={address}
          gate={gate}
          onClose={() => setFullScreen(false)}
          onUse={(next) => {
            setDraft(next);
            onConfirm(next);
            setFullScreen(false);
          }}
        />
      )}
    </div>
  );
}
