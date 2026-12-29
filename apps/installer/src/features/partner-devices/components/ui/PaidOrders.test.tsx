import type {
  PartnerOrder, PartnerReplacementUnit,
} from "@truckmoov/api/auth/device-partner";
import {
  QueryClient, QueryClientProvider,
} from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor, within,
} from "@testing-library/react";
import { axiosInstance } from "@truckmoov/api/lib/axios-instance";
import {
  beforeEach, describe, expect, it, vi,
} from "vitest";
import { PaidOrders } from "./PaidOrders";

const toastError = vi.hoisted(() => vi.fn());
vi.mock(
  "sonner",
  () => ({
    toast: {
      success: vi.fn(), info: vi.fn(), error: toastError,
    },
  }),
);

function unit(n: number, over: Partial<PartnerOrder["units"][number]> = {}) {
  return {
    deviceId: `d${n}`, imei: `35000000000000${n}`, installationStarted: false, swappable: true, ...over,
  };
}
function spare(n: number): PartnerReplacementUnit {
  return {
    deviceId: `r${n}`, imei: `86000000000000${n}`, addedAt: "2026-12-01T09:00:00Z",
  };
}

function order(units: PartnerOrder["units"]): PartnerOrder {
  return {
    id: "ORD-1",
    state: "allocated",
    customer: { name: "Ada Logistics" },
    manufacturer: "Concox",
    model: "GT06N",
    quantity: units.length,
    pickup: {
      id: "p1", name: "Ikeja Hub", state: "Lagos",
    },
    paidAt: "2026-12-28T10:00:00Z",
    allocatedAt: "2026-12-28T10:01:00Z",
    units,
  };
}

let orders: PartnerOrder[];
let spares: PartnerReplacementUnit[];
let swaps: {
  url: string; body: {
    swaps: {
      deviceId: string; replacementDeviceId: string;
    }[];
  };
}[];
let resends: number;
let taken: string | null;
let lockOnSwap: string | null;

beforeEach(() => {
  orders = [
    order([
      unit(1),
      unit(2),
    ]),
  ];
  spares = [
    spare(1),
    spare(2),
    spare(3),
  ];
  swaps = [];
  resends = 0;
  taken = null;
  lockOnSwap = null;
  toastError.mockReset();
  axiosInstance.defaults.baseURL = "http://api.test";
  axiosInstance.defaults.adapter = async (config) => {
    const reply = {
      statusText: "", headers: {}, config,
    };
    const refuse = (code: string, message: string, extra: Record<string, unknown> = {}) => Promise.reject(Object.assign(
      new Error("refused"),
      {
        config, response: {
          ...reply, status: 409, data: {
            statusCode: 409, code, message, ...extra,
          },
        },
      },
    ));
    if (config.method === "post" && config.url!.endsWith("/resend")) {
      resends += 1;
      orders = [
        {
          ...orders[0], transferFailedAt: null, transferProblem: null, status: "new",
        },
      ];
      return {
        ...reply, status: 200, data: { data: orders[0] },
      };
    }
    if (config.method === "post") {
      const body = JSON.parse(config.data) as {
        swaps: {
          deviceId: string; replacementDeviceId: string;
        }[];
      };
      swaps.push({
        url: config.url!, body,
      });
      const locked = body.swaps.find(x => x.deviceId === lockOnSwap);
      if (locked) {
        orders = [
          order(orders[0].units.map(u => (u.deviceId === lockOnSwap
            ? {
                ...u, swappable: false, lock: "set_out" as const,
              }
            : u))),
        ];
        return refuse(
          "INSTALLATION_STARTED",
          "The installer has set out for this tracker.",
          {
            deviceId: locked.deviceId, lock: "set_out",
          },
        );
      }
      const gone = body.swaps.find(x => x.replacementDeviceId === taken);
      if (gone) {
        spares = spares.filter(x => x.deviceId !== taken);
        return refuse(
          "REPLACEMENT_UNAVAILABLE",
          "That unit was just taken. Pick another.",
          { deviceId: gone.deviceId },
        );
      }
      let units = orders[0].units;
      for (const x of body.swaps) {
        const replacement = spares.find(r => r.deviceId === x.replacementDeviceId)!;
        spares = spares.filter(r => r !== replacement);
        units = units.map(u => (u.deviceId === x.deviceId ? unit(
          Number(replacement.deviceId.slice(1)) + 10,
          { imei: replacement.imei },
        ) : u));
      }
      orders = [order(units)];
      return {
        ...reply, status: 200, data: { data: orders[0] },
      };
    }
    const data = config.url!.endsWith("/replacements") ? {
      units: spares, total: spares.length,
    } : {
      orders, total: orders.length, page: 1,
    };
    return {
      ...reply, status: 200, data: { data },
    };
  };
});

async function openOrder() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PaidOrders />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByText("Ada Logistics"));
}
function press(name: string) {
  return fireEvent.click(screen.getByRole(
    "button",
    { name },
  ));
}
function pick(imei: string, replacement: string) {
  return fireEvent.change(
    screen.getByLabelText(`Replacement for ${imei}`),
    { target: { value: replacement } },
  );
}
async function changeTrackers() {
  press("Change trackers");
  await screen.findAllByRole(
    "option",
    { name: spare(1).imei },
  );
}

describe(
  "paid device orders",
  () => {
    it(
      "lists paid orders with the allocated trackers and asks nothing of the partner",
      async () => {
        render(
          <QueryClientProvider client={new QueryClient()}>
            <PaidOrders />
          </QueryClientProvider>,
        );
        expect(await screen.findByText("Ada Logistics")).toBeInTheDocument();
        expect(screen.getByText(/2 × Concox GT06N · Ikeja Hub/)).toBeInTheDocument();
        expect(screen.getByText(`${unit(1).imei}, ${unit(2).imei}`)).toBeInTheDocument();
        expect(screen.queryByText(/approve|pick the units|held/i)).not.toBeInTheDocument();
      },
    );

    it(
      "swaps one tracker after showing what is swapped for what",
      async () => {
        await openOrder();
        await changeTrackers();
        pick(
          unit(2).imei,
          "r1",
        );
        press("Review changes");
        expect(within(screen.getByRole("alert")).getByText(`${unit(2).imei} → ${spare(1).imei}`)).toBeInTheDocument();
        press("Confirm");
        await waitFor(() => expect(swaps).toEqual([
          {
            url: "/auth/installer/partner/orders/ORD-1/swaps", body: {
              swaps: [
                {
                  deviceId: "d2", replacementDeviceId: "r1",
                },
              ],
            },
          },
        ]));
      },
    );

    it(
      "swaps every tracker with Change all",
      async () => {
        await openOrder();
        await changeTrackers();
        press("Change all");
        press("Review changes");
        expect(screen.getByText("Change 2 trackers?")).toBeInTheDocument();
        press("Confirm");
        await waitFor(() => expect(swaps).toHaveLength(1));
        expect(swaps[0].body.swaps).toEqual([
          {
            deviceId: "d1", replacementDeviceId: "r1",
          },
          {
            deviceId: "d2", replacementDeviceId: "r2",
          },
        ]);
      },
    );

    it(
      "shows the server's message, refreshes and keeps the other choice when a replacement was just taken",
      async () => {
        await openOrder();
        await changeTrackers();
        pick(
          unit(1).imei,
          "r1",
        );
        pick(
          unit(2).imei,
          "r2",
        );
        taken = "r1";
        press("Review changes");
        press("Confirm");
        await waitFor(() => expect(toastError).toHaveBeenCalledWith("Nothing was changed. That unit was just taken. Pick another."));
        await waitFor(() => expect(screen.queryByRole(
          "option",
          { name: spare(1).imei },
        )).not.toBeInTheDocument());
        expect(screen.getByLabelText(`Replacement for ${unit(1).imei}`)).toHaveValue("");
        expect(screen.getByLabelText(`Replacement for ${unit(2).imei}`)).toHaveValue("r2");
        expect(swaps).toHaveLength(1);
      },
    );

    it(
      "won't swap a tracker whose installation has started, and says why",
      async () => {
        orders = [
          order([
            unit(
              1,
              {
                installationStarted: true, swappable: false, lock: "being_fitted",
              },
            ),
            unit(2),
          ]),
        ];
        await openOrder();
        await changeTrackers();
        expect(screen.queryByLabelText(`Replacement for ${unit(1).imei}`)).not.toBeInTheDocument();
        expect(screen.getByText("It is being fitted, so it can't be changed.")).toBeInTheDocument();
        expect(screen.getByLabelText(`Replacement for ${unit(2).imei}`)).toBeInTheDocument();
        const text = document.body.textContent!;
        expect(text.indexOf(unit(2).imei)).toBeLessThan(text.lastIndexOf(unit(1).imei));
      },
    );

    it(
      "hides the change action and says why when every tracker is locked",
      async () => {
        orders = [
          order([
            unit(
              1,
              {
                swappable: false, lock: "set_out",
              },
            ),
            unit(
              2,
              {
                swappable: false, lock: "fitted",
              },
            ),
          ]),
        ];
        await openOrder();
        expect(screen.queryByRole(
          "button",
          { name: "Change trackers" },
        )).not.toBeInTheDocument();
        expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
        expect(screen.getByText(/None of these trackers can be changed/)).toBeInTheDocument();
        expect(screen.getByText("Its installer has set out, so this tracker can't be changed.")).toBeInTheDocument();
        expect(screen.getByText("It has been fitted, so it can't be changed.")).toBeInTheDocument();
      },
    );

    it(
      "says nothing was changed and refreshes when a tracker locks while choosing",
      async () => {
        await openOrder();
        await changeTrackers();
        pick(
          unit(1).imei,
          "r1",
        );
        lockOnSwap = "d1";
        press("Review changes");
        press("Confirm");
        await waitFor(() => expect(toastError).toHaveBeenCalledWith("Nothing was changed. The installer has set out for this tracker."));
        await waitFor(() => expect(screen.queryByLabelText(`Replacement for ${unit(1).imei}`)).not.toBeInTheDocument());
        expect(screen.getByText("Its installer has set out, so this tracker can't be changed.")).toBeInTheDocument();
      },
    );

    it(
      "shows the problem and one Send again button when trackers didn't reach the customer",
      async () => {
        orders = [
          {
            ...order([unit(1)]), status: "transfer_failed", transferFailedAt: "2026-12-28T11:00:00Z", transferProblem: "The customer's account refused the trackers.",
          },
        ];
        await openOrder();
        const alert = screen.getByRole("alert");
        expect(within(alert).getByText("The customer's account refused the trackers.")).toBeInTheDocument();
        expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
        fireEvent.click(within(alert).getByRole(
          "button",
          { name: "Send again" },
        ));
        await waitFor(() => expect(resends).toBe(1));
        await waitFor(() => expect(screen.queryByText("The customer's account refused the trackers.")).not.toBeInTheDocument());
      },
    );
  },
);
