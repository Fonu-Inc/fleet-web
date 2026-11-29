import {
  QueryClient, QueryClientProvider,
} from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor,
} from "@testing-library/react";
import {
  bookStockInstallation, getStockInstallations, getStockInstallationSlots, getTenantStockPaymentOffers,
} from "@truckmoov/api/auth/device-stock";
import { MemoryRouter } from "react-router";
import {
  beforeEach, expect, it, vi,
} from "vitest";
import { StockInstallationBooking } from "./StockInstallationBooking";

vi.mock(
  "@truckmoov/api/auth/device-stock",
  () => ({
    bookStockInstallation: vi.fn(),
    getStockInstallations: vi.fn(),
    getStockInstallationSlots: vi.fn(),
    getTenantStockPaymentOffers: vi.fn(),
  }),
);

const details = {
  location: "Ikeja Pickup", preferredDate: null, preferredVehicleId: null,
  batches: [
    {
      offerId: "offer", quantity: 1, manufacturer: "TrackerKing", model: "EC33B", canBook: true, booking: null,
    },
  ],
  vehicles: [
    {
      id: "vehicle", registrationNumber: "TEST-01", make: "Test", model: "Van",
    },
  ],
};

function open() {
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <StockInstallationBooking requestId="request" />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => vi.resetAllMocks());

it(
  "opens a customer-only payment link from the tracker before the batch is paid",
  async () => {
    vi.mocked(getTenantStockPaymentOffers).mockResolvedValue([
      {
        id: "offer-request", manufacturer: "TrackerKing", model: "EC33B", quantity: 1, path: "/stock-offer/offer-request?request=request",
      },
    ]);
    vi.mocked(getStockInstallations).mockResolvedValue({
      ...details, batches: [],
    });
    open();
    expect(await screen.findByRole(
      "link",
      { name: /Review and pay/ },
    ))
      .toHaveAttribute(
        "href",
        "/stock-offer/offer-request?request=request",
      );
    expect(screen.queryByRole(
      "button",
      { name: /Schedule installation/ },
    )).not.toBeInTheDocument();
  },
);

it(
  "confirms a paid batch only after selecting an available slot and a vehicle",
  async () => {
    vi.mocked(getTenantStockPaymentOffers).mockResolvedValue([]);
    vi.mocked(getStockInstallations).mockResolvedValueOnce(details).mockResolvedValue({
      ...details,
      batches: [
        {
          ...details.batches[0], canBook: false, booking: {
            id: "job", status: "assigned", date: "2026-12-02", timeSlot: "afternoon",
          },
        },
      ],
    });
    vi.mocked(getStockInstallationSlots).mockResolvedValueOnce([]).mockResolvedValue(["afternoon"]);
    vi.mocked(bookStockInstallation).mockResolvedValue({
      id: "job", status: "assigned",
    });
    open();
    fireEvent.click(await screen.findByRole(
      "button",
      { name: /Schedule installation/ },
    ));
    const date = screen.getByLabelText(/Installation date/);
    fireEvent.change(
      date,
      { target: { value: "2026-12-01" } },
    );
    expect(await screen.findByText(/No installer is available/)).toBeInTheDocument();
    fireEvent.change(
      date,
      { target: { value: "2026-12-02" } },
    );
    expect(screen.queryByRole(
      "radio",
      { name: /Morning/ },
    )).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole(
      "radio",
      { name: /Afternoon/ },
    ));
    fireEvent.click(screen.getByRole(
      "checkbox",
      { name: /TEST-01/ },
    ));
    fireEvent.change(
      screen.getByLabelText(/Site contact name/),
      { target: { value: "Test Contact" } },
    );
    fireEvent.change(
      screen.getByLabelText(/Site contact phone/),
      { target: { value: "08000000001" } },
    );
    fireEvent.click(screen.getByRole(
      "button",
      { name: /Confirm installation slot/ },
    ));
    await waitFor(() => expect(bookStockInstallation).toHaveBeenCalledWith(
      "request",
      {
        offerId: "offer", date: "2026-12-02", timeSlot: "afternoon",
        vehicleIds: ["vehicle"], contactName: "Test Contact", contactPhone: "08000000001",
      },
    ));
    expect(await screen.findByText("Installer assigned. Awaiting their acceptance.")).toBeInTheDocument();
  },
);
