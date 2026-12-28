import type { PartnerDeviceRequest } from "@truckmoov/api/auth/device-partner";
import {
  QueryClient, QueryClientProvider,
} from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor,
} from "@testing-library/react";
import { axiosInstance } from "@truckmoov/api/lib/axios-instance";
import {
  beforeEach, describe, expect, it, vi,
} from "vitest";
import { DeviceRequests } from "./DeviceRequests";

const toastError = vi.hoisted(() => vi.fn());
vi.mock(
  "sonner",
  () => ({
    toast: {
      success: vi.fn(), error: toastError,
    },
  }),
);

function imeis(n: number) {
  return Array.from(
    { length: n },
    (_, i) => `35000000000${String(i).padStart(
      4,
      "0",
    )}`,
  );
}

function request(over: Partial<PartnerDeviceRequest>): PartnerDeviceRequest {
  return {
    id: "r1",
    referenceNumber: "DR-1",
    organisation: "Ada Logistics",
    requestingEmail: null,
    tenantType: "owner_operator",
    quantity: 3,
    manufacturer: "Concox",
    model: "GT06N",
    state: "Lagos",
    city: "Ikeja",
    pickupLocationName: null,
    waitForRemainder: false,
    status: "under_review",
    decisionNote: null,
    heldImeis: [],
    availableImeis: imeis(5),
    createdAt: "2026-12-20T09:00:00Z",
    ...over,
  };
}

let lists: PartnerDeviceRequest[][];
let approvals: {
  imeis: string[]; fillRest?: boolean;
}[];
let refusal: string | null;

beforeEach(() => {
  approvals = [];
  refusal = null;
  toastError.mockReset();
  axiosInstance.defaults.baseURL = "http://api.test";
  axiosInstance.defaults.adapter = async (config) => {
    const reply = {
      statusText: "", headers: {}, config,
    };
    if (config.method === "post") {
      approvals.push(JSON.parse(config.data));
      if (refusal) {
        return Promise.reject(Object.assign(
          new Error("refused"),
          {
            config, response: {
              ...reply, status: 409, data: { message: refusal },
            },
          },
        ));
      }
      return {
        ...reply, status: 201, data: { data: lists[0][0] },
      };
    }
    const requests = lists.length > 1 ? lists.shift()! : lists[0];
    return {
      ...reply, status: 200, data: { data: { requests } },
    };
  };
});

async function openRequest(...pages: PartnerDeviceRequest[][]) {
  lists = pages;
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DeviceRequests />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByText("Ada Logistics"));
}

function tick(imei: string) {
  return fireEvent.click(screen.getByRole(
    "checkbox",
    { name: imei },
  ));
}
function press(name: string | RegExp) {
  return fireEvent.click(screen.getByRole(
    "button",
    { name },
  ));
}

describe(
  "device request approval",
  () => {
    it(
      "lets the system assign every unit when none is ticked",
      async () => {
        await openRequest([request({})]);
        press("Assign all 3 for me");
        expect(screen.getByText("0 chosen by you, 3 by the system.")).toBeInTheDocument();
        press("Approve");
        await waitFor(() => expect(approvals).toEqual([
          {
            imeis: [], fillRest: true,
          },
        ]));
      },
    );

    it(
      "approves ticked units as before, without fillRest",
      async () => {
        await openRequest([request({})]);
        imeis(3).forEach(tick);
        expect(screen.queryByRole(
          "button",
          { name: /for me/ },
        )).not.toBeInTheDocument();
        press("Approve");
        await waitFor(() => expect(approvals).toEqual([{ imeis: imeis(3) }]));
      },
    );

    it(
      "keeps the ticked unit and lets the system pick the rest",
      async () => {
        await openRequest([request({})]);
        tick(imeis(5)[4]);
        press("Assign the rest for me");
        expect(screen.getByText("1 chosen by you, 2 by the system.")).toBeInTheDocument();
        press("Approve");
        await waitFor(() => expect(approvals).toEqual([
          {
            imeis: [imeis(5)[4]], fillRest: true,
          },
        ]));
      },
    );

    it(
      "keeps the ticks after going back",
      async () => {
        await openRequest([request({})]);
        tick(imeis(5)[1]);
        press("Assign the rest for me");
        press("Go back");
        expect(screen.getByRole(
          "checkbox",
          { name: imeis(5)[1] },
        )).toBeChecked();
        expect(screen.getByText("1 of 3 picked")).toBeInTheDocument();
        expect(approvals).toEqual([]);
      },
    );

    it(
      "says how many go now when the customer agreed to wait",
      async () => {
        await openRequest([
          request({
            quantity: 5, availableImeis: imeis(2), waitForRemainder: true,
          }),
        ]);
        press("Assign all 5 for me");
        expect(screen.getByText("0 chosen by you, 2 by the system. 2 units go now; the customer waits for the other 3.")).toBeInTheDocument();
      },
    );

    it(
      "turns the button off and says what is missing when the customer won't wait",
      async () => {
        await openRequest([
          request({
            quantity: 5, availableImeis: imeis(2),
          }),
        ]);
        expect(screen.getByRole(
          "button",
          { name: "Assign all 5 for me" },
        )).toBeDisabled();
        expect(screen.getByText("You need 3 more units of this model in stock to approve this request.")).toBeInTheDocument();
      },
    );

    it(
      "shows the server's message, refreshes the list and keeps the other ticks when a unit was taken",
      async () => {
        const [
          taken,
          kept,
        ] = imeis(2);
        await openRequest(
          [request({})],
          [request({ availableImeis: imeis(5).slice(1) })],
        );
        tick(taken);
        tick(kept);
        refusal = `${taken} is no longer available`;
        press("Assign the rest for me");
        press("Approve");
        await waitFor(() => expect(toastError).toHaveBeenCalledWith(refusal));
        await waitFor(() => expect(screen.queryByRole(
          "checkbox",
          { name: taken },
        )).not.toBeInTheDocument());
        expect(screen.getByRole(
          "checkbox",
          { name: kept },
        )).toBeChecked();
        expect(screen.getByText("1 of 3 picked")).toBeInTheDocument();
      },
    );
  },
);
