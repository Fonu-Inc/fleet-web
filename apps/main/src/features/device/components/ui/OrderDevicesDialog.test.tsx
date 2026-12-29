import type {
  DeviceOrder, DeviceOrderState,
} from "@truckmoov/api/auth/device-orders";
import {
  QueryClient, QueryClientProvider,
} from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor,
} from "@testing-library/react";
import { axiosInstance } from "@truckmoov/api/lib/axios-instance";
import { MemoryRouter } from "react-router";
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from "vitest";
import { ORDER_STATE_LABEL } from "@/features/device/utils/deviceOrders";
import { DeviceOrders } from "./DeviceOrders";
import { OrderDevicesDialog } from "./OrderDevicesDialog";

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

/** Nothing on these screens may suggest another customer is paying, or give a time to come back. */
const OTHER_CUSTOMERS = /someone|somebody|another customer|other customers?|whoever|pays? first|check (back|again)|in \d+ (minutes?|hours?)|hold|reserved for/i;

function order(state: DeviceOrderState, over: Partial<DeviceOrder> = {}): DeviceOrder {
  return {
    id: `ORD-${state}`,
    state,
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
    paidAt: null,
    allocatedAt: null,
    ...over,
  };
}

let available: number;
let creditKobo: number;
let posts: {
  url: string; body: unknown;
}[];
let refuse: Record<string, unknown> | null;
let orders: DeviceOrder[];
let payUrl: string | null;
const assign = vi.fn();

beforeEach(() => {
  available = 5;
  creditKobo = 0;
  posts = [];
  refuse = null;
  orders = [];
  payUrl = "https://pay.test/abc";
  assign.mockReset();
  sessionStorage.clear();
  vi.stubGlobal(
    "location",
    {
      ...window.location, origin: "http://app.test", assign,
    },
  );
  axiosInstance.defaults.baseURL = "http://api.test";
  axiosInstance.defaults.adapter = async (config) => {
    const reply = {
      statusText: "", headers: {}, config,
    };
    const ok = (data: unknown, status = 200) => ({
      ...reply, status, data: { data },
    });
    if (config.method === "post") {
      posts.push({
        url: config.url!, body: config.data ? JSON.parse(config.data) : undefined,
      });
      if (refuse) {
        return Promise.reject(Object.assign(
          new Error("refused"),
          {
            config, response: {
              ...reply, status: 409, data: {
                statusCode: 409, ...refuse,
              },
            },
          },
        ));
      }
      if (config.url!.endsWith("/waitlist")) {
        return ok(
          { id: "w1" },
          201,
        );
      }
      if (config.url!.endsWith("/verify"))
        return ok(order("paid"));
      return ok(
        {
          order: order("reserved"), authorizationUrl: payUrl,
        },
        201,
      );
    }
    if (config.url!.endsWith("/stock")) {
      return ok({
        models: [
          {
            modelId: "m1", manufacturer: "Concox", model: "GT06N", available, unitPriceKobo: 1500000,
          },
        ],
        creditKobo,
      });
    }
    if (config.url!.endsWith("/waitlist"))
      return ok({ entries: [] });
    return ok({ orders });
  };
});
afterEach(() => vi.unstubAllGlobals());

async function chooseThree() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <OrderDevicesDialog
        open
        onOpenChange={vi.fn()}
      />
    </QueryClientProvider>,
  );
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
}
function press(name: string | RegExp) {
  return fireEvent.click(screen.getByRole(
    "button",
    { name },
  ));
}

describe(
  "ordering devices",
  () => {
    it(
      "goes straight to payment when there is enough stock",
      async () => {
        await chooseThree();
        expect(screen.getByText("Total: ₦45,000")).toBeInTheDocument();
        press("Pay ₦45,000");
        await waitFor(() => expect(assign).toHaveBeenCalledWith("https://pay.test/abc"));
        expect(posts).toEqual([
          {
            url: "/auth/device-orders",
            body: {
              modelId: "m1", quantity: 3, pickupLocationId: "store-1", expectedAmountKobo: 4500000, redirectUrl: "http://app.test/devices/requests?payment=return",
            },
          },
        ]);
        expect(sessionStorage.getItem("fleetpro_device_order_paying")).toBe("ORD-reserved");
        expect(document.body.textContent).not.toMatch(OTHER_CUSTOMERS);
      },
    );

    it(
      "checks the order straight away when no payment page comes back",
      async () => {
        payUrl = null;
        await chooseThree();
        press("Pay ₦45,000");
        await waitFor(() => expect(posts.map(p => p.url)).toEqual([
          "/auth/device-orders",
          "/auth/device-orders/ORD-reserved/verify",
        ]));
        expect(assign).not.toHaveBeenCalled();
      },
    );

    it(
      "offers only another model or waiting when stock is short, and picking another model sends nothing",
      async () => {
        available = 2;
        await chooseThree();
        expect(screen.queryByRole(
          "button",
          { name: /^Pay/ },
        )).not.toBeInTheDocument();
        press("Continue");
        expect(screen.getByRole("alert")).toHaveTextContent("Only 2 units of Concox GT06N available, and you asked for 3.");
        expect(screen.getAllByRole("button").map(b => b.textContent)).toEqual(expect.arrayContaining([
          "Pick another model",
          "Wait for Concox GT06N",
        ]));
        expect(document.body.textContent).not.toMatch(OTHER_CUSTOMERS);
        press("Pick another model");
        expect(screen.getByRole(
          "radio",
          { name: /Concox GT06N/ },
        )).toHaveAttribute(
          "aria-checked",
          "false",
        );
        expect(posts).toEqual([]);
      },
    );

    it(
      "joins the waiting list only when the customer chooses to wait",
      async () => {
        available = 0;
        await chooseThree();
        press("Continue");
        expect(screen.getByRole("alert")).toHaveTextContent("Concox GT06N isn't available right now.");
        press("Wait for Concox GT06N");
        expect(await screen.findByText("You're on the waiting list for 3 × Concox GT06N.")).toBeInTheDocument();
        expect(posts).toEqual([
          {
            url: "/auth/device-orders/waitlist",
            body: {
              modelId: "m1", quantity: 3, pickupLocationId: "store-1",
            },
          },
        ]);
        expect(document.body.textContent).not.toMatch(OTHER_CUSTOMERS);
      },
    );

    it(
      "shows the same two choices when stock goes as Pay is pressed",
      async () => {
        await chooseThree();
        refuse = {
          code: "NOT_ENOUGH_STOCK", message: "Not enough stock.", available: 1, requested: 3,
        };
        press("Pay ₦45,000");
        expect(await screen.findByRole("alert")).toHaveTextContent("Only 1 unit of Concox GT06N available, and you asked for 3.");
        expect(screen.getByRole(
          "button",
          { name: "Pick another model" },
        )).toBeInTheDocument();
        expect(screen.getByRole(
          "button",
          { name: "Wait for Concox GT06N" },
        )).toBeInTheDocument();
        expect(assign).not.toHaveBeenCalled();
      },
    );
  },
);

function renderOrders(url = "/devices/requests") {
  const onNewOrder = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <DeviceOrders onNewOrder={onNewOrder} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return onNewOrder;
}

describe(
  "device order states",
  () => {
    it(
      "shows every state in plain words",
      async () => {
        orders = (Object.keys(ORDER_STATE_LABEL) as DeviceOrderState[]).map(state => order(
          state,
          state === "allocated"
            ? {
                units: [
                  {
                    deviceId: "d1", imei: "350000000000001", installationStarted: false,
                  },
                ],
              }
            : state === "credited"
              ? { creditKobo: 4500000 }
              : state === "reserved" ? { authorizationUrl: "https://pay.test/abc" } : {},
        ));
        const onNewOrder = renderOrders();
        for (const label of [
          "Waiting for payment",
          "Payment in progress",
          "Trackers allocated",
          "Payment failed",
          "Order expired",
          "Credited to your wallet",
        ]) {
          expect(await screen.findByText(label)).toBeInTheDocument();
        }
        expect(screen.getAllByText("Paid")).toHaveLength(2);
        expect(screen.getByText("350000000000001")).toBeInTheDocument();
        expect(screen.getByText(/Your payment arrived, but these trackers had sold out by then. Your ₦45,000 is safe as credit in your wallet./)).toBeInTheDocument();
        expect(document.body.textContent).not.toMatch(OTHER_CUSTOMERS);

        expect(screen.getAllByRole(
          "button",
          { name: "Start a new order" },
        )).toHaveLength(2);
        fireEvent.click(screen.getAllByRole(
          "button",
          { name: "Start a new order" },
        )[0]);
        expect(onNewOrder).toHaveBeenCalled();

        press("Continue to payment");
        expect(assign).toHaveBeenCalledWith("https://pay.test/abc");
      },
    );

    it(
      "checks the payment again when the customer comes back from paying",
      async () => {
        sessionStorage.setItem(
          "fleetpro_device_order_paying",
          "ORD-7",
        );
        renderOrders("/devices/requests?payment=return&reference=abc");
        await waitFor(() => expect(posts).toEqual([
          {
            url: "/auth/device-orders/ORD-7/verify", body: undefined,
          },
        ]));
        expect(sessionStorage.getItem("fleetpro_device_order_paying")).toBeNull();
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
      "uses wallet credit for %s and shows what is left before paying",
      async (_, credit, left, button, stays) => {
        creditKobo = credit;
        if (button === "Order with credit")
          payUrl = null;
        await chooseThree();
        expect(screen.getByText(`Wallet credit: −${credit >= 4500000 ? "₦45,000" : "₦20,000"}`)).toBeInTheDocument();
        expect(screen.getByText(left)).toBeInTheDocument();
        if (stays)
          expect(screen.getByText(stays)).toBeInTheDocument();
        press(button);
        await waitFor(() => expect(posts[0]?.body).toMatchObject({ expectedAmountKobo: 4500000 }));
        if (button === "Order with credit")
          await waitFor(() => expect(posts.map(p => p.url)).toContain("/auth/device-orders/ORD-reserved/verify"));
        else
          await waitFor(() => expect(assign).toHaveBeenCalledWith("https://pay.test/abc"));
        expect(document.body.textContent).not.toMatch(OTHER_CUSTOMERS);
      },
    );

    it(
      "keeps the credit and joins the waiting list when a credited customer waits",
      async () => {
        orders = [
          order(
            "credited",
            { creditKobo: 4500000 },
          ),
        ];
        renderOrders();
        fireEvent.click(await screen.findByRole(
          "button",
          { name: "Wait for this model" },
        ));
        await waitFor(() => expect(posts).toEqual([
          {
            url: "/auth/device-orders/waitlist", body: {
              modelId: "m1", quantity: 3, pickupLocationId: "store-1",
            },
          },
        ]));
        expect(screen.getByRole(
          "button",
          { name: "Choose other trackers" },
        )).toBeInTheDocument();
        expect(document.body.textContent).not.toMatch(OTHER_CUSTOMERS);
      },
    );
  },
);
