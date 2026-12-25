import type { InstallerJobDetail } from "@truckmoov/api/auth";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  act, fireEvent, render, screen,
} from "@testing-library/react";
import { axiosInstance } from "@truckmoov/api/lib/axios-instance";
import { queryClient } from "@truckmoov/api/lib/query-client";
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from "vitest";
import { GettingThereCard } from "./GettingThereCard";

vi.mock(
  "./JobSiteMap",
  () => ({ JobSiteMap: ({ line }: { line?: unknown[] }) => <div data-testid="map">{line ? `route ${line.length}` : "site"}</div> }),
);

const HERE = {
  latitude: 6.45, longitude: 3.39,
};
const SITE = {
  latitude: 6.6, longitude: 3.35,
};
const locate = vi.fn();
const watch = vi.fn();
const clearWatch = vi.fn();
let sent: unknown[];
let refusal: {
  status: number; body: object;
} | null;

beforeEach(() => {
  sent = [];
  refusal = null;
  watch.mockReset().mockReturnValue(7);
  clearWatch.mockReset();
  locate.mockReset().mockImplementation((found: PositionCallback) => found({ coords: HERE } as GeolocationPosition));
  vi.stubGlobal(
    "navigator",
    Object.assign(
      Object.create(navigator),
      {
        geolocation: {
          getCurrentPosition: locate, watchPosition: watch, clearWatch,
        },
      },
    ),
  );
  axiosInstance.defaults.baseURL = "http://api.test";
  axiosInstance.defaults.adapter = async (config) => {
    sent.push([
      config.url,
      config.data && JSON.parse(config.data),
    ]);
    const reply = {
      status: refusal?.status ?? 201, statusText: "", headers: {}, config,
    };
    if (refusal) {
      return Promise.reject(Object.assign(
        new Error("refused"),
        {
          config, response: {
            ...reply, data: refusal.body,
          },
        },
      ));
    }
    return {
      ...reply,
      data: {
        data: {
          shape: "_p~iF~ps|U_ulLnnqC",
          shapeEncoding: "polyline6",
          distanceKm: 4.04,
          durationSeconds: 960,
          turns: Array.from(
            { length: 8 },
            (_, i) => ({
              type: 10, text: `Turn ${i + 1}.`, distanceMeters: i === 7 ? 0 : 996,
            }),
          ),
        },
      },
    };
  };
});

afterEach(() => {
  queryClient.clear();
  vi.unstubAllGlobals();
});

function card(position: typeof SITE | null, status: string) {
  return (
    <QueryClientProvider client={queryClient}>
      <GettingThereCard
        zone="Africa/Lagos"
        refreshing={false}
        job={{
          id: "job-1", status, customer: {
            address: "14 Allen Avenue, Ikeja", position,
          },
        } as InstallerJobDetail}
      />
    </QueryClientProvider>
  );
}

/** Answers with a way to give the open page a new job status. */
function show(position: typeof SITE | null = SITE, status = "scheduled") {
  const view = render(card(
    position,
    status,
  ));
  return (next: string) => view.rerender(card(
    position,
    next,
  ));
}

function press() {
  return fireEvent.click(screen.getByRole(
    "button",
    { name: "Show the route" },
  ));
}

describe(
  "getting there",
  () => {
    it(
      "asks for the location only on the button, then shows the way and the first six turns",
      async () => {
        show();
        expect(screen.getByTestId("map")).toHaveTextContent("site");
        expect(locate).not.toHaveBeenCalled();

        press();
        expect(await screen.findByText("16 min")).toBeInTheDocument();
        expect(sent).toEqual([
          [
            "/auth/installer/jobs/job-1/route",
            HERE,
          ],
        ]);
        expect(screen.getByTestId("map")).toHaveTextContent("route 2");
        expect(screen.getByText("4 km")).toBeInTheDocument();
        expect(screen.getAllByText("1 km")).toHaveLength(6);
        expect(screen.getAllByRole("listitem")).toHaveLength(6);

        fireEvent.click(screen.getByRole(
          "button",
          { name: "Show all turns" },
        ));
        expect(screen.getAllByRole("listitem")).toHaveLength(8);
        expect(screen.getByText("Turn 8")).toBeInTheDocument();
      },
    );

    it(
      "keeps the map and address when the location is refused, and can try again",
      async () => {
        locate.mockImplementationOnce((_found: PositionCallback, failed: PositionErrorCallback) => failed({ code: 1 } as GeolocationPositionError));
        show();
        press();
        expect(await screen.findByText(/isn't sharing your location/)).toBeInTheDocument();
        expect(screen.getByTestId("map")).toBeInTheDocument();
        expect(screen.getByText("14 Allen Avenue, Ikeja")).toBeInTheDocument();
        expect(sent).toEqual([]);

        fireEvent.click(screen.getByRole(
          "button",
          { name: "Try again" },
        ));
        expect(await screen.findByText("16 min")).toBeInTheDocument();
      },
    );

    it(
      "leaves the map and the route out when the site has no position",
      () => {
        show(null);
        expect(screen.getByText(/no position on the map/)).toBeInTheDocument();
        expect(screen.queryByTestId("map")).not.toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
      },
    );

    it.each([
      [
        422,
        {
          message: "x", code: "no_route",
        },
        /No road route/,
        false,
      ],
      [
        422,
        {
          message: "x", code: "job_position_missing",
        },
        /no position on the map/,
        false,
      ],
      [
        429,
        { message: "Too many route requests, try again in 9 seconds" },
        /try again in 9 seconds/,
        true,
      ],
      [
        503,
        { message: "x" },
        /can't be shown right now/,
        true,
      ],
    ])(
      "explains a %i answer %o",
      async (status, body, text, canRetry) => {
        refusal = {
          status, body,
        };
        show();
        press();
        expect(await screen.findByText(text)).toBeInTheDocument();
        expect(screen.getByText("14 Allen Avenue, Ikeja")).toBeInTheDocument();
        expect(!!screen.queryByRole("button")).toBe(canRetry);
      },
    );
  },
);

function starts() {
  return sent.filter(request => (request as [string])[0].endsWith("/start"));
}

/** The browser reports the installer standing at the site, `seconds` into the wait. */
function stand(seconds: number) {
  act(() => watch.mock.calls.at(-1)![0]({
    timestamp: seconds * 1000,
    coords: {
      ...SITE, accuracy: 10, speed: 0,
    },
  }));
}

async function onTheWay() {
  const setStatus = show(
    SITE,
    "en_route",
  );
  press();
  await screen.findByText("16 min");
  expect(screen.getByText(/the fitting starts by itself/)).toBeInTheDocument();
  return setStatus;
}

describe(
  "arriving",
  () => {
    it(
      "watches only an en route job whose location was shared",
      async () => {
        const setStatus = show();
        press();
        await screen.findByText("16 min");
        expect(watch).not.toHaveBeenCalled();

        setStatus("en_route");
        expect(watch).toHaveBeenCalled();
        setStatus("cancelled");
        expect(clearWatch).toHaveBeenCalledTimes(watch.mock.calls.length);
      },
    );

    it(
      "does not ask for a location when an en route job opens",
      () => {
        show(
          SITE,
          "en_route",
        );
        expect(locate).not.toHaveBeenCalled();
        expect(watch).not.toHaveBeenCalled();
      },
    );

    it(
      "starts the fitting once, on the confirming position",
      async () => {
        await onTheWay();
        stand(0);
        expect(starts()).toHaveLength(0);
        stand(10);
        stand(20);
        expect(await screen.findByText(/You have arrived. Fitting started at/)).toBeInTheDocument();
        expect(starts()).toHaveLength(1);
        expect(clearWatch).toHaveBeenCalledTimes(watch.mock.calls.length);
      },
    );

    it(
      "shows the server's reason and never tries again by itself",
      async () => {
        const setStatus = await onTheWay();
        refusal = {
          status: 409, body: { message: "Every unit needs its device bound before the installation can start" },
        };
        stand(0);
        stand(10);
        expect(await screen.findByText(/did not start\. Every unit needs its device bound/)).toBeInTheDocument();
        stand(30);
        stand(60);
        expect(starts()).toHaveLength(1);
        expect(clearWatch).toHaveBeenCalledTimes(watch.mock.calls.length);

        setStatus("in_progress");
        expect(screen.getByText(/has already started/)).toBeInTheDocument();
      },
    );

    it(
      "stops promising an automatic start when the permission is withdrawn",
      async () => {
        await onTheWay();
        act(() => watch.mock.calls.at(-1)![1]({ code: 1 }));
        expect(screen.queryByText(/the fitting starts by itself/)).not.toBeInTheDocument();
      },
    );
  },
);
