import {
  QueryClient, QueryClientProvider,
} from "@tanstack/react-query";
import {
  render, screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import {
  beforeEach, expect, it, vi,
} from "vitest";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { PausedGate } from "./PausedGate";

const { getStatus } = vi.hoisted(() => ({ getStatus: vi.fn() }));

vi.mock(
  "@truckmoov/api/auth",
  () => ({
    getTenantStatusQueryOptions: () => ({
      queryKey: ["tenantStatus"],
      queryFn: getStatus,
    }),
  }),
);

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <PausedGate>
          <p>page content</p>
        </PausedGate>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  getStatus.mockReset();
  useAuthStore.setState({
    user: {
      id: "u1", email: "ada@x.test", role: "OWNER_OPERATOR" as never, tenantId: "t1",
    },
  });
});

it(
  "covers every screen with the paused state while unpaid",
  async () => {
    getStatus.mockResolvedValue({
      data: {
        tenantId: "t1", active: false, paused: true, pausedSince: "2027-01-07T23:00:05Z", unpaidSince: "2026-12-31",
      },
    });
    renderAt("/fleet");

    expect(await screen.findByText("Your account is paused until you pay")).toBeTruthy();
    expect(screen.queryByText("page content")).toBeNull();
    expect(screen.getByRole(
      "button",
      { name: "Pay now" },
    )).toBeTruthy();
  },
);

it(
  "keeps billing open so the customer can pay",
  async () => {
    getStatus.mockResolvedValue({
      data: {
        tenantId: "t1", active: false, paused: true, pausedSince: null, unpaidSince: null,
      },
    });
    renderAt("/subscription/invoices");

    expect(await screen.findByText("page content")).toBeTruthy();
  },
);

it(
  "shows the page when the account is not paused",
  async () => {
    getStatus.mockResolvedValue({
      data: {
        tenantId: "t1", active: true, paused: false, pausedSince: null, unpaidSince: null,
      },
    });
    renderAt("/fleet");

    expect(await screen.findByText("page content")).toBeTruthy();
    expect(screen.queryByText("Your account is paused until you pay")).toBeNull();
  },
);

it(
  "sends a never-paid account to request and pay for its devices",
  async () => {
    getStatus.mockResolvedValue({
      data: {
        tenantId: "t1", active: true, paused: false, pausedSince: null, unpaidSince: null, awaitingFirstPayment: true,
      },
    });
    renderAt("/fleet");

    expect(await screen.findByText("Activate your account with your first payment")).toBeTruthy();
    expect(screen.getByRole(
      "button",
      { name: "Request devices" },
    )).toBeTruthy();
  },
);

it(
  "keeps device requests open before the first payment",
  async () => {
    getStatus.mockResolvedValue({
      data: {
        tenantId: "t1", active: true, paused: false, pausedSince: null, unpaidSince: null, awaitingFirstPayment: true,
      },
    });
    renderAt("/devices/requests");

    expect(await screen.findByText("page content")).toBeTruthy();
  },
);
