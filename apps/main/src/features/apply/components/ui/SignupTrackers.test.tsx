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

function credited(): DeviceOrder {
  return {
    id: "ORD-9",
    state: "credited",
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
    creditKobo: 4500000,
    creditedAt: "2026-12-28T11:00:00Z",
    createdAt: "2026-12-28T10:00:00Z",
    paidAt: "2026-12-28T10:30:00Z",
    allocatedAt: null,
  };
}

let creditKobo: number;
let posts: {
  url: string; body: unknown;
}[];
const assign = vi.fn();

beforeEach(() => {
  creditKobo = 4500000;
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
      const due = 4500000 - Math.min(
        creditKobo,
        4500000,
      );
      return ok(
        {
          order: {
            ...credited(), id: "ORD-10", state: due ? "reserved" : "paid", creditKobo: null,
          },
          authorizationUrl: due ? "https://pay.test/abc" : null,
        },
        201,
      );
    }
    if (config.url!.endsWith("/stock")) {
      return ok({
        models: [
          {
            modelId: "m1", manufacturer: "Concox", model: "GT06N", available: 5, unitPriceKobo: 1500000,
          },
        ],
        creditKobo,
      });
    }
    return ok({ orders: [credited()] });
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
  "sign-up trackers after a late payment",
  () => {
    it(
      "says the payment arrived after the trackers sold out, that the plan is paid, and how much is credit",
      async () => {
        renderTrackers();
        expect(await screen.findByText(/Your payment arrived, but the trackers had sold out by then. Your plan is paid and your account opens as normal. Your ₦45,000 for trackers is safe as credit in your wallet./)).toBeInTheDocument();
        expect(screen.getByText("Credited to your wallet")).toBeInTheDocument();
        expect(document.body.textContent).not.toMatch(OTHER_CUSTOMERS);
      },
    );

    it.each([
      [
        "the same price",
        4500000,
        "Nothing left to pay",
        "Order with credit",
        null,
      ],
      [
        "a cheaper order",
        6000000,
        "Nothing left to pay",
        "Order with credit",
        "₦15,000 stays in your wallet.",
      ],
      [
        "a dearer order",
        2000000,
        "Left to pay: ₦25,000",
        "Pay ₦25,000",
        null,
      ],
    ] as const)(
      "orders other trackers under the application for %s, never charging the plan again",
      async (_, credit, left, button, stays) => {
        creditKobo = credit;
        renderTrackers();
        fireEvent.click(await screen.findByRole(
          "button",
          { name: "Choose other trackers" },
        ));
        fireEvent.click(await screen.findByRole(
          "radio",
          { name: /Ikeja Store/ },
        ));
        fireEvent.click(await screen.findByRole(
          "radio",
          { name: /Concox GT06N/ },
        ));
        fireEvent.change(
          screen.getByLabelText("Quantity"),
          { target: { value: "3" } },
        );
        expect(screen.getByText(left)).toBeInTheDocument();
        if (stays)
          expect(screen.getByText(stays)).toBeInTheDocument();
        press(button);
        await waitFor(() => expect(posts).toHaveLength(1));
        expect(posts[0]).toEqual({
          url: `${APP}/device-orders`,
          body: {
            modelId: "m1", quantity: 3, pickupLocationId: "store-1", expectedAmountKobo: 4500000, redirectUrl: "http://app.test/apply",
          },
        });
        if (button === "Pay ₦25,000")
          await waitFor(() => expect(assign).toHaveBeenCalledWith("https://pay.test/abc"));
        else
          expect(assign).not.toHaveBeenCalled();
        expect(posts.some(p => /payment|pay$/.test(p.url))).toBe(false);
      },
    );

    it(
      "waits for the same model under the application and keeps the credit",
      async () => {
        renderTrackers();
        fireEvent.click(await screen.findByRole(
          "button",
          { name: "Wait for this model" },
        ));
        await waitFor(() => expect(posts).toEqual([
          {
            url: `${APP}/device-orders/waitlist`,
            body: {
              modelId: "m1", quantity: 3, pickupLocationId: "store-1",
            },
          },
        ]));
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
