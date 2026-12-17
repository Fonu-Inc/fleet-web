import {
  QueryClient, QueryClientProvider, useQuery,
} from "@tanstack/react-query";
import {
  fireEvent, render, screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import {
  beforeEach, expect, it, vi,
} from "vitest";
import { DeviceRequestsTracker } from "./DeviceRequestsTracker";

const {
  listRequests, getRequest, getOnboarding, listDevices, paymentOffers,
} = vi.hoisted(() => ({
  paymentOffers: vi.fn(),
  listRequests: vi.fn(),
  getRequest: vi.fn(),
  getOnboarding: vi.fn(),
  listDevices: vi.fn(),
}));

vi.mock(
  "@truckmoov/api/fleet",
  () => ({
    FLEET_QUERY_KEY: {
      devicesSummary: [
        "fleet",
        "devicesSummary",
      ],
    },
    getDeviceSetupRequestsQueryOptions: () => ({
      queryKey: [
        "fleet",
        "deviceSetupRequests",
      ], queryFn: listRequests,
    }),
    getDeviceSetupRequestQueryOptions: (id: string) => ({
      queryKey: [
        "fleet",
        "deviceSetupRequest",
        id,
      ], queryFn: getRequest,
    }),
    getSimCarriersQueryOptions: () => ({
      queryKey: [
        "fleet",
        "carriers",
      ], queryFn: vi.fn(),
    }),
    useUpdateDeviceSetupRequestStatus: () => ({}),
  }),
);

vi.mock(
  "@truckmoov/api/auth",
  () => ({
    getOnboardingStatusQueryOptions: () => ({
      queryKey: ["onboarding"], queryFn: getOnboarding,
    }),
  }),
);

vi.mock(
  "@truckmoov/api/auth/device-stock",
  () => ({ getTenantStockPaymentOffers: paymentOffers }),
);

vi.mock(
  "./StockInstallationBooking",
  () => ({ StockInstallationBooking: () => null }),
);

function request(id: string, status: string, useCase: string) {
  return {
    id, status, useCase, quantity: 1, referenceNumber: `DVR-${id}`, createdAt: "2026-11-29T09:00:00.000Z", carrierId: null, timeline: [],
  };
}

function Devices() {
  const { data } = useQuery<string[]>({
    queryKey: [
      "fleet",
      "devices",
      {},
    ], queryFn: listDevices,
  });
  return <div>{data?.join(", ")}</div>;
}

function open(withKpis = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <Devices />
        <DeviceRequestsTracker withKpis={withKpis} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  return client;
}

beforeEach(() => {
  vi.resetAllMocks();
  getOnboarding.mockResolvedValue({ data: { application: null } });
  listDevices.mockResolvedValue([]);
});

it(
  "lists open requests under the design's stages and leaves completed ones out",
  async () => {
    listRequests.mockResolvedValue({
      data: [
        request(
          "111111",
          "completed",
          "Installed last month",
        ),
        request(
          "444444",
          "awaiting_payment",
          "Approved, waiting for payment",
        ),
        request(
          "555555",
          "installation_in_progress",
          "Installing this week",
        ),
        request(
          "666666",
          "pending_review",
          "New request",
        ),
      ],
    });
    open(true);
    expect(await screen.findByText("Approved, waiting for payment")).toBeVisible();
    expect(screen.getByText("Installing this week")).toBeVisible();
    expect(screen.getByText("New request")).toBeVisible();
    expect(screen.queryByText("Installed last month")).not.toBeInTheDocument();
    const kpi = (label: string) => screen.getAllByText(label)[0].nextElementSibling?.textContent;
    expect(kpi("Total Requests")).toBe("3");
    expect(kpi("Under Review")).toBe("1");
    expect(kpi("Awaiting Payment")).toBe("1");
    expect(kpi("Schedule Installation")).toBe("0");
    expect(kpi("Installation In Progress")).toBe("1");
  },
);

it(
  "tells an under-review request that payment comes after approval",
  async () => {
    const pending = request(
      "666666",
      "pending_review",
      "New request",
    );
    listRequests.mockResolvedValue({ data: [pending] });
    getRequest.mockResolvedValue({ data: pending });
    open();
    fireEvent.click(await screen.findByRole(
      "button",
      { name: "View request DVR-666666" },
    ));
    expect(await screen.findByText("Waiting for approval. Once it is approved you pay for the devices and their installation, then schedule the installation.")).toBeVisible();
  },
);

it(
  "refreshes the devices list when the installer completes a request",
  async () => {
    listRequests.mockResolvedValue({
      data: [
        request(
          "111111",
          "installation_in_progress",
          "Truck tracker",
        ),
      ],
    });
    listDevices.mockResolvedValueOnce([]).mockResolvedValue(["TrackerKing EC33B"]);
    const client = open();
    expect(await screen.findByText("Truck tracker")).toBeVisible();
    expect(screen.queryByText("TrackerKing EC33B")).not.toBeInTheDocument();
    listRequests.mockResolvedValue({
      data: [
        request(
          "111111",
          "completed",
          "Truck tracker",
        ),
      ],
    });
    await client.invalidateQueries({
      queryKey: [
        "fleet",
        "deviceSetupRequests",
      ],
    });
    expect(await screen.findByText("TrackerKing EC33B")).toBeVisible();
  },
);

it(
  "shows the device and installation charges on an approved request and links to payment",
  async () => {
    const approved = {
      ...request(
        "444444",
        "awaiting_payment",
        "Approved",
      ),
      quantity: 2,
      charges: {
        currency: "NGN",
        planCode: "m2m_standard",
        planName: "Standard",
        lines: [
          {
            kind: "device", quantity: 2, unitPriceNgn: 40_000, amountNgn: 80_000,
          },
          {
            kind: "installation", quantity: 2, unitPriceNgn: 15_000, amountNgn: 30_000,
          },
        ],
        totalNgn: 110_000,
      },
    };
    listRequests.mockResolvedValue({ data: [approved] });
    getRequest.mockResolvedValue({ data: approved });
    paymentOffers.mockResolvedValue([
      {
        id: "o1", manufacturer: "CNCOTE", model: "TK003", quantity: 2, path: "/stock-offer/o1?request=444444",
      },
    ]);
    open();
    fireEvent.click(await screen.findByRole(
      "button",
      { name: "View request DVR-444444" },
    ));
    expect(await screen.findByText("Payment due")).toBeVisible();
    expect(screen.getByText("Tracking devices (2 × ₦40,000)")).toBeVisible();
    expect(screen.getByText("₦110,000")).toBeVisible();
    expect(await screen.findByRole(
      "link",
      { name: "Pay for 2 × CNCOTE TK003" },
    )).toHaveAttribute(
      "href",
      "/stock-offer/o1?request=444444",
    );
  },
);
