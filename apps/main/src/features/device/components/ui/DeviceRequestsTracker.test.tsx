import {
  QueryClient, QueryClientProvider, useQuery,
} from "@tanstack/react-query";
import {
  render, screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import {
  beforeEach, expect, it, vi,
} from "vitest";
import { DeviceRequestsTracker } from "./DeviceRequestsTracker";

const {
  listRequests, getOnboarding, listDevices,
} = vi.hoisted(() => ({
  listRequests: vi.fn(),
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
    getPickupLocationsQueryOptions: () => ({
      queryKey: ["pickup-locations"], queryFn: vi.fn(),
    }),
  }),
);

vi.mock(
  "./StockInstallationBooking",
  () => ({ StockInstallationBooking: () => null }),
);

function request(id: string, status: string, useCase: string) {
  return {
    id, status, useCase, quantity: 1, createdAt: "2026-11-29T09:00:00.000Z",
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
  "lists every request, completed ones included, with the design's KPI counts",
  async () => {
    listRequests.mockResolvedValue({
      data: [
        request(
          "111111",
          "completed",
          "Paid and installed",
        ),
        request(
          "444444",
          "awaiting_payment",
          "Awaiting restock or payment",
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
    expect(await screen.findByText("Paid and installed")).toBeVisible();
    expect(screen.getByText("Awaiting restock or payment")).toBeVisible();
    expect(screen.getByText("Installing this week")).toBeVisible();
    expect(screen.getByText("New request")).toBeVisible();
    const kpi = (label: string) => screen.getAllByText(label)[0].nextElementSibling?.textContent;
    expect(kpi("Total Requests")).toBe("4");
    expect(kpi("Under Review")).toBe("1");
    expect(kpi("In Progress")).toBe("2");
    expect(kpi("Completed")).toBe("1");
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
