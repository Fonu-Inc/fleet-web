import type {
  SystemInstallationJob, SystemInstallationJobDetail,
} from "@truckmoov/api/auth";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  act, fireEvent, render, screen,
} from "@testing-library/react";
import { axiosInstance } from "@truckmoov/api/lib/axios-instance";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from "vitest";
import { fromSystemInstallationJob } from "@/features/installers/utils/platformInstallations";
import { InstallationSite } from "./InstallationSite";

type Shown = {
  point: object | null; move: (point: object, close: boolean) => void;
};
const small = false;
let maps: Record<string, Shown> = {};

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
      show: (point: object | null) => {
        maps[options.mode] = {
          point, move: options.onChange,
        };
      },
      destroy: () => {},
    }),
  }),
);

const POSITION = {
  latitude: 6.6, longitude: 3.35,
};
const GATE = {
  lat: 6.601, lng: 3.351,
};
let sent: unknown[];
let refuse: boolean;

function open(customer: object, job: object = {}) {
  const detail = {
    id: "job-1",
    jobNumber: "J-1",
    status: "scheduled",
    ...job,
    customer: {
      customerName: "Sample", phone: "0803", address: "12 Adeola Close, Ikeja, Lagos", addressLine: "12 Adeola Close", lga: null, city: "Allen", state: "Lagos", position: null, ...customer,
    },
  } as unknown as SystemInstallationJobDetail;
  render(
    <QueryClientProvider client={queryClient}>
      <InstallationSite
        detail={detail}
        contactName="Ada"
      />
    </QueryClientProvider>,
  );
}
function press(name: string) {
  return fireEvent.click(screen.getByRole(
    "button",
    { name },
  ));
}
function button(name: string) {
  return screen.queryByRole<HTMLButtonElement>(
    "button",
    { name },
  );
}

beforeEach(() => {
  maps = {};
  sent = [];
  refuse = false;
  queryClient.clear();
  axiosInstance.defaults.adapter = async (config) => {
    sent.push([
      config.method,
      config.url,
      JSON.parse(config.data),
    ]);
    if (refuse) {
      throw Object.assign(
        new Error("This job has started."),
        { statusCode: 409 },
      );
    }
    return {
      data: {}, status: 200, statusText: "OK", headers: {}, config,
    };
  };
  vi.stubGlobal(
    "fetch",
    async () => Response.json({
      features: [
        {
          geometry: {
            coordinates: [
              3.36,
              6.61,
            ],
          }, properties: { countrycode: "NG" },
        },
      ],
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe(
  "installation site",
  () => {
    it(
      "sets a missing pin, starting where the search puts the address",
      async () => {
        open({});
        press("Set the pin");
        await vi.waitFor(() => expect(maps.drag?.point).toEqual({
          lat: 6.61, lng: 3.36,
        }));
        act(() => maps.drag.move(
          GATE,
          true,
        ));
        press("Save pin");
        await vi.waitFor(() => expect(sent).toEqual([
          [
            "patch",
            "/auth/system/installation-orders/job-1",
            {
              latitude: 6.601, longitude: 3.351,
            },
          ],
        ]));
      },
    );

    it(
      "keeps the dialog open with the reason when the server refuses",
      async () => {
        refuse = true;
        open({ position: POSITION });
        press("Move the pin");
        expect(button("Save pin")?.disabled).toBe(true);
        act(() => maps.drag.move(
          GATE,
          true,
        ));
        press("Save pin");
        expect(await screen.findByRole("alert")).toBeTruthy();
        expect(button("Save pin")).toBeTruthy();
      },
    );

    it(
      "saves a new address only with its pin confirmed again",
      async () => {
        open({ position: POSITION });
        press("Change address");
        expect(screen.getByText("Pin confirmed")).toBeTruthy();
        expect(button("Save address and pin")?.disabled).toBe(true);
        const input = screen.getByLabelText("Installation Address");
        fireEvent.change(
          input,
          { target: { value: "7 Unity Road" } },
        );
        // The map hasn't caught up: the old spot can't be confirmed for the new address.
        expect(button("Confirm this spot")?.disabled).toBe(true);
        expect(screen.getByText(/You changed the address/)).toBeTruthy();
        expect(button("Save address and pin")?.disabled).toBe(true);
        await vi.waitFor(() => expect(maps.drag.point).toEqual({
          lat: 6.61, lng: 3.36,
        }));
        press("Confirm this spot");
        press("Save address and pin");
        await vi.waitFor(() => expect(sent).toHaveLength(1));
        expect(sent[0]).toEqual([
          "patch",
          "/auth/system/installation-orders/job-1",
          {
            addressLine: "7 Unity Road", city: "Allen", state: "Lagos", latitude: 6.61, longitude: 3.36,
          },
        ]);
      },
    );

    it(
      "lets a pickup store job's pin move, never its address, and locks started jobs",
      () => {
        open(
          { position: POSITION },
          { atPickupStore: true },
        );
        expect(button("Move the pin")).toBeTruthy();
        expect(button("Change address")).toBeNull();
      },
    );

    it.each([
      "in_progress",
      "completed",
      "cancelled",
    ])(
      "offers no change on a job that is %s",
      (status) => {
        open(
          {},
          { status },
        );
        expect(screen.getByText("No map pin")).toBeTruthy();
        expect(screen.queryAllByRole("button")).toHaveLength(0);
      },
    );

    it(
      "marks only jobs without a pin that staff can still fix",
      () => {
        const needsPin = (job: object) => fromSystemInstallationJob({
          id: "1", location: {}, status: "issue_reported", ...job,
        } as SystemInstallationJob).needsPin;
        expect(needsPin({ position: null })).toBe(true);
        expect(needsPin({ position: POSITION })).toBe(false);
        expect(needsPin({})).toBe(false);
        expect(needsPin({
          position: null, status: "completed",
        })).toBe(false);
      },
    );
  },
);
