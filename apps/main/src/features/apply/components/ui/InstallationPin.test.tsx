import type { InstallationValues } from "@/features/apply/utils/applySchemas";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  QueryClient, QueryClientProvider,
} from "@tanstack/react-query";
import {
  act, fireEvent, render, screen,
} from "@testing-library/react";
import { useForm } from "react-hook-form";
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from "vitest";
import { Form } from "@/components/shadcn/form";
import {
  installationDateLimit, installationSchema,
} from "@/features/apply/utils/applySchemas";
import { AddressField } from "./AddressField";
import { InstallationPin } from "./InstallationPin";

type Shown = {
  point: {
    lat: number; lng: number;
  } | null; area: object | null; done: boolean; move: (point: object, close: boolean) => void;
};
let small = false;
let maps: Record<string, Shown> = {};
const booked = vi.fn();

vi.mock(
  "@truckmoov/app-core/geo/pinMap",
  () => ({
    pinSvg: () => "",
    smallScreen: {
      subscribe: () => () => {}, matches: () => small,
    },
    createPinMap: (_: unknown, options: {
      mode: string; onChange: (point: object, close: boolean) => void;
    }) => ({
      show: (point: Shown["point"], area: object | null, done: boolean) => {
        maps[options.mode] = {
          point, area, done, move: options.onChange,
        };
      },
      destroy: () => {},
    }),
  }),
);

const HERE = {
  lat: 6.6, lng: 3.35,
};
const GATE = {
  lat: 6.601, lng: 3.351,
};

function Booking({ values }: { values: Partial<InstallationValues> }) {
  const form = useForm<InstallationValues>({
    resolver: zodResolver(installationSchema),
    defaultValues: {
      streetAddress: "12 Adeola Close",
      addressVerification: {
        status: "selected", address: "12 Adeola Close", ...HERE,
      },
      state: "Lagos",
      lga: "Ikeja",
      city: "Allen",
      date: installationDateLimit(2),
      timeSlot: "morning",
      contactName: "Ada Obi",
      contactPhone: "08031234567",
      ...values,
    },
  });
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(booked)}>
        <AddressField
          label="Address"
          placeholder="Search"
          keepUnknown
        />
        <InstallationPin />
        <button
          type="button"
          onClick={() => form.setValue(
            "state",
            "Ogun",
          )}
        >
          Ogun
        </button>
        <button type="submit">Book</button>
      </form>
    </Form>
  );
}

function open(values: Partial<InstallationValues> = {}) {
  render(<QueryClientProvider client={new QueryClient()}><Booking values={values} /></QueryClientProvider>);
}
function press(name: string) {
  return fireEvent.click(screen.getByRole(
    "button",
    { name },
  ));
}

let found: Record<string, [number, number]>;
beforeEach(() => {
  small = false;
  maps = {};
  found = {};
  booked.mockReset();
  vi.stubGlobal(
    "fetch",
    async (url: string) => {
      const at = found[new URL(url).searchParams.get("q")!];
      return Response.json({
        features: at ? [
          {
            geometry: { coordinates: at }, properties: { countrycode: "NG" },
          },
        ] : [],
      });
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

describe(
  "installation pin",
  () => {
    it(
      "books only with a pin a person confirmed, at the spot they moved it to",
      async () => {
        open();
        expect(maps.drag.point).toEqual(HERE);
        press("Book");
        expect(await screen.findByText("Confirm the pin on the map before you book.")).toBeTruthy();
        expect(booked).not.toHaveBeenCalled();
        act(() => maps.drag.move(
          GATE,
          true,
        ));
        press("Confirm this spot");
        expect(await screen.findByText("Pin confirmed")).toBeTruthy();
        press("Book");
        await vi.waitFor(() => expect(booked).toHaveBeenCalled());
        expect(booked.mock.calls[0][0].sitePin).toMatchObject(GATE);
      },
    );

    it(
      "asks again after the state changes or the confirmed pin is moved",
      async () => {
        open();
        press("Confirm this spot");
        await screen.findByText("Pin confirmed");
        act(() => maps.drag.move(
          GATE,
          true,
        ));
        expect(await screen.findByRole(
          "button",
          { name: "Confirm this spot" },
        )).toBeTruthy();
        expect(maps.drag.point).toEqual(GATE);
        press("Confirm this spot");
        await screen.findByText("Pin confirmed");
        press("Ogun");
        expect(await screen.findByText(/You changed the address/)).toBeTruthy();
        press("Book");
        await screen.findByText("Confirm the pin on the map before you book.");
        expect(booked).not.toHaveBeenCalled();
      },
    );

    it(
      "refuses a pin outside Nigeria and can put it back",
      () => {
        open();
        act(() => maps.drag.move(
          {
            lat: 6.4, lng: 2.4,
          },
          true,
        ));
        expect(screen.getByText("This pin is outside Nigeria. Move it to your site in Nigeria.")).toBeTruthy();
        expect(screen.getByRole<HTMLButtonElement>(
          "button",
          { name: "Confirm this spot" },
        ).disabled).toBe(true);
        press("Put the pin back");
        expect(maps.drag.point).toEqual(HERE);
      },
    );

    it(
      "keeps an address the search doesn't know and opens the map on its area",
      async () => {
        found = {
          "Ikeja, Lagos": [
            3.34,
            6.59,
          ],
        };
        open({
          streetAddress: "", addressVerification: null,
        });
        fireEvent.change(
          screen.getByRole("combobox"),
          { target: { value: "9 Hidden Yard" } },
        );
        expect(await screen.findByText(
          "Not found in the search. We'll use it as you typed it.",
          {},
          { timeout: 3000 },
        )).toBeTruthy();
        expect(await screen.findByText("We couldn't find this address, so the map shows Ikeja. Zoom in and select your gate.")).toBeTruthy();
        expect(maps.drag).toMatchObject({
          point: null, area: {
            lat: 6.59, lng: 3.34,
          },
        });
        act(() => maps.drag.move(
          GATE,
          true,
        ));
        press("Confirm this spot");
        await screen.findByText("Pin confirmed");
        press("Book");
        await vi.waitFor(() => expect(booked).toHaveBeenCalled());
        expect(booked.mock.calls[0][0]).toMatchObject({
          streetAddress: "9 Hidden Yard", sitePin: GATE,
        });
      },
    );

    it(
      "sets the pin on a full screen map on phones, once zoomed in",
      async () => {
        small = true;
        open();
        expect(maps.still.point).toEqual(HERE);
        press("Move the pin");
        act(() => maps.center.move(
          GATE,
          false,
        ));
        expect(screen.getByRole<HTMLButtonElement>(
          "button",
          { name: "Use this spot" },
        ).disabled).toBe(true);
        act(() => maps.center.move(
          GATE,
          true,
        ));
        press("Use this spot");
        expect(await screen.findByText("Pin confirmed")).toBeTruthy();
        expect(maps.still).toMatchObject({
          point: GATE, done: true,
        });
      },
    );
  },
);
