import {
  QueryClient, QueryClientProvider,
} from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import {
  beforeEach, expect, it, vi,
} from "vitest";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { PausedGate } from "./PausedGate";

const {
  getStatus, getLicence, payLicence,
} = vi.hoisted(() => ({
  getStatus: vi.fn(),
  getLicence: vi.fn(),
  payLicence: vi.fn(),
}));

vi.mock(
  "@truckmoov/api/auth",
  () => ({
    getTenantStatusQueryOptions: () => ({
      queryKey: ["tenantStatus"],
      queryFn: getStatus,
    }),
    getLicencePurchase: getLicence,
    payLicencePurchase: payLicence,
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
  getLicence.mockReset();
  getLicence.mockResolvedValue({ data: null });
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

it(
  "lets a never-paid account pay its licence on its own",
  async () => {
    getStatus.mockResolvedValue({
      data: {
        tenantId: "t1", active: true, paused: false, pausedSince: null, unpaidSince: null, awaitingFirstPayment: true,
      },
    });
    getLicence.mockResolvedValue({
      data: {
        planCode: "m2m_standard", planName: "M2M Standard", amountKobo: 14000000, amountNgn: 140000, deviceCount: 1, validityDays: 365, payable: true,
      },
    });
    payLicence.mockResolvedValue({ data: { paid: true } });
    renderAt("/fleet");

    fireEvent.click(await screen.findByRole(
      "button",
      { name: "Pay licence" },
    ));
    fireEvent.click(await screen.findByRole(
      "button",
      { name: /^Pay ₦140,000/ },
    ));
    await waitFor(() => expect(payLicence).toHaveBeenCalledWith(
      { amountKobo: 14000000 },
      expect.anything(),
    ));
  },
);
