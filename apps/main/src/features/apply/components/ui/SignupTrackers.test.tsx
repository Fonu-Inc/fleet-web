import type { DeviceOrder } from "@truckmoov/api/auth/device-orders";
import {
  QueryClient, QueryClientProvider,
} from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor,
} from "@testing-library/react";
import { onboardingInstance } from "@truckmoov/api/lib/onboarding-instance";
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from "vitest";
import {
  PayRefusedCard, SignupTrackers,
} from "./SignupTrackers";

vi.mock(
  "@truckmoov/api/auth",
  () => ({
    getPickupLocationsQueryOptions: () => ({
      queryKey: ["pickup-points"],
      queryFn: async () => ({
        data: [
          {
            id: "store-1", name: "Ikeja Store", state: "Lagos", area: "Ikeja", address: null,
          },
        ],
      }),
    }),
  }),
);

const OTHER_CUSTOMERS = /someone|somebody|another customer|other customers?|whoever|pays? first|check (back|again)|in \d+ (minutes?|hours?)|reserved for/i;
const APP = "/auth/onboarding/applications/APP-1";

function allocated(): DeviceOrder {
  return {
    id: "ORD-9",
    state: "allocated",
    modelId: "m1",
    manufacturer: "Concox",
    model: "GT06N",
    quantity: 3,
    pickup: {
      id: "store-1", name: "Ikeja Store", state: "Lagos",
    },
    amountKobo: 4500000,
    reservedUntil: null,
    paymentReference: null,
    authorizationUrl: null,
    units: [],
    createdAt: "2026-12-28T10:00:00Z",
    paidAt: "2026-12-28T10:30:00Z",
    allocatedAt: null,
  };
}

let posts: {
  url: string; body: unknown;
}[];
const assign = vi.fn();

beforeEach(() => {
  posts = [];
  assign.mockReset();
  vi.stubGlobal(
    "location",
    {
      ...window.location, origin: "http://app.test", assign,
    },
  );
  onboardingInstance.defaults.baseURL = "http://api.test";
  onboardingInstance.defaults.adapter = async (config) => {
    const ok = (data: unknown, status = 200) => ({
      statusText: "", headers: {}, config, status, data: { data },
    });
    if (config.method === "post") {
      posts.push({
        url: config.url!, body: config.data ? JSON.parse(config.data) : undefined,
      });
      if (config.url!.endsWith("/waitlist")) {
        return ok(
          { id: "w1" },
          201,
        );
      }
      if (config.url!.endsWith("/device-stock/join")) {
        return ok(
          [],
          201,
        );
      }
      return ok(
        {},
        201,
      );
    }
    return ok({ orders: [allocated()] });
  };
});
afterEach(() => vi.unstubAllGlobals());

function renderTrackers() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SignupTrackers applicationId="APP-1" />
    </QueryClientProvider>,
  );
}
function press(name: string) {
  return fireEvent.click(screen.getByRole(
    "button",
    { name },
  ));
}

describe(
  "sign-up trackers",
  () => {
    it(
      "lists the application's tracker orders in plain words",
      async () => {
        renderTrackers();
        expect(await screen.findByText("3 × Concox GT06N")).toBeInTheDocument();
        expect(screen.getByText("Trackers allocated")).toBeInTheDocument();
        expect(document.body.textContent).not.toMatch(OTHER_CUSTOMERS);
      },
    );
  },
);

describe(
  "sign-up pay refused for stock",
  () => {
    it(
      "offers only another model or waiting, and waiting joins the list",
      async () => {
        const onPickAnother = vi.fn();
        render(
          <QueryClientProvider client={new QueryClient()}>
            <PayRefusedCard
              applicationId="APP-1"
              lines={[
                {
                  modelId: "m1", available: 1, requested: 3, name: "Concox GT06N",
                },
              ]}
              onPickAnother={onPickAnother}
            />
          </QueryClientProvider>,
        );
        expect(screen.getByText("Only 1 of the 3 Concox GT06N you picked are available.")).toBeInTheDocument();
        expect(screen.getAllByRole("button").map(b => b.textContent)).toEqual([
          "Pick another model",
          "Wait for stock",
        ]);
        expect(document.body.textContent).not.toMatch(OTHER_CUSTOMERS);
        press("Pick another model");
        expect(onPickAnother).toHaveBeenCalled();
        expect(posts).toEqual([]);
        press("Wait for stock");
        await waitFor(() => expect(posts.map(p => p.url)).toEqual([`${APP}/device-stock/join`]));
      },
    );
  },
);
