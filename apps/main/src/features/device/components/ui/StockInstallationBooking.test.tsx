import {
  QueryClient, QueryClientProvider,
} from "@tanstack/react-query";
import {
  fireEvent, render, screen, waitFor,
} from "@testing-library/react";
import {
  bookStockInstallation, getStockInstallations, getStockInstallationSlots,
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
  "has no payment step: a request without a ready batch shows no booking form",
  async () => {
    vi.mocked(getStockInstallations).mockResolvedValue({
      ...details, batches: [],
    });
    open();
    await waitFor(() => expect(getStockInstallations).toHaveBeenCalledWith("request"));
    expect(screen.queryByRole(
      "link",
      { name: /pay/i },
    )).not.toBeInTheDocument();
    expect(screen.queryByText("Schedule Your Installation")).not.toBeInTheDocument();
  },
);

it(
  "confirms a ready batch only after selecting an available slot and a vehicle",
  async () => {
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
    expect(await screen.findByText("Schedule Your Installation")).toBeInTheDocument();
    const date = screen.getByLabelText(/Preferred Date/);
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
      screen.getByLabelText(/Site Contact Name/),
      { target: { value: "Test Contact" } },
    );
    fireEvent.change(
      screen.getByLabelText(/Phone Number/),
      { target: { value: "08000000001" } },
    );
    fireEvent.change(
      screen.getByLabelText(/Email Address/),
      { target: { value: "site@acme.test" } },
    );
    fireEvent.click(screen.getByRole(
      "button",
      { name: /Confirm Installation Appointment/ },
    ));
    await waitFor(() => expect(bookStockInstallation).toHaveBeenCalledWith(
      "request",
      {
        offerId: "offer", date: "2026-12-02", timeSlot: "afternoon",
        vehicleIds: ["vehicle"], contactName: "Test Contact", contactPhone: "08000000001", contactEmail: "site@acme.test",
      },
    ));
    expect(await screen.findByText("Installer assigned. Awaiting their acceptance.")).toBeInTheDocument();
  },
);
